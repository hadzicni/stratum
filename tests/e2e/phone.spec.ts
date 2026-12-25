import { addTask, expect, insist, userTest as test } from "./fixtures";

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

test("shows all details of a new task on request", async ({ page }) => {
  await page.goto("/board");
  const bar = page.getByRole("navigation", { name: "Quick access" });
  const dialog = page.getByRole("dialog", { name: "New task" });
  await insist(
    () => bar.getByRole("button", { name: "New task" }).tap({ timeout: 1000 }),
    () => expect(dialog).toBeVisible({ timeout: 2000 }),
  );
  const time = dialog.getByRole("button", { name: "Time: None" });
  const repeat = dialog.getByRole("combobox", { name: "Repeat" });
  await expect(time).toBeHidden();
  await dialog.getByRole("button", { name: "More details" }).tap();
  await expect(time).toBeFocused();
  await expect(repeat).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Add task" }),
  ).toBeInViewport();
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

test("lists the tasks of a day below the month", async ({ page }) => {
  await page.goto("/week");
  // While it loads, there can be a hidden copy.
  await expect(
    page.getByText("Nothing planned.").filter({ visible: true }),
  ).toBeVisible();
  await addTask(page, "Water the plants");
  await page.goto("/month");
  const task = page.getByRole("button", {
    name: "Water the plants",
    exact: true,
  });
  await expect(task).toBeVisible();

  // None of its days has passed.
  await page.getByRole("link", { name: "Next month" }).tap();
  await expect(page).toHaveURL(/\?month=/);
  const day = page
    .getByRole("link", { name: /, 15 / })
    .filter({ visible: true });
  await expect(day).toHaveCount(1);
  await day.tap();
  const tasks = page.getByRole("region", { name: /, 15 / });
  await expect(tasks.getByText("Nothing planned.")).toBeVisible();
  await tasks.getByRole("button", { name: "Add a task on this day" }).tap();
  const dialog = page.getByRole("dialog", { name: "New task" });
  await dialog.getByRole("textbox", { name: "Task" }).fill("Call Anna");
  await dialog.getByRole("button", { name: "Add task" }).tap();
  await expect(tasks.getByText("Call Anna", { exact: true })).toBeVisible();

  await tasks.getByRole("link", { name: "Open in the week" }).tap();
  await expect(page).toHaveURL(/\/week\?day=.+-15$/);
});

test("shows the days that are over next to each other", async ({ page }) => {
  // The Monday of the week before.
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7) - 7);
  await page.goto(`/week?day=${monday.toISOString().slice(0, 10)}`);
  const days = page.locator("[data-past]");
  await expect(days).toHaveCount(7);
  const tops = await days.evaluateAll((all) =>
    all.map((day) => Math.round(day.getBoundingClientRect().top)),
  );
  const [open, first, ...others] = tops;
  expect(first).toBeGreaterThan(open);
  expect(new Set(others)).toEqual(new Set([first]));
});
