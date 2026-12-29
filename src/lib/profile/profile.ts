// Profile (SPEC FR-PRO-01): sex, birth year, height. Stored locally in meta; prefilled from the FIT user_profile.
import type { DavidDb } from "@/lib/db/db";
import type { BodyweightEntry, Profile } from "@/lib/db/types";

export const PROFILE_KEY = "profile";
export const FIT_HINT_KEY = "fitProfileHint";

export async function getProfile(db: DavidDb): Promise<Profile> {
  return ((await db.meta.get(PROFILE_KEY))?.value as Profile | undefined) ?? {};
}

export async function saveProfile(
  db: DavidDb,
  patch: Partial<Profile>,
): Promise<Profile> {
  const next = { ...(await getProfile(db)), ...patch };
  await db.meta.put({ key: PROFILE_KEY, value: next });
  return next;
}

/** What your watch knows that the profile doesn't yet: offered for you to confirm, never applied silently. */
export function suggestionFromHint(
  profile: Profile,
  hint: { heightM?: number; gender?: string } | undefined,
): Partial<Profile> {
  const out: Partial<Profile> = {};
  if (!hint) return out;
  if (!profile.heightM && hint.heightM) out.heightM = hint.heightM;
  if (!profile.sex && (hint.gender === "male" || hint.gender === "female"))
    out.sex = hint.gender;
  return out;
}

export async function addBodyweight(
  db: DavidDb,
  date: string,
  kg: number,
): Promise<BodyweightEntry> {
  const entry: BodyweightEntry = {
    id: `manual:${date}:${Date.now().toString(36)}`,
    date,
    kg,
    source: "manual",
  };
  await db.bodyweight.put(entry);
  return entry;
}
