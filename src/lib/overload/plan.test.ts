import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { openDb } from "@/lib/db/db";
import type { Activity, ExerciseSet } from "@/lib/db/types";
import { getAllSettings, resetSettings, saveSettings, templates } from "./plan";

const act = (id: string, date: string, workoutName?: string) =>
  ({
    id,
    localDate: date,
    startUtc: `${date}T18:00:00Z`,
    workoutName,
  }) as Activity;
const set = (
  activityId: string,
  index: number,
  exerciseKey?: string,
  extra: Partial<ExerciseSet> = {},
) =>
  ({
    id: `${activityId}:${index}`,
    activityId,
    index,
    exerciseKey,
    flags: {},
    ...extra,
  }) as ExerciseSet;

describe("templates (FR-OVL-04)", () => {
  it("newest first, exercises in order, without warm-ups or unmapped sets", () => {
    const t = templates(
      [
        act("a", "2026-12-01", "Pull"),
        act("b", "2026-12-08", "Pull"),
        act("run", "2026-12-09"),
      ],
      [
        set("a", 0, "pull_up"),
        set("b", 2, "ring_row"),
        set("b", 1, "pull_up"),
        set("b", 3, "pull_up"),
        set("b", 4),
        set("b", 0, "face_pull", { isWarmup: true }),
      ],
    );
    expect(t.map((x) => x.activityId)).toEqual(["b", "a"]);
    expect(t[0].exercises).toEqual(["pull_up", "ring_row"]);
  });
});

it("settings are saved per exercise and can be reset (FR-OVL-02)", async () => {
  const db = openDb("overload-test");
  const s = {
    lo: 3,
    hi: 6,
    sets: 4,
    incrementKg: 2.5,
    progressBy: "load" as const,
  };
  await saveSettings(db, "pull_up", s);
  await db.meta.put({ key: "profile", value: {} });
  expect([...(await getAllSettings(db))]).toEqual([["pull_up", s]]);
  await resetSettings(db, "pull_up");
  expect((await getAllSettings(db)).size).toBe(0);
});
