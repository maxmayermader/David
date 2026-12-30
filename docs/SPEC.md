# The David — Product Spec

> _"I saw the angel in the marble and carved until I set him free."_ (attributed to Michelangelo)

**The David** turns your Garmin strength and running history into a picture of how your body is being carved: per-muscle strength ratings on a marble statue, e1RM progress charts, population comparison and next-session overload targets.

- Status: draft v1 spec, 2026-12-29
- Decisions: [DECISIONS.md](DECISIONS.md) · Formulas: [ALGORITHMS.md](ALGORITHMS.md) · Build order: [PLAN.md](PLAN.md)
- Requirement IDs (`FR-…`, `NFR-…`) are what the plan, tests and PRs refer to. Each has acceptance criteria (AC). A requirement is done only when its ACs pass.
- Priority: **v1** = must ship in the first Vercel release. **v1.1** = running (next). **v2** = Garmin sync and backlog.

---

## 1. Goals and non-goals

**Goals**

1. See strength progress visually: per exercise, per muscle group, overall.
2. Know how strong each muscle group is right now, as a tier + score, optionally compared with the population.
3. Get concrete progressive-overload targets for the next session.
4. Handle calisthenics properly (weighted, bodyweight, holds, assisted), including exercises Garmin doesn't know.
5. Track running (v1.1).
6. Zero-friction for other people: open the URL, upload, use. No account (D-01).

**Non-goals (v1)**

- Logging workouts live at the gym (Garmin does that).
- Accounts, social features, leaderboards.
- Automatic Garmin sync (v2, conditional on approval, D-04).
- Nutrition, sleep, HRV.
- Medical or injury advice.

## 2. Users

- **Primary:** you. Intermediate lifter + calisthenics + runner, Garmin watch, reviews on a laptop.
- **Secondary:** anyone with the link. Same flow, with their data kept in their own browser.

## 3. Glossary

| Term              | Meaning                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------- |
| e1RM              | Estimated one-rep max from a set of reps × load                                               |
| Effective load    | For bodyweight moves: share of bodyweight moved + added weight − assistance                   |
| Exercise key      | The app's canonical exercise ID (e.g. `pseudo_planche_push_up`), independent of Garmin's name |
| Stand-in          | A Garmin exercise you pick on the watch because the real one isn't in Garmin's catalog        |
| Remap rule        | A rule that turns a stand-in (plus note/date) into the real exercise key                      |
| Progression level | A difficulty step of a calisthenics family (tuck → adv. tuck → straddle → full)               |
| Tier              | Named rating band (§7.2)                                                                      |

---

## 4. Data import (v1)

**FR-IMP-01 Upload.** You can drop or select a `.zip` or one or more `.fit` files.

- AC: zips of any size up to browser memory work (target: a 2 GB full export on a 16 GB laptop). Nothing is uploaded to a server (checked: no network requests with file bytes).
- AC: nested zips are extracted (Garmin full export: `DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles_*.zip`).

**FR-IMP-02 Parse in a worker.** FIT parsing runs in a Web Worker with a progress bar (files done / total) and can be cancelled.

- AC: the UI stays responsive (no main-thread task > 200 ms) while parsing 1,000 FIT files.

**FR-IMP-03 Normalize.** Each FIT becomes one `Activity` plus its `Set`s (strength) or a `RunSummary` plus best efforts (running, v1.1). Fields taken: session sport/sub-sport, start time, duration, distance, HR, calories; `set` messages (set type, start time, duration, repetitions, weight, exercise category and name); `exercise_title`/`workout_step` names and notes where present (O-1, confirmed); `user_profile` weight/height/gender. Normalization rules from [FIT-FINDINGS.md](FIT-FINDINGS.md):

- de-duplicate the padded category arrays. Allow category-only exercises (no subtype).
- weights: if `weightDisplayUnit` is pound, round to 0.5 lb, then store the exact kg of that lb value. Otherwise round to 0.25 kg.
- set time from `startTime` (not `timestamp`). Local day from the `activity.localTimestamp` offset.
- holds use `duration` and ignore `reps`. `weight: 0` = bodyweight, missing = not recorded.
- an active set with no reps on a rep step, or < 10 s on a timed step, is flagged `probablySkipped` (excluded from stats by default).

