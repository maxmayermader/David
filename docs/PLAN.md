# The David — Build Plan

How to work: **spec first, then tests, then code.** Each task names the requirement IDs it satisfies ([SPEC.md](SPEC.md)). A phase is done when its exit criteria pass. If anything changes scope or a formula, update the spec, decisions or algorithms docs _in the same PR_ as the code.

## Architecture

```
Browser (everything in v1)
 ├─ UI: Next.js App Router pages (static/client components), Tailwind, Recharts
 ├─ Import worker: JSZip → @garmin/fitsdk → normalize → dedupe          (Web Worker)
 ├─ Store: Dexie (IndexedDB) — raw-ish facts + user edits
 ├─ Derive: pure calc modules (e1RM, scores, overload, running) → cached derived tables
 └─ Backup: JSON export/import
Vercel: static hosting only (v1). v2 adds route handlers + Postgres for Garmin sync.
```

### Folder layout

```
src/
  app/                  # routes: / (dashboard), /import, /exercises, /exercises/[key],
                        # /muscles/[m], /history, /workout/[id], /next, /running, /settings
  components/marble/    # design system: Slab, TierMedallion, MarbleBg, UnitValue, Button...
  components/bodymap/   # statue SVG (front/back) + region mapping
  components/charts/
  lib/import/           # unzip, fit-parse, normalize, dedupe, worker.ts
  lib/db/               # Dexie schema, migrations, repositories
  lib/calc/             # e1rm, effectiveLoad, standards, score, muscle, decay, overload, running, config
  lib/catalog/          # exercises.ts, garminAliases.ts, standards.ts, progressions.ts
  lib/units/
tests/fixtures/fit/     # your sample FIT files (anonymized) + expected JSON
```

### Data model (Dexie, v1)

