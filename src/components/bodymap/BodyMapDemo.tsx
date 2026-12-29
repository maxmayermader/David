"use client";
import { useState } from "react";
import type { MuscleId } from "@/lib/muscles";
import { BodyMap, type MuscleScores } from "./BodyMap";

/** Demo scores covering every tier plus unrated muscles (styleguide only). */
export const DEMO_SCORES: MuscleScores = {
  chest: 62,
  frontDelts: 71,
  sideDelts: 48,
  rearDelts: null,
  upperBack: 78,
  lats: 92,
  biceps: 55,
  triceps: 66,
  forearms: 38,
  abs: 81,
  obliques: 33,
  lowerBack: null,
  glutes: 22,
  quads: 44,
  hamstrings: 18,
  adductors: 8,
  calves: 12,
};

export function BodyMapDemo() {
  const [selected, setSelected] = useState<MuscleId | null>(null);
  return (
    <BodyMap scores={DEMO_SCORES} selected={selected} onSelect={setSelected} />
  );
}
