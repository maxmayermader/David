// Phase 0 FIT inspector (docs/PLAN.md task 0.2).
// Usage: pnpm inspect-fit <file.fit | file.zip | folder> [...more] [--out samples/inspected]
// Reads FIT files (also inside zips, including Garmin's nested export zips) and writes, per file:
//   <name>.summary.json  readable summary (sets, exercises, notes, workout steps)
//   <name>.raw.json      every decoded message except the per-second record stream (first 3 kept)
// Then prints an overview to answer O-1 (are step notes in activity FITs?) and lists all Garmin exercises seen.
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { decodeFit, isFit } from "../src/lib/import/fit-decode";
import { summarizeFit, type FitSummary } from "../src/lib/import/fit-summary";

interface Input {
  name: string;
  bytes: Uint8Array;
}

async function* collect(p: string): AsyncGenerator<Input> {
  const s = await stat(p);
  if (s.isDirectory()) {
    for (const entry of (await readdir(p)).sort())
      yield* collect(path.join(p, entry));
  } else if (/\.zip$/i.test(p)) {
    yield* fromZip(path.basename(p), new Uint8Array(await readFile(p)));
  } else if (/\.fit$/i.test(p)) {
    yield { name: path.basename(p), bytes: new Uint8Array(await readFile(p)) };
  }
}

async function* fromZip(
  label: string,
  bytes: Uint8Array,
): AsyncGenerator<Input> {
  const zip = await JSZip.loadAsync(bytes);
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    if (/\.zip$/i.test(entry.name))
      yield* fromZip(`${label}/${entry.name}`, await entry.async("uint8array"));
    else if (/\.fit$/i.test(entry.name))
      yield {
        name: `${label}/${entry.name}`,
        bytes: await entry.async("uint8array"),
      };
  }
}

const safe = (name: string) =>
  name.replace(/[^\w.-]+/g, "_").replace(/\.fit$/i, "");
const json = (v: unknown) =>
  JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? Number(x) : x), 2);

async function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf("--out");
  const outDir = outIdx >= 0 ? args[outIdx + 1] : "samples/inspected";
  const paths =
    outIdx >= 0
      ? args.filter((_, i) => i !== outIdx && i !== outIdx + 1)
      : args;
  if (!paths.length) {
    console.error(
      "Usage: pnpm inspect-fit <file.fit|file.zip|folder> [...] [--out dir]",
    );
    process.exit(1);
  }
  await mkdir(outDir, { recursive: true });

  const summaries: Array<{ name: string; s: FitSummary }> = [];
  const exerciseCounts = new Map<string, number>();
  let failed = 0;

  for (const p of paths) {
    for await (const { name, bytes } of collect(p)) {
      if (!isFit(bytes)) {
        console.warn(`skip (not FIT): ${name}`);
        failed++;
        continue;
      }
      const { messages, errors } = decodeFit(bytes);
      if (errors.length)
        console.warn(`decode warnings in ${name}: ${errors.join("; ")}`);
      const s = summarizeFit(messages);
      summaries.push({ name, s });
      for (const set of s.sets.filter((x) => x.setType === "active")) {
        const key =
          set.exercises
            .map((e) => `${e.category}/${e.name ?? e.subtype ?? "?"}`)
            .join(" + ") || "(no exercise)";
        exerciseCounts.set(key, (exerciseCounts.get(key) ?? 0) + 1);
      }
      const raw = {
        ...messages,
        recordMesgs: (messages.recordMesgs ?? []).slice(0, 3),
      };
      await writeFile(
        path.join(outDir, `${safe(name)}.summary.json`),
        json({ file: name, ...s }),
      );
      await writeFile(path.join(outDir, `${safe(name)}.raw.json`), json(raw));
    }
  }

  console.log(
    `\nInspected ${summaries.length} FIT file(s)${failed ? `, ${failed} skipped` : ""} → ${outDir}\n`,
  );
  console.table(
    summaries.map(({ name, s }) => ({
      file: name.length > 40 ? "…" + name.slice(-39) : name,
      sport: [s.sport, s.subSport].filter(Boolean).join("/"),
      start: s.start?.slice(0, 16),
      workout: s.workoutName ?? "",
      activeSets: s.activeSetCount,
      steps: s.workoutSteps.length,
      notes: s.anyNotes ? "yes" : "",
      titles: s.exerciseTitles.length,
      userKg: s.userWeightKg ?? "",
    })),
  );

  if (exerciseCounts.size) {
    console.log(
      "\nGarmin exercises seen in active sets (category/name → sets):",
    );
    for (const [k, n] of [...exerciseCounts].sort((a, b) => b[1] - a[1]))
      console.log(`  ${String(n).padStart(4)}  ${k}`);
  }
  const withSteps = summaries.filter(({ s }) => s.workoutSteps.length).length;
  const withNotes = summaries.filter(({ s }) => s.anyNotes).length;
  console.log(
    `\nO-1 check: ${withSteps}/${summaries.length} files carry workout steps; ${withNotes} carry step notes.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
