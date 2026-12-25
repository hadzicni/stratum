import { expect, insist, userTest as test } from "./fixtures";

test.use({ viewport: { width: 320, height: 640 }, hasTouch: true });

test("adds a task from the bar at the bottom", async ({ page }) => {
  await page.goto("/board");
  const bar = page.getByRole("navigation", { name: "Quick access" });
  const dialog = page.getByRole("dialog", { name: "New task" });
  await insist(
    () => bar.getByRole("button", { name: "New task" }).tap({ timeout: 1000 }),
    () => expect(dialog).toBeVisible({ timeout: 2000 }),
  );
  await dialog.getByRole("textbox", { name: "Task" }).fill("Call Anna");
  await dialog.getByRole("button", { name: "Add task" }).tap();
  await expect(page.getByText("Call Anna", { exact: true })).toBeVisible();
});

for (const path of [
  "/board",
  "/week",
  "/week/review",
  "/month",
  "/year",
  "/completed",
  "/trash",
  "/profile",
  "/settings",
]) {
  test(`fits ${path} on a narrow screen`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    const tooWide = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth - clientWidth;
    });
    expect(tooWide).toBeLessThanOrEqual(0);
  });
}
