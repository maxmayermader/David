// Phase 6 end to end (FR-OVL-01/02/04): targets from a past workout, and settings that change them. Synthetic data only.
import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { buildFit } from "../src/lib/import/test-fit";

async function fixtureZip(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "pull.fit",
    buildFit({
      workoutName: "Pull",
      // Recent, so it doesn't count as time off.
      start: new Date(Date.now() - 3 * 86_400_000),
      steps: [{ category: "pullUp", exercise: "weightedPullUp" }],
      sets: [6, 6, 5].map((reps) => ({
        category: "pullUp" as const,
        name: "weightedPullUp",
        reps,
        lb: 100,
        durationS: 40,
        step: 0,
      })),
    }),
  );
  return Buffer.from(await zip.generateAsync({ type: "uint8array" }));
}

test("next workout targets follow your settings", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/import");
  await page.getByTestId("import-input").setInputFiles({
    name: "g.zip",
    mimeType: "application/zip",
    buffer: await fixtureZip(),
  });
  await expect(page.getByTestId("import-report")).toBeVisible({
    timeout: 20_000,
  });

  await page.goto("/next");
  const plan = page.getByTestId("next-workout");
  await expect(plan).toContainText("7, 7, 6 @ +100 lb");

  await expect(plan).toContainText("Last time: 6, 6, 5 @ +100 lb");

  await plan.getByRole("link", { name: "Pull-up" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const form = page.getByTestId("overload-settings");
  await form.getByLabel("Fewest reps").fill("3");
  await form.getByLabel("Most reps").fill("5");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("next-session")).toContainText(
    "3 × 3 @ +105 lb",
  );
  await expect(page.getByTestId("next-session")).toContainText(
    "All 3 sets hit 5 reps → +5 lb, aim for 3",
  );

  expect(errors).toEqual([]);
});