- AC: unit tests on synthetic FITs (built with the SDK encoder, so no personal data is committed) cover every rule above. Golden tests over your real files in `samples/` run locally and are skipped when that folder is missing.
- AC: other activity types (cycling, walking, etc.) are imported as plain activities and ignored by ratings.

**FR-IMP-04 De-duplicate.** Re-uploading the same file, or an overlapping zip, never creates duplicates. Key = FIT `file_id` (manufacturer + serial number + time created), with a fallback of a hash of the file bytes only when `file_id` is missing. The same activity can arrive as different files (re-encoded exports strip workout steps/notes, FIT-FINDINGS 13). On a duplicate, keep the richer copy's workout steps and notes, and never overwrite your edits.

- AC: importing the same zip twice → second import reports "0 new, N already imported".
- AC: importing a stripped copy and then the original of the same activity (in either order) → one activity that has the notes.

**FR-IMP-05 Preserve edits.** A re-import never overwrites sets you edited or remapped in the app.

**FR-IMP-06 Import report.** After an import, show: activities added/skipped/failed, date range, strength vs run counts, a list of **Garmin exercise names not yet mapped** (with counts) linking to the remap screen, sets flagged _probably skipped_ or _needs reps_, and which workouts carry no steps/notes.

**FR-IMP-07 Set editor.** For any strength activity you can edit reps, weight (or assistance), duration, exercise and level, add or delete sets, mark a set as warm-up, and count a set the watch flagged as pressed through. Edited sets are flagged and kept as-is on re-import and by rules. The imported values are kept on the first edit so "Undo my changes" can restore them. (Critical if O-2 is confirmed.)

**FR-IMP-08 Backup.** Export all data as versioned JSON (`thedavid-backup-v1.json`). Import merges with de-duplication. There is a "Delete all my data" button that asks for confirmation.

---

## 5. Exercises, remapping, manual logging (v1)

**FR-EX-01 Catalog.** The app ships a catalog of exercises. Each has: key, display name, kind (`weighted` | `bodyweight` | `hold` | `assisted`), bodyweight coefficient (if any), muscle weights, standards key, progression family + level (calisthenics), default rep/time range, default load increment, and Garmin aliases (category + name pairs that map to it automatically).

- AC: all Garmin exercises you've used (from the Phase 0 sample) map automatically or show up in the unmapped list.
- Implemented in `src/lib/exercises/catalog.ts`; every alias is checked against the FIT SDK's exercise names in a test. An alias can imply a level (Garmin V-sit → L-sit ladder at V-sit). A set resolves in this order: your hand edit → remap rules by priority → catalog aliases (your custom exercises' aliases win) → unmapped. Unmapped sets are listed on the Exercises page under "Needs mapping" and counted in the import report.

**FR-EX-02 Custom exercises.** You can add your own exercise with the same fields (muscle weights picked from a body map).

**FR-EX-03 Remap rules.** A rule = match {Garmin category/name, optional note keyword, optional workout name, optional date range} → target exercise key (+ optional progression level). Rules have priority and apply retroactively to all matching sets. You see a preview ("affects 142 sets in 38 workouts") before saving.

- AC: changing or deleting a rule re-derives the affected sets. Sets you edited by hand win over rules.
- Note matching ignores case, accents, punctuation and emoji and matches whole words (a trailing plural is allowed: "dragon flag" matches "Dragon Flags🐉"). When the target has a ladder and the rule fixes no level, the level comes from the note (`lvl:straddle`, or level words such as lean / tuck / adv tuck / straddle / full), else the exercise default. A rule can also match "category only" sets (no Garmin exercise name).
- Built-in rules (D-20) are seeded once per library; deleting one is permanent for that library.

**FR-EX-04 Manual logger.** Log a workout that isn't on the watch: date, exercises, sets of reps × load / hold seconds / assistance, notes.

### 5.3 Recommended stand-ins for exercises Garmin lacks

