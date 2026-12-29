// Muscle → region, for the weekly volume chart (FR-STR-05). Four regions keep the stacked chart readable.
import type { MuscleId } from "@/lib/muscles";

export const REGIONS = ["push", "pull", "legs", "core"] as const;
export type Region = (typeof REGIONS)[number];

export const REGION_NAME: Record<Region, string> = {
  push: "Push",
  pull: "Pull",
  legs: "Legs",
  core: "Core",
};

export const REGION_OF: Record<MuscleId, Region> = {
  chest: "push",
  frontDelts: "push",
  sideDelts: "push",
  triceps: "push",
  rearDelts: "pull",
  upperBack: "pull",
  lats: "pull",
  biceps: "pull",
  forearms: "pull",
  abs: "core",
  obliques: "core",
  lowerBack: "core",
  glutes: "legs",
  quads: "legs",
  hamstrings: "legs",
  adductors: "legs",
  calves: "legs",
};
