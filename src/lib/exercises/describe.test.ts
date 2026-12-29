import { expect, it } from "vitest";
import { CATALOG_BY_KEY } from "./catalog";
import { describeMatch, exerciseLabel, slugKey } from "./describe";

it("labels exercises with their level", () => {
  const fl = CATALOG_BY_KEY.get("front_lever");
  expect(exerciseLabel(fl, "advTuck")).toBe("Advanced tuck front lever");
  expect(exerciseLabel(fl)).toBe("Front lever");
  expect(exerciseLabel(undefined)).toBe("Unmapped");
});

it("describes rule matches in words", () => {
  expect(
    describeMatch({
      category: "shoulderStability",
      name: null,
      noteContains: "planche",
    }),
  ).toEqual(["Shoulder Stability (category only)", "note mentions “planche”"]);
  expect(
    describeMatch({
      category: "pushUp",
      name: "pilatesPushup",
      from: "2026-01-01",
    }),
  ).toEqual(["Pilates Pushup", "from Jan 1, 2026"]);
});

it("makes keys for custom exercises", () => {
  expect(slugKey("Pseudo Planche Push-up (rings)")).toBe(
    "custom_pseudo_planche_push_up_rings",
  );
});
