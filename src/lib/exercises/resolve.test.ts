import { describe, expect, it } from "vitest";
import type { RemapRule } from "@/lib/db/types";
import { CATALOG_BY_KEY } from "./catalog";
import { DEFAULT_RULES } from "./default-rules";
import {
  buildContext,
  levelFromText,
  resolveSet,
  ruleMatches,
} from "./resolve";
import { containsWords, normText } from "./text";

const ctx = buildContext(DEFAULT_RULES);
const set = (over: Partial<Parameters<typeof resolveSet>[0]>) => ({
  localDate: "2026-12-08",
  ...over,
});

describe("note text (FIT-FINDINGS 14)", () => {
  it("ignores case, accents and emoji", () => {
    expect(normText("Dragon Flags🐉")).toBe("dragon flags");
    expect(normText("Übung: Planche-Lean!")).toBe("ubung: planche lean");
  });
  it("matches whole words, allowing a plural", () => {
    expect(containsWords("Dragon Flags🐉", "dragon flag")).toBe(true);
    expect(containsWords("power clean", "lean")).toBe(false);
    expect(containsWords("Planche lean", "lean")).toBe(true);
  });
});

describe("resolveSet (FR-EX-01, FR-EX-03)", () => {
  it("maps Garmin exercises through catalog aliases", () => {
    expect(
      resolveSet(
        set({ garminCategory: "pullUp", garminName: "weightedPullUp" }),
        undefined,
        ctx,
      ),
    ).toEqual({ exerciseKey: "pull_up" });
    expect(
      resolveSet(
        set({ garminCategory: "lateralRaise", garminName: "weightedRingDip" }),
        undefined,
        ctx,
      ).exerciseKey,
    ).toBe("ring_dip");
  });

  it("your Push Day: 'Planche lean' on a category-only Shoulder Stability → planche at lean", () => {
    expect(
      resolveSet(
        set({ garminCategory: "shoulderStability", note: "Planche lean" }),
        "Push Day",
        ctx,
      ),
    ).toEqual({
      exerciseKey: "planche_hold",
      level: "lean",
      ruleId: "builtin:note-planche",
    });
  });

  it("your Pull day: 'Dragon Flags🐉' on Kneeling Ab Wheel → dragon flag (rule beats alias)", () => {
    expect(
      resolveSet(
        set({
          garminCategory: "core",
          garminName: "kneelingAbWheel",
          note: "Dragon Flags🐉",
        }),
        "Pull",
        ctx,
      ),
    ).toMatchObject({
      exerciseKey: "dragon_flag",
      ruleId: "builtin:note-dragon-flag",
    });
    expect(
      resolveSet(
        set({ garminCategory: "core", garminName: "kneelingAbWheel" }),
        "Pull",
        ctx,
      ).exerciseKey,
    ).toBe("ab_wheel");
  });

  it("front lever: level from the note, else the default", () => {
    const fl = { garminCategory: "core", garminName: "modifiedFrontLever" };
    expect(resolveSet(set(fl), undefined, ctx)).toEqual({
      exerciseKey: "front_lever",
      level: "tuck",
    });
    expect(
      resolveSet(set({ ...fl, note: "lvl:straddle" }), undefined, ctx).level,
    ).toBe("straddle");
    expect(
      resolveSet(set({ ...fl, note: "adv tuck, 3x10s" }), undefined, ctx).level,
    ).toBe("advTuck");
    expect(
      resolveSet(set({ ...fl, note: "one leg FL" }), undefined, ctx).level,
    ).toBe("oneLeg");
  });

  it("stand-ins from SPEC §5.3", () => {
    const r = (category: string, name: string) =>
      resolveSet(
        set({ garminCategory: category, garminName: name }),
        undefined,
        ctx,
      ).exerciseKey;
    expect(r("pushUp", "pilatesPushup")).toBe("pseudo_planche_push_up");
    expect(r("plank", "plankWithArmRaise")).toBe("planche_hold");
    expect(r("plank", "sidePlankWithFeetOnBench")).toBe("copenhagen_plank");
    expect(r("crunch", "legLevers")).toBe("dragon_flag");
  });

  it("'pseudo planche push-ups' notes beat the planche note rule", () => {
    expect(
      resolveSet(
        set({
          garminCategory: "pushUp",
          garminName: "pushUp",
          note: "Pseudo planche push-ups",
        }),
        undefined,
        ctx,
      ).exerciseKey,
    ).toBe("pseudo_planche_push_up");
  });

  it("V-sit lands on the L-sit ladder", () => {
    expect(
      resolveSet(
        set({ garminCategory: "move", garminName: "vSit" }),
        undefined,
        ctx,
      ),
    ).toEqual({ exerciseKey: "l_sit", level: "vSit" });
  });

  it("leaves unknown exercises unmapped", () => {
    expect(
      resolveSet(set({ garminCategory: "shoulderStability" }), undefined, ctx),
    ).toEqual({});
  });

  it("matches on workout name and date range, highest priority first", () => {
    const rule = (
      id: string,
      priority: number,
      match: RemapRule["match"],
      exerciseKey: string,
    ): RemapRule => ({
      id,
      priority,
      enabled: true,
      match,
      target: { exerciseKey },
      createdAt: "2026-12-01T00:00:00Z",
    });
    const c = buildContext([
      rule(
        "a",
        100,
        { category: "pushUp", name: "pushUp", workoutNameContains: "skills" },
        "pseudo_planche_push_up",
      ),
      rule(
        "b",
        90,
        {
          category: "pushUp",
          name: "pushUp",
          from: "2026-12-01",
          to: "2026-12-31",
        },
        "decline_push_up",
      ),
    ]);
    const pu = { garminCategory: "pushUp", garminName: "pushUp" };
    expect(resolveSet(set(pu), "Skills day", c).exerciseKey).toBe(
      "pseudo_planche_push_up",
    );
    expect(resolveSet(set(pu), "Push", c).exerciseKey).toBe("decline_push_up");
    expect(
      resolveSet(set({ ...pu, localDate: "2026-11-30" }), "Push", c)
        .exerciseKey,
    ).toBe("push_up");
  });

  it("disabled and empty rules match nothing; name null means category-only", () => {
    const base = {
      id: "x",
      priority: 1,
      target: { exerciseKey: "planche_hold" },
      createdAt: "",
    };
    expect(
      ruleMatches(
        { ...base, match: {} } as RemapRule,
        set({ garminCategory: "plank" }),
      ),
    ).toBe(false);
    const catOnly = {
      ...base,
      enabled: true,
      match: { category: "shoulderStability", name: null },
    } as RemapRule;
    expect(
      ruleMatches(catOnly, set({ garminCategory: "shoulderStability" })),
    ).toBe(true);
    expect(
      ruleMatches(
        catOnly,
        set({
          garminCategory: "shoulderStability",
          garminName: "bandedYRaise",
        }),
      ),
    ).toBe(false);
    expect(buildContext([{ ...catOnly, enabled: false }]).rules).toHaveLength(
      0,
    );
  });

  it("levelFromText ignores exercises without a ladder", () => {
    expect(
      levelFromText(CATALOG_BY_KEY.get("pull_up")!, "tuck"),
    ).toBeUndefined();
    expect(
      levelFromText(CATALOG_BY_KEY.get("planche_hold")!, "full planche!"),
    ).toBe("full");
  });
});
