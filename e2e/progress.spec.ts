// Phase 4 end to end (FR-STR-01..05): two pull sessions plus a bodyweight → e1RM per set, a record,
// the exercise page charts, the training calendar and the dashboard. Synthetic data only.
import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { buildFit, pullDay } from "../src/lib/import/test-fit";

async function fixtureZip(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file("pull1.fit", pullDay({ start: new Date("2026-12-01T18:00:00Z") }));
  zip.file(
    "pull2.fit",
    buildFit({
      serial: 77,
      start: new Date("2026-12-05T18:00:00Z"),
      steps: [{ category: "pullUp", exercise: "weightedPullUp" }],
      sets: [
        {
          category: "pullUp",
          name: "weightedPullUp",
          reps: 6,
          lb: 100,
          durationS: 40,
          step: 0,
        },
        {
          category: "pullUp",
          name: "weightedPullUp",
          reps: 4,
          lb: 100,
          durationS: 40,
          step: 0,
        },
      ],
    }),
  );
  return Buffer.from(await zip.generateAsync({ type: "uint8array" }));
}

test("progress from two sessions", async ({ page }) => {
  await page.goto("/body");
  await page.getByLabel(/Weight \(/).fill("168");
  await page.getByRole("button", { name: "Add weight" }).click();
  await expect(page.getByRole("button", { name: /168 lb/ })).toBeVisible();

  await page.goto("/import");
  await page
    .getByTestId("import-input")
    .setInputFiles({
      name: "garmin.zip",
      mimeType: "application/zip",
      buffer: await fixtureZip(),
    });
  await expect(page.getByTestId("import-report")).toBeVisible({
    timeout: 20_000,
  });

  // Dashboard: weekly volume and the 1RM record from the second session.
  await page.goto("/");
  await expect(page.getByTestId("chart-weekly")).toBeVisible();
  await expect(page.getByTestId("pr-timeline")).toContainText("Pull-up: e1RM");

  // Exercise page: charts and the record ring.
  await page.goto("/exercises/view?key=pull_up");
  await expect(
    page.getByRole("heading", { name: "Pull-up", level: 1 }),
  ).toBeVisible();
  await expect(page.getByTestId("chart-e1rm")).toBeVisible();
  await expect(
    page.getByTestId("sessions-table").locator("tbody tr"),
  ).toHaveCount(2);
  await expect(page.getByTestId("exercise-prs")).toContainText("1RM record");

  // Workout page: e1RM beside each set and the badge on the record set.
  // 6 × +100 lb at 168 lb: (76.2 + 45.36) × 1.18065 − 76.2 = 67.32 kg = +148.5 lb (to 0.5).
  await page.getByTestId("sessions-table").getByRole("link").first().click();
  await expect(page.getByTestId("workout-sets")).toContainText("1RM record");
  await expect(page.getByTestId("workout-sets")).toContainText(
    /\+148\.5\s?lb 1RM/,
  );

  // History calendar.
  await page.goto("/history");
  await expect(
    page.getByRole("img", { name: /Training days heatmap/ }),
  ).toBeVisible();
});
