# The David — Algorithms

Every formula here becomes a **pure TypeScript function** in `src/lib/calc/` with unit tests (NFR-03). All constants live in `src/lib/calc/config.ts` so they can be tuned without touching logic. Units inside these functions are SI (kg, m, s).

---

## 1. e1RM for a single set

Inputs: load `w` (kg), reps `r`.

| Reps  | Formula                                                  | Confidence            |
| ----- | -------------------------------------------------------- | --------------------- |
| r = 1 | `w`                                                      | high                  |
| 2–10  | mean of Epley `w·(1 + r/30)` and Brzycki `w·36/(37 − r)` | high                  |
| 11–20 | Wathan `100·w / (48.8 + 53.8·e^(−0.075·r))`              | medium                |
| > 20  | Wathan at r = 20 (capped)                                | low, shown with a "~" |

- A session's e1RM for an exercise = the max over its working sets.
- Sets with `r = 0` or no load data are ignored for e1RM but still count toward volume where possible.

## 2. Effective load (bodyweight, weighted, assisted)

`BW` = bodyweight on that date (FR-PRO-02). `k` = the exercise's bodyweight coefficient (share of BW actually moved).

```
effectiveLoad = k·BW + added − assistance
e1RM_total    = e1RM(effectiveLoad, r)            // §1
e1RM_added    = e1RM_total − k·BW                 // shown as "+X lb 1RM" for weighted calisthenics
relative      = e1RM_total / BW                   // what gets scored
```

Seed coefficients (tunable, cited in the in-app "How is this calculated?"):

| Exercise                      | k    | Note                                                 |
| ----------------------------- | ---- | ---------------------------------------------------- |
| Pull-up / chin-up / muscle-up | 1.00 | convention used by most calculators                  |
| Dip                           | 0.95 |                                                      |
| Handstand push-up             | 0.92 |                                                      |
| Pseudo planche push-up        | 0.75 | estimate. Depends on lean, so it can be set per user |
| Decline push-up               | 0.70 |                                                      |
| Pike push-up                  | 0.70 | estimate                                             |
| Push-up                       | 0.64 | EMG/force-plate studies, ~64% BW at the top          |
| Inverted row                  | 0.55 | at horizontal                                        |
| Pistol squat                  | 0.80 |                                                      |
| Dragon flag                   | 0.55 | estimate. Scored on core standards                   |
| Ab wheel rollout              | 0.50 | estimate                                             |
| Back extension                | 0.50 | estimate                                             |
| Hanging leg raise             | 0.40 | estimate                                             |
| Hanging knee raise            | 0.30 | estimate                                             |
| Hollow rock                   | 0.30 | estimate                                             |

**Assisted:** `assistance` = machine counterweight, or the band value (defaults: light 15 lb, medium 30 lb, heavy 50 lb, editable).

**Bodyweight on a date** (FR-PRO-02): one value per day (manual beats watch; same-source readings averaged), linear interpolation by calendar day between the nearest entries, flat before the first and after the last. `src/lib/calc/bodyweight.ts`.

## 3. Exercise score (0–100)

### 3.1 Standards

Each scored exercise has 5 thresholds per sex, **Beginner, Novice, Intermediate, Advanced, Elite**, expressed in one of three ways:

- `ratio`: e1RM / BW at a reference bodyweight (barbell and weighted lifts, and bodyweight moves via `relative` from §2)
- `level`: progression-level index for holds (§3.4)
- `vdot`: running (§6)

**Allometric bodyweight adjustment** (heavier people lift more in absolute terms but less per kg):

```
threshold_kg(BW) = ratio_ref · BW_ref · (BW / BW_ref)^0.67
BW_ref = 80 kg (male), 62 kg (female)
```

**Age adjustment** (age-graded lift = lift / A(age)):

```
A(age) = 0.85 + 0.0214·(age − 16)   for 16 ≤ age < 23
       = 1.0                        for 23 ≤ age ≤ 40
       = max(0.6, 1 − 0.01·(age − 40)) for age > 40
```

Seed standards (male, `ratio_ref`; female = ×0.65 upper body, ×0.75 lower body). **Written by us from widely published rules of thumb: estimates.** The full table is `src/lib/exercises/standards.ts`; the main lifts are:

| Exercise           | Beg  | Nov  | Int  | Adv  | Elite |
| ------------------ | ---- | ---- | ---- | ---- | ----- |
| Back squat         | 0.75 | 1.00 | 1.50 | 2.00 | 2.50  |
| Deadlift           | 1.00 | 1.25 | 1.75 | 2.25 | 2.75  |
| Bench press        | 0.50 | 0.75 | 1.00 | 1.50 | 1.90  |
| Overhead press     | 0.35 | 0.50 | 0.70 | 0.90 | 1.15  |
| Barbell row        | 0.45 | 0.65 | 0.90 | 1.20 | 1.50  |
| Pull-up (relative) | 0.80 | 1.05 | 1.25 | 1.50 | 1.80  |
| Dip (relative)     | 0.85 | 1.10 | 1.35 | 1.65 | 2.00  |

### 3.2 Score from a scalar

