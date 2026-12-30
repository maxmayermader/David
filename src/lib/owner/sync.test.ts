import "fake-indexeddb/auto";
import JSZip from "jszip";
import { describe, expect, it, vi } from "vitest";
import { openDb } from "@/lib/db/db";
import { pullDay } from "@/lib/import/test-fit";
import { SyncError, syncOwner } from "./sync";

async function server(ids: string[], failOn?: string) {
  const zip = async (id: string) => {
    const z = new JSZip();
    z.file(
      `${id}_ACTIVITY.fit`,
      pullDay({ start: new Date(Date.UTC(2026, 11, Number(id), 12)) }),
    );
    return Uint8Array.from(await z.generateAsync({ type: "uint8array" }));
  };
  return vi.fn(async (url: string | URL | Request) => {
    const id = String(url).split("/").pop()!;
    if (id === "activities")
      return Response.json({
        activities: ids.map((i) => ({ id: i, date: "", type: "x" })),
      });
    if (id === "weights")
      return failOn === "weights"
        ? new Response(null, { status: 502 })
        : Response.json({
            weights: [{ id: "7", date: "2026-12-14", kg: 78.5 }],
          });
    if (id === failOn) return new Response(null, { status: 429 });
    return new Response(await zip(id));
  });
}

describe("owner sync (FR-AUTH-07)", () => {
  it("imports each activity once", async () => {
    const db = openDb("sync-1");
    const first = await server(["1", "2"]);
    expect(await syncOwner(db, { fetcher: first as typeof fetch })).toEqual({
      added: 2,
      failed: 0,
      total: 2,
      weights: 1,
    });
    const next = await server(["1", "2", "3"]);
    expect(await syncOwner(db, { fetcher: next as typeof fetch })).toEqual({
      added: 1,
      failed: 0,
      total: 1,
      weights: 0,
    });
    expect(next).toHaveBeenCalledTimes(3);
    expect(await db.activities.count()).toBe(3);
  });

  it("adds each weigh-in once, and survives without them", async () => {
    const db = openDb("sync-3");
    const f = await server([]);
    await syncOwner(db, { fetcher: f as typeof fetch });
    const mine = (await db.bodyweight.toArray()).filter(
      (b) => b.source === "scale",
    );
    expect(mine).toMatchObject([{ date: "2026-12-14", kg: 78.5 }]);
    await db.bodyweight.clear();
    await syncOwner(db, { fetcher: f as typeof fetch });
    expect(await db.bodyweight.count()).toBe(0);
    const down = await server(["1"], "weights");
    expect(await syncOwner(db, { fetcher: down as typeof fetch })).toEqual({
      added: 1,
      failed: 0,
      total: 1,
      weights: undefined,
    });
  });

  it("keeps what arrived when Garmin stops answering", async () => {
    const db = openDb("sync-2");
    const limited = await server(["1", "2", "3"], "2");
    await expect(
      syncOwner(db, { fetcher: limited as typeof fetch }),
    ).rejects.toThrow(SyncError);
    expect(await db.activities.count()).toBe(1);
    const rest = await server(["1", "2", "3"]);
    expect((await syncOwner(db, { fetcher: rest as typeof fetch })).total).toBe(
      2,
    );
  });
});
