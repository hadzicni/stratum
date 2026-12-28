import { createPage, expect, userTest as test, waitForSave } from "./fixtures";

test("underlines and highlights a text", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Formats");
  await page.keyboard.type("Some ==really good== text");
  await expect(content.locator("mark")).toHaveText("really good");
  await page.keyboard.press("ControlOrMeta+a");
  const toolbar = page.getByRole("toolbar", { name: "Format" });
  await toolbar.getByRole("button", { name: "Underline" }).click();
  await waitForSave(page);

  await page.reload();
  await expect(content.locator("u").first()).toHaveText(/^Some/);
  await expect(content.locator("mark")).toHaveText("really good");
});

test("turns what is typed into real signs, except in code", async ({
  page,
}) => {
  await page.goto("/board");
  const content = await createPage(page, "Signs");
  await page.keyboard.type("A -> B <-> C <- D -- E...");
  await expect(content).toHaveText("A → B ↔ C ← D – E…");
  await page.keyboard.press("Enter");
  await page.keyboard.type("->");
  await page.keyboard.press("Backspace");
  await expect(content.locator("p").nth(1)).toHaveText("->");
  await page.keyboard.press("Enter");
  await page.keyboard.type("---");
  await expect(content.getByRole("separator")).toBeVisible();
  await page.keyboard.type("``` ");
  await page.keyboard.type("a -> b...");
  await expect(content.locator("pre")).toContainText("a -> b...");
});

test("changes the width and the side of a column", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Prices");
  await page.keyboard.type("/table");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Name");
  const first = content.locator("th").first();
  const before = (await first.boundingBox())!;

  const edge = page.getByRole("button", {
    name: "Change the width of column 1",
  });
  await first.hover();
  const { x, y, width } = (await edge.boundingBox())!;
  await page.mouse.move(x + width / 2, y + 10);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 - 40, y + 14, { steps: 4 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.round((await first.boundingBox())!.width))
    .toBe(Math.round(before.width) - 40);

  await page.keyboard.press("ControlOrMeta+/");
  await page.getByRole("menuitem", { name: "Align column" }).click();
  await page.getByRole("menuitemradio", { name: "Right" }).click();
  await expect(first).toHaveCSS("text-align", "right");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  // A new row behind the last cell looks like the others.
  await content.locator("td").last().click();
  await page.keyboard.press("Tab");
  await expect(content.locator("tr")).toHaveCount(4);
  await expect(content.locator("tr").last().locator("td").first()).toHaveCSS(
    "text-align",
    "right",
  );
  await waitForSave(page);

  await page.reload();
  await expect(first).toHaveCSS("text-align", "right");
  await expect
    .poll(async () => Math.round((await first.boundingBox())!.width))
    .toBe(Math.round(before.width) - 40);
});

test("puts blocks next to each other", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Compare");
  await page.keyboard.type("Good");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/2 columns");
  await expect(page.getByRole("option", { name: "2 columns" })).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Left");
  const columns = content.locator("[data-text-column]");
  await expect(columns).toHaveCount(2);
  await columns.nth(1).click();
  await page.keyboard.type("Right");
  const [left, right] = [
    (await columns.nth(0).boundingBox())!,
    (await columns.nth(1).boundingBox())!,
  ];
  expect(right.y).toBe(left.y);
  expect(right.x).toBeGreaterThan(left.x + left.width);

  // Into the second one with the mouse.
  await content.getByText("Good").hover();
  const handle = (await page
    .getByRole("button", { name: "Move or change block" })
    .boundingBox())!;
  await page.mouse.move(handle.x + 8, handle.y + 8);
  await page.mouse.down();
  await page.mouse.move(right.x + 10, right.y + right.height - 1, {
    steps: 8,
  });
  await page.mouse.up();
  await expect(columns.nth(1)).toContainText("RightGood");
  await waitForSave(page);

  await page.reload();
  await expect(columns.nth(1)).toContainText("RightGood");
  await content.getByText("Left").click();
  await page.keyboard.press("ControlOrMeta+/");
  await page.getByRole("menuitem", { name: "Put below each other" }).click();
  await expect(columns).toHaveCount(0);
  await expect(content.locator(":scope > p").first()).toHaveText("Left");
});