Interpolate the age- and bodyweight-adjusted value `x` piecewise-linearly through these anchors:

| Anchor | 0.5·Beg | Beg | Nov | Int | Adv | Elite | 1.15·Elite |
| ------ | ------- | --- | --- | --- | --- | ----- | ---------- |
| Score  | 0       | 15  | 35  | 55  | 75  | 90    | 100        |

Clamp to [0, 100]. Tier = SPEC FR-RAT-05 bands. Subdivision I/II/III = the band's lower, middle or upper third.

Also in the code table: curl (0.2 / 0.35 / 0.5 / 0.65 / 0.85), pushdown, lateral raise (per hand), face pull, calf raise, Russian twist. **Core moves** that only move a share k of bodyweight (dragon flag, ab wheel, hanging leg raise) use thresholds `k × [1.05, 1.15, 1.3, 1.45, 1.65]` (dragon flag `k × [0.95, 1.05, 1.18, 1.35, 1.55]`), with no allometry or sex scaling, so they measure reps.

**Hold levels** (male / female): planche and front lever 1, 2, 3, 4, 6 / 1, 1.5, 2.5, 3.5, 5; L-sit 1, 2, 3, 3.5, 4.5; Copenhagen 1, 1.5, 2, 2.5, 3.5.

Each session is scored with that day's bodyweight and age (D-13).

### 3.3 Exercises without their own standards

They borrow a related standard through a **transfer factor**: thresholds = factor × the borrowed thresholds (incline bench 0.85 × bench, dumbbell bench per hand 0.37 × bench, ring dip 0.95 × dip, so rings score a little higher). Plain and side planks have no standard: tracked and charted but **not scored**.

### 3.4 Isometric holds

Each family has a ladder of level indices, for example:

- Planche: lean 1, tuck 2, adv. tuck 3, straddle 4, half-lay 5, full 6
- Front lever: tuck 1, adv. tuck 2, one-leg 3, straddle 4, half-lay 5, full 6
- L-sit/V-sit, handstand, Copenhagen plank (short lever 1, long lever 2, long + reach 3) work the same way

```
L = level + clamp(0.5·log2(t / 10 s), −0.5, +0.5)     // a 10 s hold = level itself; 40 s = level + 0.5 (capped)
```

A hold with no ladder (plank, side plank) only reports seconds.

The standards for holds are level thresholds, e.g. planche: Beg 1.0, Nov 2.0, Int 3.0, Adv 4.0, Elite 6.0. Then score via §3.2 with `x = L`. Bodyweight and age adjustments don't apply to holds.

### 3.5 Progress and records (FR-STR-02/04/05)

- **Session best** = max e1RM over its working sets (not warm-ups, not pressed through). **Trend** = exponential moving average of session bests, `trend ← trend + 0.35·(best − trend)` (`TREND_ALPHA`).
- **Added 1RM** (bodyweight exercises) = e1RM_total − k·BW on that day.
- **Records** are judged against all earlier sessions, from the second session on: e1RM above the previous best; more reps than ever at that added load or any heavier one (assisted: at that assistance or less); a level above the highest so far; a longer hold at a level already reached.
- **Weekly hard sets**: per muscle, each working set adds the catalog weight if it's ≥ 0.5 (primary 1, secondary 0.5; minor 0.25 doesn't count). Per region, a set adds the largest such weight among its muscles in that region.

## 4. Muscle and overall scores

Each exercise has muscle weights `w ∈ {1 (primary), 0.5 (secondary), 0.25 (tertiary)}`.

```
muscleScore(m) =
  candidates = scored exercises with w(m) ≥ 0.5, using current score (§4.1)
  take the top 3 by w·score
  Σ(w·score) / Σ(w)
```

- **Rated** only if there's ≥ 1 primary exercise with ≥ 2 sessions in the last 180 days. Otherwise "Unrated".
- **Overall** = weighted mean of rated muscles. Weights: quads, glutes, hamstrings, chest, lats, upper back 1.5; delts ×3, triceps, biceps, lower back, abs 1.0; forearms, calves, obliques, adductors 0.5.

### 4.1 Decay (current strength)

```
current e1RM(ex) = max over sessions in last 365 d of  e1RM_s · d(ageDays)
d(t) = 1                                   t ≤ 28
     = max(0.85, 1 − 0.005·(t − 28)/7)     t > 28        // −0.5%/week after 4 weeks, floor 85%
```

All-time best = max with no decay. For holds the level index isn't a quantity, so decay multiplies the **score** instead. The current score is the best of each session's decayed score.

### 4.2 Population percentile (FR-RAT-07)

Linear interpolation of the score through these anchors:

| Score           | 0   | 15  | 35  | 55  | 75  | 90   | 100   |
| --------------- | --- | --- | --- | --- | --- | ---- | ----- |
| vs **Lifters**  | 0   | 5   | 20  | 50  | 80  | 97   | 99.9  |
| vs **Everyone** | 0   | 40  | 65  | 85  | 96  | 99.5 | 99.99 |

Always labeled as estimates.

## 5. Progressive overload: double progression (FR-OVL)

Per exercise: range `[lo, hi]` (reps or seconds), `targetSets`, `increment`, `mode` (`load` | `level`).

