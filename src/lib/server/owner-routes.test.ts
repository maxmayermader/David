import { beforeAll, describe, expect, it, vi } from "vitest";
import { hashPassword } from "./auth";
import { ownerRoutes } from "./owner-routes";

const PASSWORD = "test-owner-password";
const KEY = "test-garmin-key";
let env: Record<string, string>;

const jwt = `x.${Buffer.from(JSON.stringify({ exp: 4_000_000_000 })).toString("base64url")}.y`;
const garmin = vi.fn(async (url: string | URL | Request) => {
  const u = String(url);
  if (u.endsWith("/token")) return new Response(jwt);
  if (u.includes("/search/activities"))
    return Response.json([
      {
        activityId: 42,
        startTimeLocal: "2026-12-28 18:00:00",
        activityType: { typeKey: "strength_training" },
      },
    ]);
  if (u.includes("/weight-service/"))
    return Response.json({
      dailyWeightSummaries: [
        {
          allWeightMetrics: [
            { calendarDate: "2026-12-14", timestampGMT: 7, weight: 78500 },
            { calendarDate: "2026-12-14", timestampGMT: 8, weight: null },
          ],
        },
      ],
    });
  return new Response("PKzip");
});

const routes = () => ownerRoutes(() => env, garmin as unknown as typeof fetch);
const req = (path: string, init: RequestInit = {}) =>
  new Request(`http://localhost:3000${path}`, {
    ...init,
    headers: { host: "localhost:3000", ...init.headers },
  });
const login = (r: ReturnType<typeof routes>, password: string, headers = {}) =>
  r.login(
    req("/api/owner/login", {
      method: "POST",
      headers,
      body: JSON.stringify({ password }),
    }),
  );
const cookieOf = (res: Response) =>
  res.headers.get("set-cookie")!.split(";")[0];

beforeAll(async () => {
  env = {
    OWNER_PASSWORD_HASH: await hashPassword(PASSWORD),
    SESSION_SECRET: "s".repeat(32),
    PERSONAL_GARMIN_API_KEY: KEY,
  };
});

describe("owner routes (FR-AUTH-01..06)", () => {
  it("refuses Garmin routes without a session, and never calls Garmin", async () => {
    const r = routes();
    expect((await r.activities(req("/api/garmin/activities"))).status).toBe(
      401,
    );
    expect(
      (
        await r.activity(
          req("/x", { headers: { cookie: "david_owner=1.2" } }),
          "42",
        )
      ).status,
    ).toBe(401);
    expect(garmin).not.toHaveBeenCalled();
  });

  it("unlocks with the password and sets a locked-down cookie", async () => {
    const r = routes();
    expect((await login(r, "wrong-password-here")).status).toBe(401);
    const ok = await login(r, PASSWORD);
    expect(ok.status).toBe(204);
    const cookie = ok.headers.get("set-cookie")!;
    for (const flag of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/"])
      expect(cookie).toContain(flag);

    const headers = { cookie: cookieOf(ok) };
    expect(await (await r.session(req("/s", { headers }))).json()).toEqual({
      configured: true,
      unlocked: true,
    });
    const list = await r.activities(req("/a", { headers }));
    const body = await list.text();
    expect(JSON.parse(body).activities).toEqual([
      { id: "42", date: "2026-12-28", type: "strength_training" },
    ]);
    expect(body).not.toContain(KEY);
    expect(await (await r.weights(req("/w", { headers }))).json()).toEqual({
      weights: [{ id: "7", date: "2026-12-14", kg: 78.5 }],
    });
    expect((await r.activity(req("/f", { headers }), "42")).status).toBe(200);
    expect((await r.activity(req("/f", { headers }), "../me")).status).toBe(
      400,
    );
  });

  it("limits attempts and rejects other origins", async () => {
    const r = routes();
    expect(
      (await login(r, PASSWORD, { origin: "https://evil.example" })).status,
    ).toBe(403);
    for (let i = 0; i < 5; i++) await login(r, "wrong-password-here");
    expect((await login(r, PASSWORD)).status).toBe(429);
  });

  it("is off when not set up", async () => {
    const r = ownerRoutes(() => ({}), garmin as unknown as typeof fetch);
    expect(await (await r.session(req("/s"))).json()).toEqual({
      configured: false,
      unlocked: false,
    });
    expect((await login(r, PASSWORD)).status).toBe(404);
    expect((await r.activities(req("/a"))).status).toBe(404);
  });
});
