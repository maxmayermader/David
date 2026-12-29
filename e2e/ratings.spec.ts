// Phase 5 end to end (FR-RAT-01..07): profile + two sessions → tiers on the statue, explanations, muscle page, percentiles.
// Synthetic data only.
import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { pullDay } from "../src/lib/import/test-fit";

async function fixtureZip(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file("pull1.fit", pullDay({ start: new Date("2026-12-01T18:00:00Z") }));
  zip.file(
    "pull2.fit",
    pullDay({ serial: 77, start: new Date("2026-12-05T18:00:00Z") }),
  );
  return Buffer.from(await zip.generateAsync({ type: "uint8array" }));
}

test("ratings from two sessions", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/body");
  await page.getByLabel(/Weight \(/).fill("168");
  await page.getByRole("button", { name: "Add weight" }).click();
  await expect(page.getByRole("button", { name: /168 lb/ })).toBeVisible();
  await page.getByRole("radio", { name: "Male", exact: true }).click();

  await page.goto("/import");
  await page.getByTestId("import-input").setInputFiles({
    name: "g.zip",
    mimeType: "application/zip",
    buffer: await fixtureZip(),
  });
  await expect(page.getByTestId("import-report")).toBeVisible({
    timeout: 20_000,
  });

  await page.goto("/");
  await expect(page.getByTestId("overall")).toContainText("/ 100");
  await expect(page.getByTestId("percentile")).toHaveCount(0); // off by default
  await page.getByRole("radio", { name: "Lifters" }).click();
  await expect(page.getByTestId("percentile")).toContainText("estimate");
  await page.screenshot({ path: "test-results/statue.png", fullPage: true });

  await page.getByRole("button", { name: /^Lats:/ }).focus();
  await expect(page.getByTestId("hover-card")).toContainText("Pull-up");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Lats", level: 1 }),
  ).toBeVisible();
  await expect(page.getByTestId("chart-muscle-score")).toBeVisible();
  await page.getByRole("button", { name: "How is this calculated?" }).click();
  await expect(page.getByRole("dialog")).toContainText("Pull-up");
  await page.screenshot({ path: "test-results/muscle.png", fullPage: true });
  await page.keyboard.press("Escape");

  await page.goto("/exercises/view?key=pull_up");
  await expect(page.getByTestId("exercise-rating")).toContainText("/ 100");
  await page.getByRole("button", { name: "How is this calculated?" }).click();
  await expect(page.getByRole("dialog")).toContainText("Bodyweight that day");
  expect(errors).toEqual([]);
});