Convention: pick a stand-in **from the same Garmin category** (so unmapped data still lands on the right muscles), **one that you never actually do**, a different one for each missing exercise. Also put a short tag in the workout step note (e.g. `PPPU`, `lvl:straddle`) so rules can match on it if O-1 confirms that notes come through. Names below are confirmed in Garmin's FIT exercise catalog. Whether your watch's picker shows them all still needs checking (O-3).

| Real exercise                     | Garmin stand-in (category → name, from FIT SDK 21.223)                                       | Rule                                                           |
| --------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Pseudo planche push-up            | Push-up → **Pilates Push-up** (or T Push-up / Shoulder Tapping Push-up if you never do them) | stand-in → `pseudo_planche_push_up`                            |
| Planche (lean/tuck/straddle/full) | Plank → a plank variant you never do (e.g. **Plank With Arm Raise**); log hold time          | stand-in + `lvl:` note → `planche_hold` @ level                |
| Front lever                       | Core → **Modified Front Lever** (exists); note `lvl:tuck` … `lvl:full`                       | note decides the level; no note = the level you set as default |
| Copenhagen plank                  | Plank → **Side Plank With Feet On Bench** (practically the same movement)                    | → `copenhagen_plank` (adductors)                               |
| Dragon flag                       | Crunch → **Leg Levers** (closest match)                                                      | → `dragon_flag`                                                |

Also in Garmin's catalog, so no stand-in needed: L-sit / Hanging L-sit / Ring L-sit, V-sit, Muscle-up / Ring muscle-up, Ring dip, Handstand push-up variants, Hollow rock.
---

## 6. Profile, body data and units (v1)

**FR-PRO-01 Profile.** Sex (for standards), birth year (age adjustment), height. Stored locally only. Sex and height are prefilled from the first imported FIT's `user_profile` (you confirm them). Each FIT's weight goes into the bodyweight log as source `fit`.

**FR-PRO-02 Bodyweight log.** Dated entries (manual, plus any `user_profile`/weight data found in imports). The weight used for a workout = the nearest entry by date, interpolating between entries. Shown as a chart.

- AC: with no entries, the app asks for a current weight before computing ratings.
- Several entries on one day: a manual entry beats watch readings; readings of the same source are averaged. Before the first entry the first value holds; after the last, the last value holds. Lives on the Body page with the profile.

**FR-PRO-03 Units (D-14).** Defaults: lb, lb, ft-in, mi, min/mi, ft. Each measurement type is set on its own in Settings, and every displayed value has an inline toggle (click the unit to flip it). Storage is SI. Logged loads display to 0.5 lb / 0.25 kg (what you actually entered, see FIT-FINDINGS 3). Recommended loads round to plate increments (2.5 lb / 1.25 kg).

- AC: a round trip lb→kg→lb never drifts (store SI, convert only for display; values you enter are stored with full precision).

---

## 7. Strength analytics (v1)

**FR-STR-01 e1RM per set** per [ALGORITHMS §1–2](ALGORITHMS.md): weighted, bodyweight (effective load), assisted, holds (strength index from level + time).

**FR-STR-02 Progress charts (per exercise).** e1RM over time (best per session + trend line), top set, total volume (sets × reps × load), reps at bodyweight, hold time by level, PR markers. Range selector (3M/6M/1Y/All).

**FR-STR-03 History.** Calendar heatmap of training days; workout list with detail (sets table, e1RM per set, PR badges).

**FR-STR-04 PRs.** Detect e1RM PRs, rep PRs at a given load, new progression levels and longer holds at a level, from the second session of an exercise on (D-26). One hold record per level per session. Bodyweight and assisted 1RM records are in added weight (D-35). Show a timeline.

**FR-STR-05 Weekly volume per muscle.** Hard sets per muscle per week (primary = 1, secondary = 0.5), shown as a stacked chart by region (Push/Pull/Legs/Core) plus a per-muscle table (D-26).

### 7.2 Ratings

**FR-RAT-01 Exercise score** 0–100 vs the standards table, adjusted for bodyweight (allometric) and age ([ALGORITHMS §3](ALGORITHMS.md)).