test("lists the headings of the page", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Long text");
  await page.keyboard.type("/contents");
  await expect(page.getByRole("option", { name: "Contents" })).toBeVisible();
  await page.keyboard.press("Enter");
  const contents = content.getByRole("navigation", { name: "Contents" });
  await expect(contents).toContainText(
    "The headings of this page appear here.",
  );
  await page.keyboard.type("# First");
  for (let line = 0; line < 30; line++) {
    await page.keyboard.press("Enter");
  }
  await page.keyboard.type("## Second");
  await expect(contents.getByRole("button")).toHaveText(["First", "Second"]);
  await page.evaluate(() => scrollTo(0, 0));
  await contents.getByRole("button", { name: "Second" }).click();
  await expect(
    content.getByRole("heading", { name: "Second" }),
  ).toBeInViewport();
});

test("shows a link as a card", async ({ page }) => {
  // A test does not ask a site on the internet.
  await page.route("/api/link-preview", (route) =>
    route.fulfill({
      json: { title: "Fjords of Norway", description: "Where to go" },
    }),
  );
  await page.goto("/board");
  const content = await createPage(page, "Trip to Norway");
  await page.keyboard.type("https://www.example.com/fjords ");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("button", { name: "Show as card" }).click();
  const card = content.getByRole("link", { name: "Fjords of Norway" });
  await expect(card).toContainText("Where to go");
  await expect(card).toContainText("example.com/fjords");
  await expect(card).toHaveAttribute("href", "https://www.example.com/fjords");
  await waitForSave(page);

  await page.reload();
  await expect(card).toContainText("Where to go");
  await card.hover();
  await page.getByRole("button", { name: "Move or change block" }).click();
  await page.getByRole("menuitem", { name: "Show as link" }).click();
  await expect(content.locator("p a")).toHaveText("Fjords of Norway");
});

test("does not ask the network of the server for a card", async ({ page }) => {
  await page.goto("/board");
  const response = await page.request.post("/api/link-preview", {
    data: { href: page.url() },
  });
  expect(await response.json()).toEqual({ title: "", description: "" });
});

test("finds and replaces words", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Boats");
  await page.keyboard.type("The boat and the other Boat");
  await page.keyboard.press("Enter");
  await page.keyboard.type(">> More");
  await page.keyboard.press("Enter");
  await page.keyboard.type("A hidden boat");
  await content.getByRole("button", { name: "Fold", exact: true }).click();
  await expect(content.getByText("A hidden boat")).toBeHidden();
  await content.getByText("The boat").click({ position: { x: 1, y: 5 } });

  await page.keyboard.press("ControlOrMeta+f");
  const bar = page.getByRole("search", { name: "Find in this page" });
  await expect(bar.getByRole("textbox", { name: "Find" })).toBeFocused();
  await page.keyboard.type("boat");
  await expect(bar.getByRole("status")).toHaveText("1 of 3");
  await page.keyboard.press("Shift+Enter");
  await expect(bar.getByRole("status")).toHaveText("3 of 3");
  await expect(content.getByText("A hidden boat")).toBeVisible();

  await bar.getByRole("textbox", { name: "Replace with" }).fill("ship");
  await page.keyboard.press("Enter");
  await expect(content).toContainText("A hidden ship");
  await expect(content).toContainText("The boat");
  await bar.getByRole("button", { name: "All" }).click();
  await expect(bar.getByRole("status")).toHaveText("2 replaced");
  await expect(content).toContainText("The ship and the other ship");

  await page.keyboard.press("Escape");
  await expect(bar).toBeHidden();
  await expect(content).toBeFocused();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(content).toContainText("The boat and the other Boat");
});

test("locks a page, shows it wide and counts its words", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Rules");
  await page.keyboard.type("Nobody changes this");
  const about = page.getByRole("complementary", { name: "About this page" });
  await expect(about).toContainText("3 words, 1 min to read");

  const menu = page.getByRole("button", { name: "Page actions" });
  const narrow = (await content.boundingBox())!.width;
  await menu.click();
  await page.getByRole("menuitem", { name: "Full width" }).click();
  await expect
    .poll(async () => (await content.boundingBox())!.width)
    .toBeGreaterThan(narrow);

  // Right after typing, before it saves itself.
  await content.click();
  await page.keyboard.press("ControlOrMeta+ArrowDown");
  await page.keyboard.press("End");
  await page.keyboard.type(" again");
  await menu.click();
  await page.getByRole("menuitem", { name: "Lock", exact: true }).click();
  const unlock = page.getByRole("button", { name: "Unlock" });
  await expect(unlock).toBeVisible();
  await expect(content).toBeHidden();
  await expect(page.getByText("Nobody changes this again")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Title" })).toBeHidden();

  await page.reload();
  await expect(page.getByText("Nobody changes this again")).toBeVisible();
  await unlock.click();
  await expect(content).toBeVisible();
});