Defaults: the range and increment come from each catalog entry (`catalog.ts`), 3 target sets, and `level` mode for exercises with a ladder. All can be changed per exercise (FR-OVL-02). New loads round to 2.5 lb / 1.25 kg.

**Working sets** = not flagged warm-up AND load ≥ 60% of the session's top load for that exercise.

The first rule that fits wins:

| #   | When                                                                             | Next session                                                                   |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1   | Nothing counted last time                                                        | Aim for `lo` and count                                                         |
| 2   | ≥ 21 days since the last session (≥ 42)                                          | Ease back in: 10% (20%) lighter                                                |
| 3   | The last session was a **light** one, and the harder work before it was in range | Back to the harder session's load and reps, at most 12% more load moved        |
| 4   | Every working set reached `hi`, and #sets ≥ `targetSets`                         | Mode `load`: + increment, aim for `lo`. Mode `level`: next level, aim for `lo` |
| 5   | Stalled, with no light session in the last 4                                     | One easier session (deload)                                                    |
| 6   | Even the best set was under `lo`                                                 | The load where `lo` is realistic (Epley, from the average reps)                |
| 7   | Any set under `lo`, twice running                                                | Deload, then rebuild from there                                                |
| 8   | Any set under `lo`                                                               | Same load, every set to `lo`                                                   |
| 9   | Too few sets, all at `hi`                                                        | Fill up the sets first                                                         |
| 10  | Same load and no more total reps than the session before                         | +1 rep (+2 s) on the weakest set only                                          |
| 11  | Otherwise                                                                        | +1 rep (+2 s) on each set below `hi`                                           |

Details:

- **Load moved** counts the bodyweight share (§2), so a deload on a +90 lb pull-up takes 10% off bodyweight plus 90 lb. Without a known bodyweight, the entered load is used.
- **Deload:** 10% off the load moved, at least one plate step. Reps: one fewer than Epley predicts at that load, within `[lo, hi−2]`. Exercises with a ladder go one level down at `hi−2`. With nothing to take off: a third fewer reps or seconds.
- **Light session:** compared with the 3 before it, an easier level, a load under 95% that extra reps don't make up for (Epley), or ≤ 75% of the average reps at the same load.
- **Bigger jumps:** every set 2+ reps over `hi` earns one more increment (up to 3), never more than 10% of the load moved.
- **Jumps too big for the lift** (weighted exercises): if Epley says `lo` isn't reachable at the next load, get every set to the reps that make it reachable first (up to `hi+5`).
- Back-off sets keep their own load when the load repeats.
- Level ladders: only sets at the session's highest level count. "Already at the top" keeps the level.
- Assisted exercises progress by **less** assistance and deload by adding it.
- Weighted sets with no load logged can't get heavier.
- **Stall (FR-OVL-03):** best session e1RM hasn't gone up in the last 3 sessions AND over 28 days → flag it. For bodyweight and assisted exercises, neither the total nor the added e1RM may have gone up. If it's still stalled after a deload, suggest a new range or a variation instead.
- The reason string is generated from whichever rule fired.
- The thresholds (`OVERLOAD` in `config.ts`) are common coaching rules of thumb, not measured values.

## 6. Running (v1.1)

- **Best efforts:** a two-pointer sliding window over the cumulative (distance, time) record stream, interpolating linearly at the window edges. Targets: 1 km, 1 mi, 5K, 10K, 21.0975K, 42.195K.
- **Riegel:** `T2 = T1 · (D2/D1)^1.06`, from the best effort of ≥ 3 km in the last 8 weeks.
- **VDOT (Daniels–Gilbert):**
  ```
  v   = D / T  (m/min),  t = T (min)
  VO2 = −4.60 + 0.182258·v + 0.000104·v²
  %max= 0.8 + 0.1894393·e^(−0.012778·t) + 0.2989558·e^(−0.1932605·t)
  VDOT= VO2 / %max
  ```
  Predictions = solve VDOT back for each distance (bisection). Show the Riegel and VDOT predictions side by side.
- **Running score:** VDOT through §3.2, with standards by sex and age band (male 20–29: 30 / 38 / 45 / 53 / 63; female: 26 / 33 / 39 / 46 / 55, both our estimates; age-adjusted with the same A(age)). Percentile from the anchors in §4.2.
- **Which effort counts:** for each run, race-distance best efforts of ≥ 3 km and the whole run, on elapsed time (pauses count). The rating uses the last 365 days with the §4.1 decay; predictions use the strongest effort of the last 56 days.
- **Glitch guard:** an effort faster than the world record for its distance, or above VDOT 90, is ignored.
- **Treadmill:** when you corrected the distance on the watch, the record stream is stretched to the corrected total before efforts and splits are read.
- **Load ratio (ACWR):** `acute = distance in last 7 d`, `chronic = (distance in last 28 d)/4`, ratio = acute/chronic; the same on time. Needs ≥ 28 days of history. Warn > 1.3, alert > 1.5. Suggested next 7 days, at most `min(chronic·1.3, max(acute, chronic)·1.10)`, so one easy week doesn't shrink the next.