**FR-RAT-02 Muscle score** for each of 17 muscle groups: chest, front delts, side delts, rear delts, upper back/traps, lats, biceps, triceps, forearms, abs, obliques, lower back, glutes, quads, hamstrings, adductors, calves. Aggregated from exercise scores weighted by muscle involvement ([ALGORITHMS §4](ALGORITHMS.md)). A muscle with too little data shows as "Unrated (uncarved stone)".

**FR-RAT-03 Overall score** = weighted mean of the muscle scores (big muscles weighted more).

**FR-RAT-04 Current with decay (D-09).** Scores use a decayed best e1RM. All-time best is shown next to it.

**FR-RAT-05 Tiers** (D-08, D-19): seven carving stages, each split into I/II/III:

| Score  | Tier          | Body-map look                 |
| ------ | ------------- | ----------------------------- |
| 0–14   | **Quarry**    | slate grey, grainy            |
| 15–29  | **Block**     | sandstone, matte              |
| 30–44  | **Roughed**   | rose terracotta, chisel marks |
| 45–59  | **Chiselled** | green marble, light veining   |
| 60–74  | **Carved**    | blue marble, veined           |
| 75–89  | **Polished**  | violet porphyry, glossy       |
| 90–100 | **David**     | gilded, gold veining and glow |

**FR-RAT-06 Body map.** A front and back view of an original, stylized contrapposto statue figure (SVG, our own drawing, D-19). Each muscle region is rendered in its tier's stone colour and finish, with a colour key under the figure. Hover shows score, tier, top contributing exercises and trend. Clicking opens the muscle detail page (score history, contributing exercises, weekly volume).

**FR-RAT-07 Population comparison (optional toggle, D-07).** Off by default. When on, it shows an estimated percentile per exercise/muscle/overall against **Lifters** (people who train) or **Everyone** (general adult population, same sex and age band). It always carries an "estimate" label and a link to the method.

---

## 8. Progressive overload (v1)

**FR-OVL-01 Next-session target** per exercise using double progression ([ALGORITHMS §5](ALGORITHMS.md)): weight × reps per working set, or the next progression level / hold time, with a one-line reason ("All 3 sets hit 10 reps → +5 lb, aim for 6"), shown beside what you did last time. Targets react to stalls, time off, light sessions, missed ranges and lack of progress (D-34).

**FR-OVL-02 Per-exercise settings:** rep (or seconds) range, target sets, increment, "progress by load or by level".

**FR-OVL-03 Stall detection:** no e1RM (holds: hold index) gain in 3 sessions and over 4 weeks → flag, and the target becomes a deload with real numbers. If that doesn't help, suggest a new rep range or a variation.

**FR-OVL-04 "Next workout" view:** pick a past workout (or a Garmin workout name seen in imports) → every exercise with its targets, printable on one screen.

---

## 9. Running (v1.1)

**FR-RUN-01 Trends:** weekly/monthly distance, time, average pace, average HR, elevation.
**FR-RUN-02 PBs:** fastest 1 km, 1 mi, 5K, 10K, half and full found _within_ any run (sliding window over the record stream), plus whole-run PBs.
**FR-RUN-03 Race predictions:** 5K/10K/half/marathon from recent best efforts (Riegel + VDOT; [ALGORITHMS §6](ALGORITHMS.md)).
**FR-RUN-04 Running rating:** VDOT-based score with the same 7 tiers, plus an optional age/sex percentile.
**FR-RUN-05 Load warnings:** acute:chronic workload ratio on distance (and time). Warn above 1.3, alert above 1.5. Suggest next week's distance at ≤ +10%.

---

## 10. Garmin sync (v2, conditional, D-04/D-05)

**FR-SYNC-01** Apply to the Garmin Connect Developer Program (Activity API). **Gate:** nothing below starts without approval.
**FR-SYNC-02** Minimal account (email magic link), Garmin OAuth, a webhook that receives FIT files, a short-lived server store (Postgres) → the browser pulls new FITs into IndexedDB through the same import pipeline, then the server copy is deleted.

