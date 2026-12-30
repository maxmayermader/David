// The logic behind /api/owner/* and /api/garmin/* (FR-AUTH). Every Garmin route checks the cookie itself
// (FR-AUTH-05). Errors don't say why, and nothing here logs a key, token or password.
import {
  createLimiter,
  createSession,
  SESSION_MS,
  verifyPassword,
  verifySession,
} from "./auth";
import { garminClient, GarminError } from "./garmin";

export const COOKIE = "david_owner";

type Env = Record<string, string | undefined>;

function config(env: Env) {
  const hash = env.OWNER_PASSWORD_HASH;
  const secret = env.SESSION_SECRET;
  const key = env.PERSONAL_GARMIN_API_KEY;
  return hash && key && secret && secret.length >= 32
    ? { hash, secret, key }
    : null;
}

const status = (code: number, headers?: HeadersInit) =>
  new Response(null, { status: code, headers });

const cookie = (value: string, maxAge: number) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

const readCookie = (req: Request) =>
  req.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim().split("="))
    .find(([name]) => name === COOKIE)?.[1];

const sameOrigin = (req: Request) => {
  const origin = req.headers.get("origin");
  return !origin || URL.parse(origin)?.host === req.headers.get("host");
};

export function ownerRoutes(env: () => Env, fetcher: typeof fetch = fetch) {
  const allow = createLimiter();
  let garmin: { key: string; api: ReturnType<typeof garminClient> } | undefined;

  /** Run a Garmin call for the unlocked owner only. */
  async function guarded(
    req: Request,
    call: (api: ReturnType<typeof garminClient>) => Promise<Response>,
  ): Promise<Response> {
    // Read the request before anything else: it's what stops Next.js prerendering these routes
    // into a fixed answer at build time.
    const session = readCookie(req);
    const c = config(env());
    if (!c) return status(404);
    if (!verifySession(session, c.secret)) return status(401);
    if (garmin?.key !== c.key)
      garmin = { key: c.key, api: garminClient(c.key, fetcher) };
    try {
      return await call(garmin.api);
    } catch (e) {
      const code = e instanceof GarminError ? e.status : 502;
      // Pass on the ones the browser can act on; Garmin's own 401 means the key expired.
      return Response.json(
        { garmin: code },
        { status: code === 429 || code === 400 ? code : 502 },
      );
    }
  }

  return {
    async session(req: Request): Promise<Response> {
      const open = readCookie(req);
      const c = config(env());
      return Response.json(
        {
          configured: !!c,
          unlocked: !!c && verifySession(open, c.secret),
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    },

    async login(req: Request): Promise<Response> {
      if (!sameOrigin(req)) return status(403);
      const c = config(env());
      if (!c) return status(404);
      const address =
        req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
      if (!allow(address)) return status(429);
      const body = (await req.json().catch(() => null)) as {
        password?: unknown;
      } | null;
      const password = body?.password;
      if (
        typeof password !== "string" ||
        password.length > 200 ||
        !(await verifyPassword(password, c.hash))
      )
        return status(401);
      return status(204, {
        "Set-Cookie": cookie(createSession(c.secret), SESSION_MS / 1000),
      });
    },

    async logout(req: Request): Promise<Response> {
      if (!sameOrigin(req)) return status(403);
      return status(204, { "Set-Cookie": cookie("", 0) });
    },

    activities: (req: Request) =>
      guarded(req, async (api) =>
        Response.json(
          { activities: await api.listActivities() },
          { headers: { "Cache-Control": "no-store" } },
        ),
      ),

    weights: (req: Request) =>
      guarded(req, async (api) =>
        Response.json(
          { weights: await api.listWeights() },
          { headers: { "Cache-Control": "no-store" } },
        ),
      ),

    activity: (req: Request, id: string) =>
      guarded(req, async (api) => {
        const res = await api.download(id);
        return new Response(res.body, {
          headers: {
            "Content-Type": "application/zip",
            "Cache-Control": "no-store",
          },
        });
      }),
  };
}

/** One instance per server, so the attempt counter and access token are shared by the routes. */
export const owner = ownerRoutes(() => process.env);
