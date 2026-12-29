// Phase 3 end to end: stand-ins land on the right exercises, unmapped Garmin exercises can be mapped with a rule,
// sets can be edited, and workouts can be logged by hand. Synthetic data only.
import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { buildFit, pullDay } from "../src/lib/import/test-fit";

async function fixtureZip(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file("pull.fit", pullDay());
  zip.file(
    "push.fit",
    buildFit({
      serial: 55,
      start: new Date("2026-12-20T18:00:00Z"),
      sets: [
        { category: "shoulderStability", reps: 4, durationS: 60 },
        { category: "shoulderStability", reps: 4, durationS: 60 },
      ],
    }),
  );
  return Buffer.from(await zip.generateAsync({ type: "uint8array" }));
}

test("map, edit and log", async ({ page }) => {
  await page.goto("/import");
  await page
    .getByTestId("import-input")
    .setInputFiles({
      name: "g.zip",
      mimeType: "application/zip",
      buffer: await fixtureZip(),
    });
  await expect(page.getByTestId("import-report")).toBeVisible({
    timeout: 20_000,
  });

  // The dragon-flag note and the front lever alias are already mapped in history.
  await page.goto("/history");
  await page.getByRole("link", { name: /Pull/ }).click();
  const sets = page.getByTestId("workout-sets");
  await expect(
    sets.getByRole("heading", { name: "Dragon flag" }),
  ).toBeVisible();
  await expect(
    sets.getByRole("heading", { name: "Tuck front lever" }),
  ).toBeVisible();

  // Edit the dragon flag set: it had no reps.
  await page.getByRole("button", { name: "Edit set 1 of Dragon flag" }).click();
  await page.getByLabel("Reps").fill("6");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(sets.getByText("edited")).toBeVisible();

  // The category-only Shoulder Stability sets need mapping; map them to planche at lean.
  await page.goto("/exercises");
  const unmapped = page.getByTestId("unmapped");
  await expect(unmapped).toContainText("Shoulder Stability (category only)");
  await unmapped.getByRole("button", { name: "Map…" }).click();
  const dialog = page.getByRole("dialog", { name: "New rule" });
  await dialog
    .getByRole("combobox", { name: "Exercise", exact: true })
    .selectOption("planche_hold");
  await dialog.getByRole("combobox", { name: "Level" }).selectOption("lean");
  await expect(dialog.getByTestId("rule-preview")).toContainText(
    "Affects 2 sets in 1 workout",
  );
  await dialog.getByRole("button", { name: "Save rule" }).click();
  await expect(page.getByTestId("unmapped")).toHaveCount(0);
  await expect(page.getByTestId("rules-list")).toContainText(
    "Shoulder Stability (category only)→Planche lean",
  );

  // Log a workout by hand.
  await page.goto("/history/new");
  await page.getByLabel("Name (optional)").fill("Park skills");
  await page
    .getByRole("combobox", { name: "Set 1 exercise" })
    .selectOption("pseudo_planche_push_up");
  await page.getByTestId("logger-row").getByLabel("Reps").fill("10");
  await page.getByRole("button", { name: "Add set (copy last)" }).click();
  await page.getByRole("button", { name: /Save workout \(2 sets\)/ }).click();
  await expect(
    page.getByRole("heading", { name: "Park skills" }),
  ).toBeVisible();
  await expect(
    page
      .getByTestId("workout-sets")
      .getByRole("heading", { name: "Pseudo planche push-up" }),
  ).toBeVisible();
});