---

**Superseded in part (D-29, D-30):** Garmin's Personal API, a demo, an owner password and per-user keys are specified in [DEMO-AND-ACCESS.md](DEMO-AND-ACCESS.md) (FR-DEMO, FR-AUTH, FR-KEY). FR-SYNC-01/02 apply only if the partner programme is ever wanted.

---

## 11. Design system: "Marble" (D-19)

**Mood:** a sculptor's studio in a museum. Calm, bright, classical, with restrained luxury. Data is the hero. Marble is the material, not wallpaper.

| Token                       | Light: _Carrara_                           | Dark: _Nero Marquina_         |
| --------------------------- | ------------------------------------------ | ----------------------------- |
| `--bg`                      | `#F5F2EC` warm marble white                | `#141414` black marble        |
| `--surface`                 | `#FBFAF7` + subtle vein texture            | `#1D1C1B` + faint white veins |
| `--vein`                    | `#C9C4BB`                                  | `#3A3836`                     |
| `--text`                    | `#2A2724` charcoal                         | `#ECE8E1`                     |
| `--muted`                   | `#7A746C`                                  | `#9C958B`                     |
| `--accent` (gold leaf)      | `#B08D57`                                  | `#C9A66B`                     |
| `--positive` / `--negative` | verdigris `#4E8C7A` / terracotta `#B5563C` | slightly lighter variants     |

- **Marble texture:** procedural SVG (`feTurbulence` + displacement, tinted), generated once and cached as a CSS background. Low contrast (≤ 4% luminance variance) so text stays readable. No image files and no photos of the statue.
- **Type:** headings in _Cormorant Garamond_ (classical serif, small caps for section labels, Roman-numeral tier subdivisions I/II/III). Body and numbers in _Inter_ with tabular numerals.
- **Surfaces:** cards look like polished slabs: 1 px vein-colored border, soft inner highlight, generous padding. Gold is used sparingly: PRs, "David" tier, primary buttons.
- **Charts:** stone palette (`--series-1..4`: blue, terracotta, verdigris, gold; `--chart-line` gold for single series and record rings; `--heat-1..4` for the training heatmap), hairline gridlines, serif chart titles, hover tooltips, a table beside every chart. Follow the `dataviz` skill when building charts (contrast and colorblind checks in both themes, D-25).
- **Signature pieces:** the statue body map on the dashboard; tier badges as small carved medallions; an upload screen with "Bring the marble" copy and a chisel-strike progress animation; an empty state of an uncarved block with "Your statue starts here".
- **Accessibility:** WCAG 2.1 AA contrast in both themes. Tiers are never told apart by color alone (label + texture + number). Full keyboard navigation of the body map. Respects `prefers-reduced-motion`.

## 12. Non-functional requirements

- **NFR-01 Privacy:** no data leaves the browser in v1. No analytics with personal data. A clear "your data stays on this device" note on the landing page.
- **NFR-02 Performance:** dashboard renders in < 1 s with 5 years of data (≈1,500 activities, 60k sets). Derived stats are cached and recomputed incrementally after import or edits.
- **NFR-03 Correctness:** formula modules are pure functions with unit tests. Golden-file tests for FIT parsing.
- **NFR-04 Durability:** IndexedDB schema is versioned with migrations. The app asks for persistent storage (`navigator.storage.persist()`) and nudges you to export a backup after big imports.
- **NFR-05 Deploy:** Vercel, with no server functions in v1. Preview deploys per branch.
- **NFR-06 Browsers:** latest Chrome, Safari, Firefox, Edge on desktop. Phones: a top bar with a menu, and no page scrolls sideways.
- **NFR-07 Transparency:** every score has a "How is this calculated?" popover showing its inputs.

## 13. Backlog (unscheduled)

- **"Measure against the David":** optional tape-measure log (shoulders, chest, waist, arms, thighs) compared with the statue's proportions scaled to your height. Fits the brand.
- Weak-muscle suggestions (lagging muscles → exercise and volume ideas).
- RPE/RIR entry for smarter overload.
- Optional cloud backup.
- PWA/offline install.
