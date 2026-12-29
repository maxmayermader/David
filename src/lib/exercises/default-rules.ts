// Rules the app starts with (SPEC §5.3): notes you write in Connect workouts, and the recommended stand-ins.
// Seeded once; after that they're yours to edit, disable or delete.
import type { RemapRule } from "@/lib/db/types";

const SEEDED_AT = "2026-01-01T00:00:00.000Z";
type Seed = Omit<RemapRule, "enabled" | "builtIn" | "createdAt">;

const SEEDS: Seed[] = [
  // Notes (O-1: they come through in the activity FIT). More specific notes get higher priority.
  {
    id: "builtin:note-pppu",
    priority: 60,
    match: { noteContains: "pseudo planche" },
    target: { exerciseKey: "pseudo_planche_push_up" },
  },
  {
    id: "builtin:note-pppu-tag",
    priority: 60,
    match: { noteContains: "pppu" },
    target: { exerciseKey: "pseudo_planche_push_up" },
  },
  {
    id: "builtin:note-planche",
    priority: 50,
    match: { noteContains: "planche" },
    target: { exerciseKey: "planche_hold" },
  },
  {
    id: "builtin:note-front-lever",
    priority: 50,
    match: { noteContains: "front lever" },
    target: { exerciseKey: "front_lever" },
  },
  {
    id: "builtin:note-dragon-flag",
    priority: 50,
    match: { noteContains: "dragon flag" },
    target: { exerciseKey: "dragon_flag" },
  },
  {
    id: "builtin:note-copenhagen",
    priority: 50,
    match: { noteContains: "copenhagen" },
    target: { exerciseKey: "copenhagen_plank" },
  },
  // Stand-ins: Garmin exercises picked on the watch in place of ones it doesn't have.
  {
    id: "builtin:standin-pppu",
    priority: 40,
    match: { category: "pushUp", name: "pilatesPushup" },
    target: { exerciseKey: "pseudo_planche_push_up" },
  },
  {
    id: "builtin:standin-planche",
    priority: 40,
    match: { category: "plank", name: "plankWithArmRaise" },
    target: { exerciseKey: "planche_hold" },
  },
  {
    id: "builtin:standin-copenhagen",
    priority: 40,
    match: { category: "plank", name: "sidePlankWithFeetOnBench" },
    target: { exerciseKey: "copenhagen_plank" },
  },
  {
    id: "builtin:standin-dragon-flag",
    priority: 40,
    match: { category: "crunch", name: "legLevers" },
    target: { exerciseKey: "dragon_flag" },
  },
];

export const DEFAULT_RULES: RemapRule[] = SEEDS.map((s) => ({
  ...s,
  enabled: true,
  builtIn: true,
  createdAt: SEEDED_AT,
}));

/** Priority for rules you create: above every built-in one. */
export const USER_RULE_PRIORITY = 100;
