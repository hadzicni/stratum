import {
  createPage,
  expect,
  getColumn,
  openWith,
  userTest as test,
  waitForSave,
} from "./fixtures";

test("saves what is written, and shows its task on the board", async ({
  page,
}) => {
  await page.goto("/board");
  const content = await createPage(page, "Trip to Norway");
  await page.keyboard.type("## Before");
  await page.keyboard.press("Enter");
  await page.keyboard.type("- Pack");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/task");
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "New task" }).fill("Book the ferry");
  await page.keyboard.press("Enter");
  await expect(
    content.getByRole("checkbox", { name: "Book the ferry" }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(
    "Trip to Norway",
  );
  await expect(content.getByRole("heading", { name: "Before" })).toBeVisible();
  await expect(content.getByRole("listitem")).toHaveText("Pack");

  await page.getByRole("link", { name: "Board", exact: true }).click();
  await expect(
    getColumn(page, "To do").getByText("Book the ferry"),
  ).toBeVisible();
});

test("copies the link to a page", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/board");
  await createPage(page, "Notes");
  await page.getByRole("button", { name: "Page actions" }).click();
  await page.getByRole("menuitem", { name: "Copy link" }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(page.url());
});

test("asks which version to keep after writing on two devices", async ({
  page,
  browser,
}) => {
  await page.goto("/board");
  const content = await createPage(page, "Notes");
  await page.waitForLoadState("networkidle");
  const device = await browser.newContext({
    storageState: await page.context().storageState(),
  });
  const other = await device.newPage();
  await other.goto(page.url());
  const otherContent = other.getByRole("textbox", { name: "Page content" });
  await otherContent.click();

  const saved = waitForSave(page);
  await page.keyboard.type("Written here");
  await saved;
  await other.keyboard.type("Written there");
  const question = other.getByText("This page was changed somewhere else");
  await expect(question).toBeVisible();
  // Nothing is overwritten before the user has decided.
  await page.reload();
  await expect(content).toHaveText("Written here");

  const kept = waitForSave(other);
  await other.getByRole("button", { name: "Keep mine" }).click();
  await kept;
  await expect(question).toBeHidden();
  await page.reload();
  await expect(content).toHaveText("Written there");
  await device.close();
});

test("saves what was written without a connection", async ({
  page,
  context,
}) => {
  await page.goto("/board");
  const content = await createPage(page, "Notes");
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.keyboard.type("Written in a tunnel");
  await expect(page.getByText("Not saved yet. Trying again…")).toBeVisible();
  const saved = waitForSave(page);
  await context.setOffline(false);
  await saved;
  await page.reload();
  await expect(content).toHaveText("Written in a tunnel");
});

test("finds a page by its text", async ({ page }) => {
  await page.goto("/board");
  await createPage(page, "Recipes");
  const saved = waitForSave(page);
  await page.keyboard.type("Saffron risotto");
  await saved;
  await page.waitForLoadState("networkidle");
  await page.goto("/board");
  await openWith(page, "ControlOrMeta+k", "Search and commands");
  await page.getByRole("combobox").fill("saffron");
  await page.getByRole("option", { name: /Recipes/ }).click();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(
    "Recipes",
  );
});

test("says when a page was last edited", async ({ page }) => {
  await page.goto("/board");
  await createPage(page, "Notes");
  const saved = waitForSave(page);
  await page.keyboard.type("Something new");
  await saved;
  await page.getByRole("button", { name: "Page actions" }).click();
  await expect(
    page.getByRole("menu").getByText(/^Edited today at \d\d:\d\d$/),
  ).toBeVisible();
});
