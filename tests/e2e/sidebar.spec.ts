import { createPage, expect, insist, userTest as test } from "./fixtures";

test("collapses to its icons and stays that way", async ({ page }) => {
  await page.goto("/board");
  const sidebar = page.getByRole("complementary", { name: "Sidebar" });
  const lists = sidebar.getByRole("navigation", { name: "Lists" });
  const expand = sidebar.getByRole("button", { name: "Expand sidebar" });
  await expect(lists).toBeVisible();
  await insist(
    () =>
      sidebar
        .getByRole("button", { name: "Collapse sidebar" })
        .click({ timeout: 1000 }),
    () => expect(expand).toBeVisible({ timeout: 2000 }),
  );
  await expect(lists).toBeHidden();
  await expect(async () => {
    const cookies = await page.context().cookies();
    expect(cookies.find(({ name }) => name === "sidebar")?.value).toBe(
      "collapsed",
    );
  }).toPass();

  await page.reload();
  await expect(expand).toBeVisible();
  await expect(lists).toBeHidden();
  // An icon says where it leads, and leads there.
  const month = sidebar.getByRole("link", { name: "Month" });
  await month.hover();
  await expect(
    page.locator("[data-slot=tooltip-content]", { hasText: "Month" }),
  ).toBeVisible();
  await month.click();
  await expect(page).toHaveURL("/month");

  await page.keyboard.press("ControlOrMeta+b");
  await expect(lists).toBeVisible();
});

test("leaves the key for bold text to the editor", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Notes");
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type("Loud");
  await expect(content.locator("strong")).toHaveText("Loud");
  await expect(
    page.getByRole("button", { name: "Collapse sidebar" }),
  ).toBeVisible();
});

test("remembers which part is folded", async ({ page }) => {
  await page.goto("/board");
  const pages = page.getByRole("navigation", { name: "Pages" });
  const fold = pages.getByRole("button", { name: "Pages", exact: true });
  const hint = pages.getByText("Pages hold your notes");
  await expect(hint).toBeVisible();
  await insist(
    () => fold.click({ timeout: 1000 }),
    () => expect(hint).toBeHidden({ timeout: 2000 }),
  );
  await page.reload();
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(hint).toBeHidden();
  // Something new can still be added.
  await expect(pages.getByRole("button", { name: "New page" })).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true });

  test("slides in and leaves with a tap on a link", async ({ page }) => {
    await page.goto("/board");
    const sidebar = page.getByRole("dialog", { name: "Sidebar" });
    const menu = page.getByRole("button", { name: "Menu", exact: true });
    const open = () =>
      insist(
        () => menu.tap({ timeout: 1000 }),
        () => expect(sidebar).toBeVisible({ timeout: 2000 }),
      );
    await open();
    await sidebar.getByRole("link", { name: "Year" }).tap();
    await expect(page).toHaveURL("/year");
    await expect(sidebar).toBeHidden();

    await open();
    await page.keyboard.press("Escape");
    await expect(sidebar).toBeHidden();
    await expect(menu).toBeFocused();
  });
});
