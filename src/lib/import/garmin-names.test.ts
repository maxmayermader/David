import { expect, it } from "vitest";
import { garminLabel, prettyGarmin } from "./garmin-names";

it.each([
  ["weightedPullUp", "Weighted Pull-up"],
  ["weightedRingPushUp", "Weighted Ring Push-up"],
  ["modifiedFrontLever", "Modified Front Lever"],
  ["lSit", "L Sit"],
  ["weightedElevatedFeetRussianTwist", "Weighted Elevated Feet Russian Twist"],
])("%s → %s", (raw, pretty) => expect(prettyGarmin(raw)).toBe(pretty));

it("labels category-only exercises", () => {
  expect(garminLabel("shoulderStability")).toBe(
    "Shoulder Stability (category only)",
  );
  expect(garminLabel("pullUp", "weightedPullUp")).toBe("Weighted Pull-up");
});
