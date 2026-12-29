import { Profile } from "@garmin/fitsdk";
import { describe, expect, it } from "vitest";
import { MUSCLES } from "@/lib/muscles";
import { CATALOG, CATALOG_BY_KEY } from "./catalog";

const types = Profile.types as Record<string, Record<string, string>>;
const garminHas = (category: string, name?: string) => {
  const cats = Object.values(types.exerciseCategory ?? {});
  if (!cats.includes(category)) return false;
  return (
    name === undefined ||
    Object.values(types[`${category}ExerciseName`] ?? {}).includes(name)
  );
};

describe("exercise catalog (FR-EX-01)", () => {
  it("has unique keys", () => expect(CATALOG_BY_KEY.size).toBe(CATALOG.length));

  it.each(CATALOG.map((e) => [e.key, e] as const))(
    "%s is well-formed",
    (_k, e) => {
      for (const al of e.aliases)
        expect(
          garminHas(al.category, al.name),
          `${al.category}/${al.name}`,
        ).toBe(true);
      const muscleIds = new Set<string>(MUSCLES.map((m) => m.id));
      expect(Object.keys(e.muscles).length).toBeGreaterThan(0);
      for (const m of Object.keys(e.muscles))
        expect(muscleIds.has(m), m).toBe(true);
      if (e.kind === "bodyweight" || e.kind === "assisted")
        expect(e.k).toBeGreaterThan(0);
      if (e.defaultLevel)
        expect(e.levels?.some((l) => l.id === e.defaultLevel)).toBe(true);
      for (const al of e.aliases)
        if (al.level)
          expect(e.levels?.some((l) => l.id === al.level)).toBe(true);
      if (e.transfer)
        expect(CATALOG_BY_KEY.get(e.transfer.key)?.standardsKey).toBeTruthy();
      expect(e.range[0]).toBeLessThanOrEqual(e.range[1]);
    },
  );

  it("no Garmin exercise maps to two catalog exercises", () => {
    const seen = new Map<string, string>();
    for (const e of CATALOG)
      for (const al of e.aliases) {
        const k = `${al.category}/${al.name ?? ""}`;
        expect(
          seen.get(k),
          `${k} in ${e.key} and ${seen.get(k)}`,
        ).toBeUndefined();
        seen.set(k, e.key);
      }
  });

  it("covers every Garmin exercise in your sample workouts (FR-EX-01 AC)", () => {
    const used = [
      ["lateralRaise", "weightedRingDip"],
      ["pushUp", "weightedRingPushUp"],
      ["pushUp", "shoulderPushUp"],
      ["shoulderPress", "dumbbellShoulderPress"],
      ["crunch", "hollowRock"],
      ["plank", "sidePlankWithLegLift"],
      ["legRaise", "hangingKneeRaise"],
      ["core", "lSit"],
      ["core", "modifiedFrontLever"],
      ["pullUp", "weightedPullUp"],
      ["row", "ringRow"],
      ["row", "facePull"],
      ["curl", "dumbbellHammerCurl"],
      ["core", "kneelingAbWheel"],
      ["chop", "halfKneelingRotation"],
      ["core", "weightedElevatedFeetRussianTwist"],
    ];
    const aliased = new Set(
      CATALOG.flatMap((e) =>
        e.aliases.map((al) => `${al.category}/${al.name}`),
      ),
    );
    for (const [c, n] of used)
      expect(aliased.has(`${c}/${n}`), `${c}/${n}`).toBe(true);
  });
});
