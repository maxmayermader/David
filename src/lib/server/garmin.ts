// Garmin Personal API (DEMO-AND-ACCESS §6). Server only: the key and access token never leave here.
const BASE = "https://personal.connectapi.garmin.com";
const TOKEN_PATH =
  "/personalapitoken-service/personal-api/personal-api-key/token";
const PAGE = 100;
const MAX_PAGES = 50;
const WEIGHT_FROM = "2010-01-01";

export class GarminError extends Error {
  constructor(public status: number) {
    super(`Garmin answered ${status}`);
  }
}

export interface GarminActivity {
  id: string;
  date: string;
  type: string;
}

export interface GarminWeight {
  id: string;
  date: string;
  kg: number;
}

export function garminClient(
  key: string,
  fetcher: typeof fetch = fetch,
  now: () => number = Date.now,
) {
  let token: { value: string; expires: number } | undefined;

  async function accessToken(): Promise<string> {
    // Refresh an hour early, as Garmin's own client does.
    if (token && token.expires - now() > 3_600_000) return token.value;
    const res = await fetcher(BASE + TOKEN_PATH, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      headers: { Accept: "*/*", Authorization: `ApiKey ${key}` },
    });
    if (!res.ok) throw new GarminError(res.status);
    const value = (await res.text()).trim();
    const payload = JSON.parse(
      Buffer.from(value.split(".")[1] ?? "", "base64url").toString(),
    ) as { exp: number };
    token = { value, expires: payload.exp * 1000 };
    return value;
  }

  async function get(path: string, accept: string): Promise<Response> {
    const res = await fetcher(BASE + path, {
      redirect: "error",
      cache: "no-store",
      headers: {
        Accept: accept,
        Authorization: `Bearer ${await accessToken()}`,
      },
    });
    if (!res.ok) throw new GarminError(res.status);
    return res;
  }

  return {
    /** Every activity, newest first. */
    async listActivities(): Promise<GarminActivity[]> {
      const out: GarminActivity[] = [];
      for (let page = 0; page < MAX_PAGES; page++) {
        const res = await get(
          `/activitylist-service/activities/search/activities?start=${page * PAGE}&limit=${PAGE}`,
          "application/json",
        );
        const rows = (await res.json()) as Array<{
          activityId: number;
          startTimeLocal?: string;
          activityType?: { typeKey?: string };
        }>;
        out.push(
          ...rows.map((r) => ({
            id: String(r.activityId),
            date: r.startTimeLocal?.slice(0, 10) ?? "",
            type: r.activityType?.typeKey ?? "other",
          })),
        );
        if (rows.length < PAGE) break;
      }
      return out;
    },

    /** Every weigh-in, in kg (Garmin sends grams). */
    async listWeights(): Promise<GarminWeight[]> {
      const to = new Date(now() + 86_400_000).toISOString().slice(0, 10);
      const res = await get(
        `/weight-service/weight/range/${WEIGHT_FROM}/${to}?includeAll=true`,
        "application/json",
      );
      const body = (await res.json()) as {
        dailyWeightSummaries?: Array<{
          allWeightMetrics?: Array<{
            calendarDate: string;
            timestampGMT: number;
            weight: number | null;
          }>;
        }>;
      } | null;
      return (body?.dailyWeightSummaries ?? [])
        .flatMap((d) => d.allWeightMetrics ?? [])
        .filter((w) => w.weight && w.weight > 20_000 && w.weight < 400_000)
        .map((w) => ({
          id: String(w.timestampGMT),
          date: w.calendarDate,
          kg: w.weight! / 1000,
        }));
    },

    /** The original activity file, as the ZIP Garmin sends. */
    async download(id: string): Promise<Response> {
      if (!/^[1-9]\d{0,19}$/.test(id)) throw new GarminError(400);
      return get(
        `/download-service/files/activity/${id}`,
        "application/zip, application/x-zip-compressed, application/octet-stream",
      );
    },
  };
}
