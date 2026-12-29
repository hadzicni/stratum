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

test("saves what was just written before signing out", async ({ page }) => {
  await page.goto("/board");
  await createPage(page, "Trip to Norway");
  const address = page.url();
  await page.keyboard.type("Pack the warm jacket");
  const saved = waitForSave(page, "Pack the warm jacket");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await saved;
  await page.waitForURL("/login");

  await page.goto(address);
  await expect(page).toHaveURL("/login");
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

test("says next to a page what there is to know about it", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/board");
  await createPage(page, "Notes");
  const about = page.getByRole("complementary", { name: "About this page" });
  await expect(about.getByText("Created today at")).toBeVisible();
  const outline = about.getByRole("navigation", { name: "On this page" });
  await expect(outline).toBeHidden();
  for (const heading of ["Morning", "Noon", "Evening"]) {
    await page.keyboard.type(`# ${heading}`);
    await page.keyboard.press("Enter");
  }
  await expect(outline.getByRole("button")).toHaveText([
    "Morning",
    "Noon",
    "Evening",
  ]);

  await about.getByRole("button", { name: "Add page" }).click();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("");
  await page.goBack();
  await expect(
    about
      .getByRole("navigation", { name: "Pages inside" })
      .getByRole("link", { name: "Untitled" }),
  ).toBeVisible();
  // Without room next to the text, the pages are below it and the rest is in the menu.
  await page.setViewportSize({ width: 1000, height: 900 });
  await expect(outline).toBeHidden();
  await expect(about.getByRole("link", { name: "Untitled" })).toBeVisible();
});

test("says for a moment when a page was saved", async ({ page }) => {
  await page.goto("/board");
  await createPage(page, "Notes");
  await page.keyboard.type("Something new");
  const note = page.getByText(/^Saved at \d\d:\d\d$/);
  await expect(note).toBeVisible();
  await expect(note).toBeHidden({ timeout: 10_000 });
  await page.getByRole("textbox", { name: "Title" }).fill("Better notes");
  await expect(note).toBeVisible();
});

test("says when a page was created", async ({ page }) => {
  await page.goto("/board");
  await createPage(page, "Notes");
  const saved = waitForSave(page);
  await page.keyboard.type("Something new");
  await saved;
  await page.getByRole("button", { name: "Page actions" }).click();
  await expect(
    page.getByRole("menu").getByText(/^Created today at \d\d:\d\d$/),
  ).toBeVisible();
});

test("brings back a text that was deleted by mistake, with its task", async ({
  page,
}) => {
  await page.goto("/board");
  const content = await createPage(page, "Trip to Norway");
  await page.keyboard.type("/task");
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "New task" }).fill("Book the ferry");
  await page.keyboard.press("Enter");
  const task = content.getByRole("checkbox", { name: "Book the ferry" });
  await expect(task).toBeVisible();
  await page.keyboard.press("Escape");
  await content.getByRole("paragraph").last().click();
  const written = waitForSave(page);
  const text = "We take the night train to Bergen. ".repeat(12).trim();
  await page.keyboard.insertText(text);
  await written;
  await expect(page.getByText(/^Saved at/)).toBeVisible();

  const deleted = waitForSave(page);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("Oh no");
  await deleted;
  await expect(content).toHaveText("Oh no");
  await page.getByRole("button", { name: "Page actions" }).click();
  await page.getByRole("menuitem", { name: "Earlier versions" }).click();
  await expect(page.getByText(/^From today at/)).toBeVisible();
  const article = page.getByRole("article");
  await expect(article.getByText("Book the ferry")).toBeVisible();
  await expect(article.getByText(text)).toBeVisible();

  await page.getByRole("button", { name: "Restore" }).click();
  await expect(content).toContainText(text);
  await expect(task).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(content).toHaveText("Oh no");

  // The text goes on from there, without asking which version to keep.
  const saved = waitForSave(page);
  await content.click();
  await page.keyboard.press("End");
  await page.keyboard.type(", it is gone");
  await saved;
  await page.reload();
  await expect(content).toHaveText("Oh no, it is gone");
});

test("saves itself once the user is signed in again", async ({
  page,
  context,
}) => {
  await page.goto("/board");
  const content = await createPage(page, "Notes");
  await page.waitForLoadState("networkidle");
  const cookies = await context.cookies();
  // As after signing out in another tab.
  await context.clearCookies();
  await page.keyboard.type("Written signed out");
  await expect(
    page.getByText("Not saved, because you are signed out."),
  ).toBeVisible();
  const saved = waitForSave(page);
  await context.addCookies(cookies);
  await saved;
  await page.reload();
  await expect(content).toHaveText("Written signed out");
});

test("goes on saving a page that comes back from the trash", async ({
  page,
  context,
}) => {
  await page.goto("/board");
  const content = await createPage(page, "Notes");
  const first = waitForSave(page);
  await page.keyboard.type("Before");
  await first;
  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByRole("button", { name: "Page actions" }).click();
  await other.getByRole("menuitem", { name: "Move to trash" }).click();
  const restore = other.getByRole("button", { name: "Restore" });
  await expect(restore).toBeVisible();

  await page.keyboard.type(" and after");
  await expect(page.getByText("Once it is restored")).toBeVisible();
  const saved = waitForSave(page);
  await restore.click();
  await saved;
  await page.reload();
  await expect(content).toHaveText("Before and after");
});

test("says that a page is too long, and saves it once it is not", async ({
  page,
}) => {
  await page.goto("/board");
  await createPage(page, "Notes");
  let attempts = 0;
  page.on("request", (request) => {
    attempts += request.url().endsWith("/text") ? 1 : 0;
  });
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "x".repeat(500_001));
    document.activeElement!.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true }),
    );
  });
  await expect(page.getByText("This page is too long.")).toBeVisible();
  // Asking again would not change the answer.
  const before = attempts;
  await page.getByRole("textbox", { name: "Title" }).focus();
  await page.getByRole("textbox", { name: "Page content" }).focus();
  expect(attempts).toBe(before);

  const saved = waitForSave(page);
  await page.keyboard.press("ControlOrMeta+z");
  await saved;
  await expect(page.getByText("This page is too long.")).toBeHidden();
});

test("says when the search could not ask the server", async ({
  page,
  context,
}) => {
  await page.goto("/board");
  await createPage(page, "Recipes");
  await page.waitForLoadState("networkidle");
  await context.route("**/api/search*", (route) => route.abort());
  const menu = await openWith(page, "ControlOrMeta+k", "Search and commands");
  await menu.getByRole("combobox").fill("rec");
  // The names are known without it.
  await expect(menu.getByRole("option", { name: "Recipes" })).toBeVisible();
  await expect(menu.getByText("Only names were searched.")).toBeVisible();

  await context.unroute("**/api/search*");
  await menu.getByRole("combobox").fill("reci");
  await expect(menu.getByText("Only names were searched.")).toBeHidden();
});

test("starts an empty page from a template", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Weekly call");
  const starters = page.getByRole("group", { name: "start from a template" });
  await starters.getByRole("button", { name: "Meeting" }).click();
  await expect(
    content.getByRole("heading", { name: "Decisions" }),
  ).toBeVisible();
  await expect(starters).toBeHidden();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(
    "Weekly call",
  );
});
