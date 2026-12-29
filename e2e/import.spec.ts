// End-to-end: upload a zip in a real browser and check the report and dedupe (PLAN Phase 2 exit criteria).
// The fixture is generated at test time (synthetic FIT files), so no personal data is involved.
import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { buildFit, pullDay } from "../src/lib/import/test-fit";

async function fixtureZip(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file("pull.fit", pullDay());
  zip.file(
    "run.fit",
    buildFit({
      serial: 77,
      start: new Date("2026-12-24T21:55:00Z"),
      utcOffsetMin: -600,
      run: { speed: 2.8, seconds: 900 },
    }),
  );
  zip.file("readme.txt", "not a fit file");
  return Buffer.from(await zip.generateAsync({ type: "uint8array" }));
}

test("import a zip, see the report, re-import adds nothing", async ({
  page,
}) => {
  const zip = {
    name: "garmin.zip",
    mimeType: "application/zip",
    buffer: await fixtureZip(),
  };
  await page.goto("/import");
  await expect(page.getByText("Your library is empty")).toBeVisible();

  await page.getByTestId("import-input").setInputFiles(zip);
  const report = page.getByTestId("import-report");
  await expect(
    report.getByRole("heading", { name: "Carved 2 new workouts" }),
  ).toBeVisible();
  await expect(report).toContainText("1 strength session, 1 run");
  await expect(report).toContainText("Weighted Pull-up");
  await expect(report).toContainText("1 set look pressed through");
  await expect(page.getByTestId("library-summary")).toContainText(
    "2 activities",
  );

  await page.getByRole("button", { name: "Import more" }).click();
  await page.getByTestId("import-input").setInputFiles(zip);
  await expect(
    report.getByRole("heading", { name: /Nothing new/ }),
  ).toBeVisible();
  await expect(page.getByTestId("library-summary")).toContainText(
    "2 activities",
  );
});

test("the library survives a reload and appears in settings", async ({
  page,
}) => {
  await page.goto("/import");
  await page
    .getByTestId("import-input")
    .setInputFiles({
      name: "garmin.zip",
      mimeType: "application/zip",
      buffer: await fixtureZip(),
    });
  await expect(page.getByTestId("import-report")).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByTestId("library-summary")).toContainText(
    "2 activities",
  );
});
