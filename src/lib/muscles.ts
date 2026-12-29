// The 17 muscle groups that get a rating (SPEC FR-RAT-02).

export const MUSCLES = [
  { id: "chest", name: "Chest" },
  { id: "frontDelts", name: "Front delts" },
  { id: "sideDelts", name: "Side delts" },
  { id: "rearDelts", name: "Rear delts" },
  { id: "upperBack", name: "Upper back & traps" },
  { id: "lats", name: "Lats" },
  { id: "biceps", name: "Biceps" },
  { id: "triceps", name: "Triceps" },
  { id: "forearms", name: "Forearms" },
  { id: "abs", name: "Abs" },
  { id: "obliques", name: "Obliques" },
  { id: "lowerBack", name: "Lower back" },
  { id: "glutes", name: "Glutes" },
  { id: "quads", name: "Quads" },
  { id: "hamstrings", name: "Hamstrings" },
  { id: "adductors", name: "Adductors" },
  { id: "calves", name: "Calves" },
] as const;

export type MuscleId = (typeof MUSCLES)[number]["id"];
export const MUSCLE_NAME = Object.fromEntries(
  MUSCLES.map((m) => [m.id, m.name]),
) as Record<MuscleId, string>;
