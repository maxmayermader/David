// Phase 7 end to end (FR-RUN-01..05) on the demo, checked against numbers that must agree with each other,
// plus the phone layout (NFR-06).
import { expect, test } from "@playwright/test";

test("running page, run details and phone menu", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await page.getByRole("button", { name: "Explore the demo" }).click();
  await expect(page.getByTestId("run-medallion")).toContainText(
    "Predicted 5K",
    {
      timeout: 30_000,
    },
  );

  await page.goto("/running");
  await expect(page.getByTestId("run-rating")).toContainText("/ 100");
  await expect(page.getByTestId("run-load")).toContainText(
    "Next 7 days, at most",
  );
  await page.getByRole("radio", { name: "Pace" }).click();
  await expect(page.getByTestId("chart-runs")).toContainText(
    "Average pace per week",
  );

  // The 5K best is the prediction source, so Riegel gives the same time back.
  const fiveK = page.getByTestId("run-bests").getByRole("row", { name: /^5K/ });
  const best = await fiveK.getByRole("cell").nth(1).innerText();
  await expect(
    page.getByTestId("run-predictions").getByRole("row", { name: /^5K/ }),
  ).toContainText(best);

  await fiveK.getByRole("link").click();
  await expect(page.getByTestId("run-splits").getByRole("row")).not.toHaveCount(
    1,
  );
  await expect(page.getByTestId("run-efforts")).toContainText("Personal best");

  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Running" }).click();
  await expect(
    page.getByRole("heading", { name: "Running", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  const noSidewaysScroll = async () =>
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
      page.url(),
    ).toBe(0);
  await noSidewaysScroll();
  for (const path of [
    "/",
    "/import",
    "/owner",
    "/body",
    "/exercises",
    "/next",
    "/settings",
    "/history/new",
    "/history",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await noSidewaysScroll();
  }

  // A set and its Edit button share a line on a phone.
  await page
    .getByTestId("history-list")
    .getByRole("link", { name: /Push/ })
    .first()
    .click();
  const edit = page.getByRole("button", { name: "Edit set 1 of Bench press" });
  await expect(edit).toBeVisible();
  await noSidewaysScroll();
  const row = await edit.locator("xpath=ancestor::li[1]").boundingBox();
  expect(row!.height).toBeLessThan(60);
  expect(errors).toEqual([]);
});
