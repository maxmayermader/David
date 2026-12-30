// Phase 6.5 (FR-DEMO-01..04, FR-AUTH-05): the demo opens from an empty library and leaves it untouched,
// and Garmin routes are closed to a visitor.
import { expect, test } from "@playwright/test";

test("explore the demo, then leave it", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  await page.getByRole("button", { name: "Explore the demo" }).click();
  await expect(page.getByTestId("library-banner")).toContainText("Demo data", {
    timeout: 30_000,
  });
  await expect(page.getByText("Your lifts").first()).toBeVisible();

  await page.goto("/next");
  await expect(page.getByTestId("next-workout")).toContainText("Back squat");
  await page.goto("/import");
  await expect(page.getByText("Leave it to import")).toBeVisible();

  await page.getByRole("button", { name: "Leave demo" }).click();
  await expect(page.getByText("Your statue starts here")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a visitor can't use the owner's Garmin routes", async ({ request }) => {
  for (const url of ["/api/garmin/activities", "/api/garmin/activities/1"]) {
    const res = await request.get(url);
    // 404 when owner access isn't set up, 401 when it is.
    expect([401, 404]).toContain(res.status());
  }
});
