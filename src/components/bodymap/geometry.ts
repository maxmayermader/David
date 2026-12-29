// Original, stylised classical figure for the body map (D-19: our own drawing, not a photo of the statue).
// Coordinates are for the figure's RIGHT side (viewer's left) in a 200×440 box, centre line x = 100.
// Each half is mirrored to make the left side. Proportions: 8 heads tall, head ≈ 52 units.
import type { MuscleId } from "@/lib/muscles";

export type View = "front" | "back";

export interface Region {
  muscle: MuscleId;
  d: string;
}

/** Silhouette parts (stone base, not rated). Half shapes unless noted. */
export const SILHOUETTE_HALF: Record<View, string[]> = {
  front: [
    // torso
    "M100,78 L91,79 C81,83 69,85 59,88 C50,91 45,97 45,106 C45,114 48,120 52,126 L55,142 C56,160 60,172 64,186 C63,198 61,206 62,216 L80,226 L100,232 Z",
    // upper arm
    "M52,90 C42,93 37,103 37,116 C36,134 37,152 39,168 C42,174 50,175 53,169 C55,152 56,134 55,118 C55,106 56,96 52,90 Z",
    // forearm
    "M39,166 C34,184 31,204 32,226 C34,231 42,232 45,228 C48,208 51,190 53,170 Z",
    // hand
    "M32,224 C29,234 29,246 32,256 C35,263 41,263 43,256 C45,246 45,236 44,226 Z",
    // thigh
    "M62,212 C56,236 56,268 63,300 C70,306 80,306 86,300 C89,280 94,258 99.5,240 L100,226 L80,222 Z",
    // knee + shin
    "M63,298 C61,312 62,322 64,334 C62,352 64,374 68,396 C72,399 77,399 80,396 C83,372 85,352 84,332 C86,320 86,308 85,298 Z",
    // foot
    "M67,394 C65,404 62,412 58,420 C60,425 72,426 84,424 C86,416 84,404 81,394 Z",
  ],
  back: [
    "M100,78 L91,79 C81,83 69,85 59,88 C50,91 45,97 45,106 C45,114 48,120 52,126 L55,142 C56,160 60,172 64,186 C63,198 61,206 62,216 C64,236 74,250 88,254 L100,252 Z",
    "M52,90 C42,93 37,103 37,116 C36,134 37,152 39,168 C42,174 50,175 53,169 C55,152 56,134 55,118 C55,106 56,96 52,90 Z",
    "M39,166 C34,184 31,204 32,226 C34,231 42,232 45,228 C48,208 51,190 53,170 Z",
    "M32,224 C29,234 29,246 32,256 C35,263 41,263 43,256 C45,246 45,236 44,226 Z",
    "M62,212 C56,236 56,268 63,300 C70,306 80,306 86,300 C89,280 94,262 99.5,250 L100,236 L88,252 Z",
    "M63,298 C61,312 62,322 64,334 C62,352 64,374 68,396 C72,399 77,399 80,396 C83,372 85,352 84,332 C86,320 86,308 85,298 Z",
    "M67,394 C65,404 62,412 60,420 C64,425 74,426 84,423 C85,414 84,404 81,394 Z",
  ],
};

