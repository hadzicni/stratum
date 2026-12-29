import type { Locator, Page } from "@playwright/test";

import {
  addTask,
  createPage,
  expect,
  getColumn,
  userTest as test,
  waitForSave,
} from "./fixtures";

const getMenu = (page: Page) => page.getByRole("menu").last();

async function drag(page: Page, card: Locator, to: Locator) {
  const from = (await card.boundingBox())!;
  const target = (await to.boundingBox())!;
  await page.mouse.move(from.x + 5, from.y + 5);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + 80, {
    steps: 10,
  });
  await page.mouse.up();
}

test("folds a column, which still takes cards", async ({ page }) => {
  await page.goto("/board");
  await addTask(page, "Call Anna");
  await page
    .getByRole("button", { name: 'Actions for the column "Doing"' })
    .click();
  const folded = waitForSave(page);
  await getMenu(page).getByRole("menuitem", { name: "Fold" }).click();
  await folded;
  const strip = page.getByRole("button", { name: 'Open the column "Doing"' });
  await expect(strip).toBeFocused();

  const card = getColumn(page, "To do").getByText("Call Anna", { exact: true });
  const saved = waitForSave(page);
  await drag(page, card, strip);
  await expect(card).toBeHidden();
  await expect(strip).toContainText("1");
  await saved;

  await page.reload();
  const moved = getColumn(page, "Doing").getByText("Call Anna");
  await expect(strip).toContainText("1");
  await expect(moved).toBeHidden();
  await strip.click();
  await expect(moved).toBeVisible();
});

test("says when there is more in a column than its limit", async ({ page }) => {
  await page.goto("/board");
  await addTask(page, "Call Anna");
  await addTask(page, "Buy stamps");
  await page
    .getByRole("button", { name: 'Actions for the column "To do"' })
    .click();
  await getMenu(page).getByRole("menuitem", { name: "Limit" }).click();
  const choose = (name: string) =>
    page.getByRole("menuitemradio", { name, exact: true }).click();
  const getHeading = (name: string) =>
    page.getByRole("region", { name, exact: true });
  await choose("2");
  await expect(getHeading("To do 2 of at most 2")).toBeAttached();
  await choose("1");
  await expect(
    getHeading("To do 2 of at most 1, more than the limit"),
  ).toBeAttached();
  await choose("No limit");
  await expect(getHeading("To do 2")).toBeAttached();
});

test("sorts and groups the cards, on every board of the device", async ({
  page,
}) => {
  await page.goto("/board");
  await addTask(page, "Someday");
  await addTask(page, "Soon !low");
  await addTask(page, "Now !high");
  const cards = getColumn(page, "To do").getByRole("button", {
    name: /^(Someday|Soon|Now)$/,
  });
  await expect(cards).toHaveText(["Someday", "Soon", "Now"]);

  await page.getByRole("button", { name: "Sort", exact: true }).click();
  const sort = page.getByRole("group", { name: "Sort by" });
  const group = page.getByRole("group", { name: "Group by" });
  const sorted = waitForSave(page);
  await sort.getByRole("menuitemradio", { name: "Priority" }).click();
  await expect(cards).toHaveText(["Now", "Soon", "Someday"]);
  await sorted;
  const saved = waitForSave(page);
  await group.getByRole("menuitemradio", { name: "Priority" }).click();
  const high = page.getByRole("list", { name: "High priority" });
  await expect(high.getByText("Now", { exact: true })).toBeVisible();
  await saved;

  await page.reload();
  await expect(high.getByText("Now", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Sort: by priority/ }).click();
  await sort.getByRole("menuitemradio", { name: "Your own order" }).click();
  await group.getByRole("menuitemradio", { name: "Nothing" }).click();
  await expect(cards).toHaveText(["Someday", "Soon", "Now"]);
});

test("opens the menu of a card, page and list at the pointer", async ({
  page,
}) => {
  await page.goto("/board");
  await addTask(page, "Call Anna");
  const card = getColumn(page, "To do").getByText("Call Anna", { exact: true });
  await card.click({ button: "right" });
  const box = (await getMenu(page).boundingBox())!;
  const at = (await card.boundingBox())!;
  expect(Math.abs(box.x - (at.x + at.width / 2))).toBeLessThan(10);
  await getMenu(page)
    .getByRole("menuitem", { name: "Move to “Doing”" })
    .click();
  await expect(getColumn(page, "Doing").getByText("Call Anna")).toBeVisible();

  await page.getByRole("button", { name: "New list" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Work");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/lists\//);
  await page.goto("/board");
  const list = page.getByRole("link", { name: "Work", exact: true });
  await list.click({ button: "right" });
  await getMenu(page).getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Office");
  await page.keyboard.press("Enter");
  const renamed = page.getByRole("link", { name: "Office", exact: true });
  await renamed.click({ button: "right" });
  await getMenu(page).getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete list" }).click();
  await expect(renamed).toBeHidden();
  await expect(page).toHaveURL("/board");

  const saved = waitForSave(page, "Recipes");
  await createPage(page, "Recipes");
  await saved;
  await page.goto("/board");
  const link = page.getByRole("link", { name: "Recipes", exact: true });
  await link.click({ button: "right" });
  await getMenu(page)
    .getByRole("menuitem", { name: "Add to favorites" })
    .click();
  await expect(link).toHaveCount(2);
});