| Table           | Key fields                                                                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profile`       | sex, birthYear, heightM, unitPrefs{load, bodyweight, height, distance, pace, elevation}, theme, populationCompare                                     |
| `bodyweight`    | id, date, kg, source(manual/fit)                                                                                                                      |
| `activities`    | id (file_id key), source(fit/manual), sport, subSport, start, durationS, distanceM, avgHr, workoutName, fileHash, importBatchId                       |
| `sets`          | id, activityId, idx, garminCategory, garminName, note, exerciseKey, level, reps, loadKg, addedKg, assistKg, durationS, isWarmup, editedByUser, ruleId |
| `exercises`     | key, name, kind, k, muscles{}, standardsKey, transfer, family, level, range, increment, mode, custom                                                  |
| `remapRules`    | id, priority, match{category, name, noteContains, workoutName, from, to}, target{exerciseKey, level}                                                  |
| `runRecords`    | activityId, compressed (t, d, hr, alt) stream, used for best efforts                                                                                  |
| `derived_*`     | cache tables (sessionE1RM, exerciseScore, muscleScore, prs, runBest), rebuilt incrementally                                                           |
| `importBatches` | id, at, counts, unmappedNames                                                                                                                         |

---

## Phase 0: Spike and scaffold (≈2–3 days)

> **Status 2026-12-29: done** except for linking the Vercel project (needs your login). O-1 resolved, O-2 deferred, O-3 partly resolved: see FIT-FINDINGS.md.

Goal: settle the open items with **your real files** before building on assumptions.

| #   | Task                                                                                                                                                                 | Covers   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 0.1 | Scaffold Next.js + TS + Tailwind + Vitest + Playwright + ESLint/Prettier. `git init`. Vercel project with preview deploys.                                           | NFR-05   |
| 0.2 | Script `scripts/inspect-fit.ts`: dump all message types and fields from FIT files to JSON.                                                                           | —        |
| 0.3 | Run it on ~10 of your files: a normal strength day, one with stand-ins + notes, one you **edited in Connect afterwards**, a weighted pull-up day, a hold day, a run. | O-1, O-2 |
| 0.4 | Record findings in `docs/FIT-FINDINGS.md` (which fields exist, notes, set types, warm-ups, weight units, edited data). Update DECISIONS with O-1/O-2 resolutions.    | O-1, O-2 |
| 0.5 | Confirm stand-in names on your watch, fill in SPEC §5.3.                                                                                                             | O-3      |
| 0.6 | Synthetic FIT fixtures built with the SDK encoder (real files stay in gitignored `samples/`).                                                                        | NFR-03   |

**Exit:** O-1..O-3 resolved, fixtures committed, an empty app deployed to a Vercel preview URL.

## Phase 1: Marble design system and app shell (≈3 days)

> **Status 2026-12-29: done.** `/styleguide` shows every component in both themes, and `src/lib/design/contrast.test.ts` checks AA for all text tokens. Theme and unit preferences live in localStorage for now (`src/lib/prefs`) and move into the Dexie profile in Phase 2/3. The body map is v0: an original figure with a subtle contrapposto, to refine once real scores exist.

| #   | Task                                                                                                               | Covers    |
| --- | ------------------------------------------------------------------------------------------------------------------ | --------- |
| 1.1 | Tokens (Carrara / Nero Marquina), fonts (Cormorant Garamond, Inter), theme toggle.                                 | §11       |
| 1.2 | Procedural marble background (SVG turbulence, cached), `Slab` card, buttons, gold accents.                         | §11       |
| 1.3 | `UnitValue` component (stores SI, displays per unit prefs, click to flip unit) + unit utils with round-trip tests. | FR-PRO-03 |
| 1.4 | `TierMedallion` (7 tiers × I/II/III, texture + label, not color only).                                             | FR-RAT-05 |
| 1.5 | Statue body map v0: original contrapposto SVG, front and back, 17 named regions, keyboard focusable.               | FR-RAT-06 |
| 1.6 | App shell, navigation, empty states ("Your statue starts here"), privacy note.                                     | NFR-01    |

**Exit:** a style page (`/styleguide`) shows every component in both themes. Contrast checks pass AA.

## Phase 2: Import pipeline (≈4–5 days)

> **Status 2026-12-29: done.** Exit criteria met: your 4 sample files import in the browser (3 activities: the stripped Pull copy is recognised as a duplicate), a second import adds 0, and the report lists the Garmin exercises found. Playwright (`pnpm test:e2e`) uploads a generated zip and checks report + dedupe. Notes:
>
> - The worker writes to IndexedDB itself; the page follows along live (`dexie-react-hooks`). Stop takes effect between files.
> - Exercise mapping isn't there yet, so the report shows "Garmin exercises found" rather than "unmapped" (Phase 3).
> - JSZip loads one zip at a time into memory. Fine for exports up to a couple of GB on a laptop; streaming unzip is a later option if needed.
> - The golden test `src/lib/import/samples.golden.test.ts` runs against `samples/` locally and is skipped elsewhere.

| #   | Task                                                                               | Covers            |
| --- | ---------------------------------------------------------------------------------- | ----------------- |
| 2.1 | Dexie schema v1 + migration harness + repositories.                                | NFR-04            |
| 2.2 | Worker: unzip (incl. nested), detect FIT files, progress events, cancel.           | FR-IMP-01/02      |
| 2.3 | FIT → normalized Activity/Sets/RunRecords (golden tests against Phase 0 fixtures). | FR-IMP-03         |
| 2.4 | De-duplication + edit preservation.                                                | FR-IMP-04/05      |
| 2.5 | Import page with chisel-strike progress + import report incl. unmapped names.      | FR-IMP-06         |
| 2.6 | Backup export/import/delete-all; `storage.persist()`; post-import backup nudge.    | FR-IMP-08, NFR-04 |

**Exit:** importing your full history works twice with 0 duplicates. The report lists unmapped exercises. A Playwright test uploads a fixture zip.

## Phase 3: Profile, catalog, remap, manual logging (≈4 days)

> **Status 2026-12-29: done.** Exit criterion met on your real files (golden test + browser): "Planche lean" → Planche at lean, "Dragon Flags🐉" → Dragon flag, Modified Front Lever → Front lever (tuck unless a note says otherwise), plus pull-ups, ring dips and the rest map automatically; 0 unmapped sets. Pseudo planche push-ups and Copenhagen planks are covered by note and stand-in rules but don't appear in the samples yet. Notes:
>
> - Dexie schema v2 adds `rules` and `customExercises`; the profile lives in `meta`. Backups include both new tables.
> - Built-in rules read your notes, not just stand-ins (D-20). Libraries imported in Phase 2 are re-mapped once on load (D-22).
> - New pages: Body (profile + bodyweight chart), Exercises (needs mapping, catalog, rules with live preview, custom exercises on the body map), History (list, workout detail with set editor, manual logger). Workout pages use `?id=` (D-23).
> - Playwright `e2e/exercises.spec.ts` covers mapping a category-only exercise with a rule, editing a set and logging a workout.

| #   | Task                                                                                                                      | Covers              |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| 3.1 | Profile + bodyweight log + chart + nearest/interpolated lookup.                                                           | FR-PRO-01/02        |
| 3.2 | Exercise catalog seed: every exercise you've done + common lifts, muscle weights, k, Garmin aliases, progression ladders. | FR-EX-01            |
| 3.3 | Remap rules engine (priority, note/date matching, retroactive re-derive, preview count) + UI.                             | FR-EX-03            |
| 3.4 | Custom exercise editor (muscles picked on the body map).                                                                  | FR-EX-02            |
| 3.5 | Set editor on workout detail; manual workout logger.                                                                      | FR-IMP-07, FR-EX-04 |

**Exit:** all your stand-ins (pseudo planche push-ups, planche, front lever levels, Copenhagen, dragon flag) show up as the right exercises in your history.

## Phase 4: e1RM and progress charts (≈4 days)

| #   | Task                                                                                                                             | Covers       |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 4.1 | `calc/e1rm`, `calc/effectiveLoad`, holds index, with unit tests (table-driven, incl. edge reps 1, 10, 11, 20, 25, assisted).     | FR-STR-01    |
| 4.2 | Derived cache + incremental recompute after import/edit/rule change.                                                             | NFR-02       |
| 4.3 | Exercise page: e1RM trend, top set, volume, reps at BW, hold-time-by-level, PR markers, range selector. Use the `dataviz` skill. | FR-STR-02    |
| 4.4 | History: calendar heatmap, workout list, workout detail with e1RM per set + PR badges.                                           | FR-STR-03    |
| 4.5 | PR detection + timeline. Weekly hard sets per muscle chart.                                                                      | FR-STR-04/05 |

**Exit:** your weighted pull-up e1RM chart matches a hand calculation on 3 sessions. Dashboard loads in < 1 s with your full history.

> **Status 2026-12-29: done.** Exit criteria met: `src/lib/analytics/analytics.test.ts` checks pull-up e1RMs against a hand calculation on 3 sessions (114.583 / 119.132 / 118.735 kg at 80 kg BW), and the e2e test checks a set against one in the browser (6 × +100 lb at 168 lb → +148.5 lb 1RM). Your real Pull session shows +136.5 lb (6 × +90 lb at 76.2 kg, = 136.6 by hand). Five years of synthetic training (19.5k sets) is analysed in ~90 ms. Notes:
>
> - No derived cache: analytics are recomputed in memory from the stored sets whenever data changes (D-24). Rule changes, edits and imports are picked up automatically.
> - New: exercise page (`/exercises/view?key=…`) with e1RM trend, top set, volume, reps at bodyweight, hold level and seconds, records, sessions table; per-set e1RM and record badges on workout pages; training-day heatmap on History; dashboard with this week, weekly hard sets by region, sets per muscle, record timeline and your lifts.
> - Bodyweight exercises show the 1RM as added weight by default ("+136.5 lb"), with a toggle to include bodyweight.
> - Chart colours are validated for colour-blind separation and contrast in both themes (D-25).
> - Playwright `e2e/progress.spec.ts` covers two sessions → record, charts, per-set e1RM and the heatmap.

## Phase 5: Ratings, body map, population (≈5 days)

| #   | Task                                                                                                                                         | Covers            |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 5.1 | Write the standards table (`catalog/standards.ts`) for all scored exercises, both sexes + hold ladders. Review the seeds in ALGORITHMS §3.1. | FR-RAT-01, D-07   |
| 5.2 | `calc/score`, allometric + age adjustment, transfer factors, decay.                                                                          | FR-RAT-01/04      |
| 5.3 | Muscle + overall aggregation, unrated rules.                                                                                                 | FR-RAT-02/03      |
| 5.4 | Body map wired to scores: tier marble finishes per region, hover card, muscle detail page.                                                   | FR-RAT-06         |
| 5.5 | Dashboard: statue hero, overall tier, strongest/weakest muscles, recent PRs.                                                                 | —                 |
| 5.6 | Population toggle (Lifters / Everyone) with estimate labels + method popovers.                                                               | FR-RAT-07, NFR-07 |

**Exit:** every muscle you train has a tier. "How is this calculated?" reproduces each number from its inputs. A sanity review with you: do the tiers _feel_ right? Tune config if not.

> **Status 2026-12-29: built; your review is open.** Scoring, aggregation and explanations are tested (`calc/score.test.ts`, `analytics/ratings.test.ts`, `e2e/ratings.spec.ts`). A muscle needs two sessions of a primary exercise within 180 days (ALGORITHMS §4), and your samples hold one of each, so your statue stays uncarved until you import more. Notes:
>
> - Statue on the dashboard with overall tier, strongest and weakest muscles and a hover card; muscle pages (`/muscles/view?m=…`); score and tier on exercise pages.
> - Comparison with lifters or everyone is off by default (D-28). Standards: D-27.

## Phase 6: Progressive overload (≈3 days)

| #   | Task                                                                                                             | Covers    |
| --- | ---------------------------------------------------------------------------------------------------------------- | --------- |
| 6.1 | `calc/overload` (double progression, warm-up filter, deload, levels/holds), table-driven tests for every branch. | FR-OVL-01 |
| 6.2 | Per-exercise settings UI (range, sets, increment, mode).                                                         | FR-OVL-02 |
| 6.3 | Stall detection + suggestions.                                                                                   | FR-OVL-03 |
| 6.4 | "Next workout" page from a past workout / Garmin workout name, print-friendly.                                   | FR-OVL-04 |

**Exit:** for your last 5 workouts the targets match what you'd do by hand.

> **Status 2026-12-29: built; your review is open.** Every branch has a table test (`calc/overload.test.ts`); `e2e/overload.spec.ts` covers targets and settings. Your library has 2 strength workouts, so the 5-workout check waits for more imports. Notes:
>
> - `/next` builds a printable plan from any past workout; exercise pages show the next-session target, stall advice and settings. Settings are stored in `meta`, so backups carry them.

## Phase 6.5: Demo, owner access, API keys (≈4 days)

| #     | Task                                                                           | Covers             |
| ----- | ------------------------------------------------------------------------------ | ------------------ |
| 6.5.1 | Spike with the owner's key: endpoints, set data, CORS, terms. Stop if no sets. | DEMO-AND-ACCESS §6 |
| 6.5.2 | Synthetic demo library, separate database, banner.                             | FR-DEMO            |
| 6.5.3 | Owner password, session cookie, rate limit.                                    | FR-AUTH-01..05     |
| 6.5.4 | Owner sync through the import pipeline.                                        | FR-AUTH-06/07      |
| 6.5.5 | Other users' keys, per the answer to O-4.                                      | FR-KEY             |

**Exit:** a logged-out visitor can explore the demo and can't reach any owner route; the password shows your own stats.

> **Status 2026-12-29: built.** Demo, owner password and sync work; on a local production server a sync imported all 43 activities. Weigh-ins from Garmin Connect sync too (tested against sample responses, not yet through a full sync). Still open: deploying, and O-4 (other users' keys, self-host only for now).
>
> **6.5.1 done 2026-12-29:** the key downloads original FIT files with full set data, so sync can go ahead. Browser calls are blocked, so it must run server-side (DEMO-AND-ACCESS §6).

## 🚀 v1 release (≈1 day)

Production deploy on Vercel, Lighthouse check, a11y pass (`design:accessibility-review`), README with privacy statement, backup reminder. Tag `v1.0.0`.

## Phase 7: Running, v1.1 (≈4 days)

| #   | Task                                                                   | Covers    |
| --- | ---------------------------------------------------------------------- | --------- |
| 7.1 | Run summaries + trends (weekly/monthly distance, pace, HR, elevation). | FR-RUN-01 |
| 7.2 | Best efforts sliding window + PB table.                                | FR-RUN-02 |
| 7.3 | Riegel + VDOT predictions.                                             | FR-RUN-03 |
| 7.4 | Running score/tier + percentile; runner medallion on dashboard.        | FR-RUN-04 |
| 7.5 | ACWR warnings + next-week suggestion.                                  | FR-RUN-05 |

> **Status 2026-12-29: built**, with an end-to-end check on the demo (`e2e/running.spec.ts`). The female VDOT standards are our estimates and need a sanity review.

## Phase 8: Garmin sync, v2 (gated)

8.0 Apply to the Garmin Connect Developer Program **now** (approval takes weeks; you need the Vercel URL + privacy policy from v1). Build only if approved: accounts (magic link), Garmin OAuth, webhook → temp Postgres → browser pulls into the same import pipeline → server deletes its copy. (FR-SYNC-01/02, D-04/D-05)

---

## Risks

| Risk                                                | Impact                | Mitigation                                                                   |
| --------------------------------------------------- | --------------------- | ---------------------------------------------------------------------------- |
| Connect-side edits aren't in the original FIT (O-2) | wrong reps/weights    | Phase 0 check. Set editor (FR-IMP-07). Look into the full-export JSON        |
| Notes not in the activity FIT (O-1)                 | remap can't use notes | Rules also match on exercise + date range + workout name                     |
| Standards feel off                                  | ratings not trusted   | Everything lives in config. Tuning session in Phase 5. Transparency popovers |
| IndexedDB cleared by the browser                    | data loss             | `storage.persist()`, backup nudges, re-import is idempotent                  |
| Garmin rejects the API application                  | no auto-sync          | Upload stays the main path. Re-uploads are safe                              |

## Totals

Phases 0–6 + release ≈ **5–6 weeks** part-time for v1. Running is +1 week.