/** Muscle regions (half shapes, mirrored). Order = paint order. */
export const REGIONS_HALF: Record<View, Region[]> = {
  front: [
    {
      muscle: "upperBack",
      d: "M92,80 C83,83 72,86 62,88 C72,90.5 84,90 93,86.5 Z",
    },
    {
      muscle: "sideDelts",
      d: "M51,91 C43,94 38,103 38,115 C40,118 43,119 45,117 C45,107 48,99 55,92 Z",
    },
    {
      muscle: "frontDelts",
      d: "M57,90 C50,94 46,102 46,113 C48,117 52,116 55,112 C58,106 62,100 66,95 C64,92 61,90 57,90 Z",
    },
    {
      muscle: "chest",
      d: "M98.5,93 L70,94 C62,99 57,107 57,118 C61,127 70,131 82,131 C90,131 95,129 98.5,127 Z",
    },
    {
      muscle: "biceps",
      d: "M41,124 C39,138 40,153 43,164 C47,167 51,163 52,152 C53,141 53,131 51,123 C48,119 43,119 41,124 Z",
    },
    {
      muscle: "forearms",
      d: "M40,172 C36,186 34,202 34.5,220 C37,224 41,224 43,220 C45,204 48,190 51,175 C48,170 43,169 40,172 Z",
    },
    {
      muscle: "abs",
      d: "M98.5,133 L86,134 C84,156 84,182 87,206 C91,212 95,215 98.5,216 Z",
    },
    {
      muscle: "obliques",
      d: "M83,136 L59,141 C59,157 61,171 65,184 C70,194 77,202 85,208 C82,186 81,160 83,136 Z",
    },
    {
      muscle: "quads",
      d: "M64,220 C59,242 59,268 65,292 C71,298 78,298 83,293 C86,272 90,252 95,236 C87,228 75,222 64,220 Z",
    },
    {
      muscle: "adductors",
      d: "M96,236 C92,250 89,264 87,278 C92,268 96,254 99,240 Z",
    },
    {
      muscle: "calves",
      d: "M65,318 C62,334 62,352 65,366 C68,364 70,350 70,334 C70,326 68,320 65,318 Z",
    },
  ],
  back: [
    {
      muscle: "upperBack",
      d: "M100,76 L91,79 C80,83 68,86 59,89 C68,99 80,114 89,130 C94,140 97,146 100,150 Z",
    },
    {
      muscle: "sideDelts",
      d: "M51,91 C43,94 38,103 38,115 C40,118 43,119 45,117 C45,107 48,99 55,92 Z",
    },
    {
      muscle: "rearDelts",
      d: "M57,90 C50,94 46,102 46,113 C49,116 53,115 56,111 C59,105 62,99 64,95 C62,92 60,90 57,90 Z",
    },
    {
      muscle: "lats",
      d: "M62,100 C58,114 57,132 60,148 C64,164 72,178 84,188 C89,190 92,186 91,178 C89,160 84,142 78,124 C74,114 68,105 62,100 Z",
    },
    {
      muscle: "triceps",
      d: "M39,122 C38,138 39,154 42,166 C46,170 51,167 53,158 C54,145 54,132 52,121 C48,116 41,116 39,122 Z",
    },
    {
      muscle: "forearms",
      d: "M40,172 C36,186 34,202 34.5,220 C37,224 41,224 43,220 C45,204 48,190 51,175 C48,170 43,169 40,172 Z",
    },
    {
      muscle: "lowerBack",
      d: "M100,154 L94,151 C91,168 90,186 91,202 C94,206 97,208 100,208 Z",
    },
    {
      muscle: "obliques",
      d: "M90,184 C80,180 70,176 63,172 C63,182 63,194 63,204 C72,204 82,206 90,204 Z",
    },
    {
      muscle: "glutes",
      d: "M100,210 C87,207 72,209 64,218 C61,233 67,247 80,251 C90,253 97,249 100,245 Z",
    },
    {
      muscle: "hamstrings",
      d: "M64,254 C61,270 62,284 66,296 C72,300 79,300 84,296 C87,282 90,268 94,256 C85,258 73,258 64,254 Z",
    },
    {
      muscle: "adductors",
      d: "M95,254 C92,264 90,274 88,286 C93,276 97,264 99,252 Z",
    },
    {
      muscle: "calves",
      d: "M65,314 C61,330 62,348 67,364 C71,362 73,350 74,334 C74,324 73,316 69,312 C67,312 66,313 65,314 Z M75,316 C77,330 79,346 79,360 C83,352 85,336 84,320 C82,314 78,312 75,316 Z",
    },
  ],
};

/** Full (unmirrored) shapes: head and neck. */
export const HEAD = {
  neck: "M89,56 C89,66 88,74 86,82 L114,82 C112,74 111,66 111,56 Z",
  head: "M100,8 C113,8 121,19 121,33 C121,47 113,62 100,62 C87,62 79,47 79,33 C79,19 87,8 100,8 Z",
  // Curls, the classical hint: small overlapping circles over the crown.
  /** Back of the head: rows of curls covering the crown and nape. */
  backCurls: [
    [88, 14, 5.5],
    [100, 11, 6],
    [112, 14, 5.5],
    [83, 22, 5.5],
    [94, 20, 6],
    [106, 20, 6],
    [117, 22, 5.5],
    [81, 31, 5.5],
    [92, 29, 6],
    [100, 30, 6],
    [108, 29, 6],
    [119, 31, 5.5],
    [83, 40, 5.5],
    [93, 39, 6],
    [107, 39, 6],
    [117, 40, 5.5],
    [88, 48, 5],
    [100, 47, 5.5],
    [112, 48, 5],
  ] as Array<[number, number, number]>,
  curls: [
    [86, 16, 5.5],
    [94, 11, 6],
    [104, 11, 6],
    [113, 15, 5.5],
    [118, 23, 5],
    [82, 23, 5],
    [90, 20, 4.5],
    [100, 18, 5],
    [110, 21, 4.5],
    [80, 31, 4],
    [120, 31, 4],
  ] as Array<[number, number, number]>,
};

/** Small detail strokes (non-interactive): six-pack lines, knee caps, etc. Half shapes. */
export const DETAILS_HALF: Record<View, string[]> = {
  front: [
    "M86.5,152 C90,153 95,153 98.5,152",
    "M86,172 C90,173 95,173 98.5,172",
    "M86.5,192 C90,193 95,193 98.5,192",
    "M70,308 C73,312 79,312 82,308",
    "M61,127 C64,131 67,133 70,134",
  ],
  back: ["M70,302 C73,306 79,306 82,302", "M100,92 L100,206"],
};

/**
 * Contrapposto: the figure's left leg is relaxed, knee forward and out. Applied in half-shape coordinates
 * (before mirroring) to the half that is the figure's left: the mirrored half in front view, the unmirrored half in back view.
 */
export const RELAXED_LEG_TRANSFORM = "rotate(3 62 224) translate(-2.5 3)";
export const RELAXED_HALF: Record<View, "mirrored" | "plain"> = {
  front: "mirrored",
  back: "plain",
};

const LEG_MUSCLES: ReadonlySet<MuscleId> = new Set([
  "quads",
  "hamstrings",
  "adductors",
  "calves",
]);
/** Silhouette parts from index 4 on (thigh, shin, foot) are leg. */
export const LEG_SILHOUETTE_FROM = 4;
export const isLegMuscle = (m: MuscleId) => LEG_MUSCLES.has(m);
