# FIT findings (Phase 0)

Inspected 2026-12-29 with `pnpm inspect-fit` on four of your real activity files (Forerunner 265, exported from Garmin Connect). The raw files stay in `samples/` (gitignored).

| Sample                                            | Kind                                                      | What it shows                                                   |
| ------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------- |
| A: "Push Day" (2026-12-28)                        | Strength, **following a workout built in Garmin Connect** | 27 workout steps, 9 exercise titles, step notes, 17 active sets |
| B: "Gewichtstraining am Abend" (2026-12-08)       | Strength, **re-encoded copy** of C (see finding 13)       | no workout steps, 25 active sets                                |
| C: `25338028846_ACTIVITY.fit` "Pull" (2026-12-08) | Strength, Connect-built workout: **same activity as B**   | 24 workout steps, notes, 25 active sets identical to B          |
| D: `25497537276_ACTIVITY.fit` (2026-12-24)        | Run, 5.96 km, 35:42, avg HR 149                           | GPS + HR + running dynamics, 4 laps                             |

## Answers to the open items

**O-1, are step notes in the activity FIT? → Yes, when you follow a Connect-built workout.**

- The activity FIT embeds the whole workout: `workout` (name "Push Day") + `workout_step` messages, including `notes`. Each `set` points to its step via `wktStepIndex`.
- Example: Garmin category **Shoulder Stability with no specific exercise** + step note **"Planche lean"**. That's exactly the stand-in pattern, and the note is what tells us the real exercise.
- Some copies carry **no** steps or notes even for a Connect-built workout (sample B, finding 13). Free workouts would look the same. For those, remap rules must use exercise + date range, or you fix them in the set editor.
- ⇒ Remap rules match on note text first (SPEC FR-EX-03 stays as written). The import report should say when a workout has no steps.

**O-2, Connect-side edits: deferred (your call, 2026-12-29).** B and C are two files of the same workout and their 47 sets are identical, so neither shows an edit. We'll revisit if imported numbers ever look wrong. The set editor (FR-IMP-07) covers it either way.

**O-3, stand-in names:** catalog names are confirmed (SPEC §5.3). New: you already log _Planche lean_ as the generic **Shoulder Stability** category with a note. "Category only + note" is a valid pattern and needs no catalog name at all.

## Other findings that change the build

1. **Category arrays are padded.** `set.category` = `["pullUp","pullUp","pullUp"]` and `categorySubtype` = `[x,x,x]`. De-duplicate (done in `fit-summary.ts`).
2. **Category-only exercises.** `categorySubtype` can be missing (e.g. Shoulder Stability). The exercise key must allow `category/*`.
3. **Weights are stored in kg at 1/16 kg resolution** but entered in lb (`weightDisplayUnit: "pound"`). 24.9375 kg = 54.98 lb, which was really **55 lb**. Rule: if the display unit is pound, convert to lb, round to 0.5 lb, then store the exact kg of that lb value. Otherwise round to 0.25 kg. (Add to FR-IMP-03.)
4. **`set.timestamp` is unreliable** (seen equal to the activity start). Use `startTime`.
5. **Local time:** `activity.localTimestamp − timestamp` gives the UTC offset (your samples: −7 h). Use it for "which day was this workout" so evening sessions don't land on the next day (sample B is 01:26 UTC = 18:26 local).
6. **Profile data is in every file:** `user_profile.weight` (75.7 / 76.2 kg), `height` (1.80 m), `gender`. ⇒ Prefill the profile, and add every file's weight to the bodyweight log automatically (FR-PRO-02, source `fit`).
7. **Junk / skipped sets exist.** Example: in sample A, the last 6 "active" sets last 3–20 s with no reps, from steps you pressed through. Rule: an active set with no reps on a rep-based step, or < 10 s on a timed step, is marked **"probably skipped"**, kept out of stats by default, and listed in the import report for review.
8. **Missing reps on real sets.** e.g. ab wheel 40 s with no rep count. These are shown as "needs reps" in the import report and the set editor.
9. **Bodyweight vs added weight:** weighted calisthenics record only the _added_ weight (`weight: 40.8 kg` = +90 lb on pull-ups). `weight: 0` = bodyweight only, `undefined` = not recorded. Matches ALGORITHMS §2.
10. **Holds:** timed steps record `duration` = the hold (front lever 20 s, `reps: 0`). The planche lean step was 60 s with `reps: 4`, so the watch counted something, but for holds use duration and ignore reps.
11. **High-rep sets are real** (hammer curls 26–32 reps). Wathan with a cap at 20 (ALGORITHMS §1) handles this. These sets get low confidence.
12. **Planned vs actual:** workout steps carry the plan (`durationReps`, `exerciseWeight`), and sets carry what you actually did (e.g. planned 40 lb dips, did 55 lb). Useful later for "you beat your plan" and for overload targets.

13. **The same activity can arrive as two different files.** B and C have the same `file_id` (serial + time created) and identical sets, but different bytes. B is 30 KB, FIT protocol 2.0, profile 21.217: a re-encoded export with the workout steps, titles and notes **stripped**. C is 87 KB, protocol 1.0, profile 21.184: the original, with everything. ⇒ De-duplicate on `file_id`, never on file hash alone. When a duplicate turns up, **keep whichever copy is richer** (has workout steps/notes) and merge its notes into the existing activity, without touching your edits. Prefer Connect's **"Export Original"** (files named `<id>_ACTIVITY.fit`).
14. **Dragon flags are logged as `core/kneelingAbWheel` + note "Dragon Flags🐉".** Notes contain emoji and free text, so rule matching should be case-insensitive and ignore emoji/punctuation ("dragon flag" matches "Dragon Flags🐉").
15. **UTC offset varies per activity** (−7 h for strength sessions, −10 h for the 2026-12-24 run). This confirms that the offset has to be computed per file and not taken from a global setting.
16. **Runs have everything v1.1 needs:** per-second `distance`, `enhancedSpeed`, `heartRate`, `enhancedAltitude`, GPS, cadence, power, stance time, vertical oscillation; plus session training effect and training load. GPS makes these files personal location data: they never get committed and never leave the browser.

## Garmin exercises seen so far → catalog to seed in Phase 3

weightedRingDip, weightedRingPushUp, shoulderPushUp, Shoulder Stability + "Planche lean", dumbbellShoulderPress, hollowRock, sidePlankWithLegLift, hangingKneeRaise, lSit, modifiedFrontLever, weightedPullUp, ringRow (weighted), facePull, dumbbellHammerCurl, kneelingAbWheel, weightedElevatedFeetRussianTwist, halfKneelingRotation (+ "Dragon Flags" note on kneelingAbWheel).
