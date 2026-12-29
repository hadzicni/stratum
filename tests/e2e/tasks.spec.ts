import {
  addTask,
  expect,
  getColumn,
  insist,
  openWith,
  userTest as test,
  waitForSave,
} from "./fixtures";

test("drags a card to another column, where it stays", async ({ page }) => {
  await page.goto("/board");
  await addTask(page, "Call Anna");
  const card = getColumn(page, "To do").getByText("Call Anna", { exact: true });
  await expect(card).toBeVisible();

  const from = (await card.boundingBox())!;
  const to = (await getColumn(page, "Doing").boundingBox())!;
  await page.mouse.move(from.x + 5, from.y + 5);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 10 });
  await page.mouse.up();

  const moved = getColumn(page, "Doing").getByText("Call Anna");
  await expect(moved).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(moved).toBeVisible();
});

test("moves a card by keyboard", async ({ page }) => {
  await page.goto("/board");
  await addTask(page, "Call Anna");
  await getColumn(page, "To do")
    .getByRole("button", { name: "Call Anna", exact: true })
    .focus();
  await page.keyboard.press("3");
  await expect(getColumn(page, "Done").getByText("Call Anna")).toBeVisible();
});

test("brings a deleted task back", async ({ page }) => {
  await page.goto("/board");
  await addTask(page, "Call Anna");
  const card = getColumn(page, "To do").getByText("Call Anna", { exact: true });
  await page.getByRole("button", { name: 'Actions for "Call Anna"' }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(card).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card).toBeVisible();
});

test("keeps a deleted task in the trash until it is restored or gone", async ({
  page,
}) => {
  await page.goto("/board");
  for (const title of ["Call Anna", "Buy milk"]) {
    await addTask(page, title);
    await page.getByRole("button", { name: `Actions for "${title}"` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await expect(page.getByText(`Deleted "${title}"`)).toBeVisible();
  }

  await page.goto("/trash");
  const trash = page.getByRole("region", { name: "Tasks" });
  await page.getByRole("button", { name: 'Restore "Call Anna"' }).click();
  await expect(trash.getByText("Call Anna", { exact: true })).toBeHidden();
  await expect(trash.getByText("Buy milk", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Empty trash" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Empty trash" })
    .click();
  await expect(page.getByText("The trash is empty")).toBeVisible();

  const expires = page.getByRole("switch", { name: "Delete after 30 days" });
  await expect(expires).not.toBeChecked();
  const saved = waitForSave(page);
  await expires.click();
  await expect(expires).toBeChecked();
  await expect(page.getByText(/for 30 days is deleted for good/)).toBeVisible();
  await saved;
  await page.reload();
  await expect(expires).toBeChecked();

  await page.goto("/board");
  const todo = getColumn(page, "To do");
  await expect(todo.getByText("Call Anna", { exact: true })).toBeVisible();
  await expect(todo.getByText("Buy milk", { exact: true })).toBeHidden();
});

test("says when a task was created", async ({ page }) => {
  await page.goto("/board");
  await addTask(page, "Buy milk");
  await getColumn(page, "To do").getByText("Buy milk").click();
  await expect(
    page
      .getByRole("dialog", { name: "Task" })
      .getByText(/^Created today at \d\d:\d\d$/),
  ).toBeVisible();
});

test("never undoes what was done before the last change", async ({ page }) => {
  await page.goto("/board");
  await addTask(page, "Call Anna");
  await addTask(page, "Buy milk");
  const todo = getColumn(page, "To do");
  await expect(page.getByText('Added "Buy milk"')).toBeVisible();

  // The server takes its time to delete the other task.
  let answer = () => {};
  const answered = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/board", async (route) => {
    if (route.request().method() === "POST") {
      await answered;
    }
    await route.fallback();
  });
  await page.getByRole("button", { name: 'Actions for "Call Anna"' }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(todo.getByText("Call Anna", { exact: true })).toBeHidden();
  await expect(page.getByRole("button", { name: "Undo" })).toBeHidden();

  answer();
  await expect(page.getByText('Deleted "Call Anna"')).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(todo.getByText("Call Anna", { exact: true })).toBeVisible();
  await expect(todo.getByText("Buy milk", { exact: true })).toBeVisible();
});

test("keeps a new task that was typed when the click goes next to it", async ({
  page,
}) => {
  await page.goto("/board");
  await openWith(page, "n", "New task");
  const title = page.getByRole("textbox", { name: "Task" });
  await title.fill("Call Anna");
  await page.mouse.click(5, 5);
  await expect(title).toHaveValue("Call Anna");
  await expect(title).toBeFocused();
});

test("repeats a task on the last day of every other month", async ({
  page,
}) => {
  await page.goto("/board");
  const dialog = await openWith(page, "n", "New task");
  await dialog.getByRole("textbox", { name: "Task" }).fill("Send the invoice");
  const repeat = dialog.getByRole("combobox", { name: "Repeat" });
  await repeat.click();
  await page.getByRole("option", { name: "Custom…" }).click();
  const every = dialog.getByRole("spinbutton", { name: "Repeat every" });
  await expect(every).toBeFocused();
  await every.fill("2");
  await dialog.getByRole("combobox", { name: "Unit" }).click();
  await page.getByRole("option", { name: "months" }).click();
  await dialog.getByRole("combobox", { name: "Day of the month" }).click();
  await page.getByRole("option", { name: "on the last day" }).click();
  await expect(repeat).toContainText("Every 2 months on the last day");
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(dialog).toBeHidden();

  const todo = getColumn(page, "To do");
  await todo.getByRole("checkbox").click();
  await expect(
    getColumn(page, "Done").getByText("Send the invoice"),
  ).toBeVisible();
  // The next one is there already.
  await expect(todo.getByText("Send the invoice")).toBeVisible();
  await expect(todo.getByTitle("Every 2 months on the last day")).toBeVisible();
});

test("gives a new task a date only in the week", async ({ page }) => {
  await page.goto("/board");
  await addTask(page, "Read a book");
  const card = getColumn(page, "To do").getByRole("listitem");
  await expect(card).toContainText("Read a book");
  await expect(card).not.toContainText("Today");

  await page.goto("/week");
  // While it loads, there can be a hidden copy.
  await expect(
    page.getByText("Nothing planned.").filter({ visible: true }),
  ).toBeVisible();
  await addTask(page, "Buy milk");
  await expect(page.getByText('Added "Buy milk" for today')).toBeVisible();
});

test("adds a task on a day of the month", async ({ page }) => {
  await page.goto("/month");
  // None of its days has passed.
  await page.getByRole("link", { name: "Next month" }).click();
  const day = page
    .getByRole("listitem")
    .filter({
      has: page.getByRole("button", { name: /^Add a task on .+, 15 / }),
    })
    .filter({ visible: true });
  await expect(day).toHaveCount(1);
  await day.hover();
  await day.getByRole("button", { name: /^Add a task on / }).click();
  const dialog = page.getByRole("dialog", { name: "New task" });
  await dialog.getByRole("textbox", { name: "Task" }).fill("Call Anna");
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(dialog).toBeHidden();
  await expect(day.getByText("Call Anna", { exact: true })).toBeVisible();

  // The day is not kept for the next one.
  await openWith(page, "n", "New task");
  await expect(
    dialog.getByRole("button", { name: "Date: None" }),
  ).toBeVisible();
});

test("goes through the year by keyboard and opens a day", async ({ page }) => {
  await page.goto("/week");
  await addTask(page, "Buy milk");
  const today = page.getByRole("link", { name: /^Today, .+, 1 open$/ });
  await insist(
    async () => {
      await page.keyboard.press("g");
      await page.keyboard.press("y");
    },
    () => expect(today).toBeVisible({ timeout: 2000 }),
  );

  await page.getByRole("link", { name: "Next year" }).click();
  const year = new Date().getFullYear() + 1;
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${year}`);
  // Only one day can be reached with Tab.
  const first = page.getByRole("link", { name: /, 1 January$/ });
  await first.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("link", { name: /, 2 February$/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.waitForURL(`/week?day=${year}-02-02`);
  await expect(
    page.getByRole("button", { name: /, 2 February$/, expanded: true }),
  ).toBeVisible();
});

test("gives tasks a priority and shows only those", async ({ page }) => {
  await page.goto("/board");
  await addTask(page, "Read a book");
  const dialog = await openWith(page, "n", "New task");
  const title = dialog.getByRole("textbox", { name: "Task" });
  await title.pressSequentially("Pay the rent !h");
  await title.press("Tab");
  await expect(title).toHaveValue("Pay the rent !high ");
  await expect(
    dialog.getByRole("combobox", { name: "Priority" }),
  ).toContainText("High");
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(dialog).toBeHidden();

  const todo = getColumn(page, "To do");
  const rent = todo.getByRole("listitem").filter({ hasText: "Pay the rent" });
  const book = todo.getByRole("listitem").filter({ hasText: "Read a book" });
  await expect(rent).toContainText("High priority");
  await book.getByRole("button", { name: /^Actions/ }).click();
  await page.getByRole("menuitem", { name: "Priority" }).click();
  await page.getByRole("menuitem", { name: "Low priority" }).click();
  await expect(book).toContainText("Low priority");
  // It stays where it was.
  await expect(todo.getByRole("listitem").first()).toContainText("Read a book");

  await page.keyboard.press("f");
  await page.getByRole("menuitemcheckbox", { name: "High priority" }).click();
  await page.keyboard.press("Escape");
  await expect(book).toBeHidden();
  await expect(rent).toBeVisible();
  await page.reload();
  await expect(rent).toBeVisible();
  await expect(book).toBeHidden();

  // Selected with the keyboard, and changed together.
  await page.goto("/board");
  await rent.getByRole("button", { name: "Pay the rent", exact: true }).focus();
  await page.keyboard.press("x");
  await page.keyboard.press("Shift+ArrowUp");
  const selection = page.getByRole("toolbar", { name: "Selected tasks" });
  await selection.getByRole("button", { name: "Priority" }).click();
  await page.getByRole("menuitem", { name: "Medium priority" }).click();
  await expect(page.getByText("Gave 2 tasks a medium priority")).toBeVisible();
  await expect(todo.getByText("Medium priority")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(rent).toContainText("High priority");
  await expect(book).toContainText("Low priority");
});

test("gives a new task a date with two clicks, or by its time", async ({
  page,
}) => {
  await page.goto("/board");
  const dialog = await openWith(page, "n", "New task");
  await dialog.getByRole("textbox", { name: "Task" }).fill("Call Anna");
  await dialog.getByRole("button", { name: "Date: None" }).click();
  await page.getByRole("button", { name: /^Tomorrow, / }).click();
  const tomorrow = dialog.getByRole("button", { name: "Date: Tomorrow" });
  await expect(tomorrow).toBeFocused();
  await tomorrow.click();
  await page.getByRole("button", { name: "No date" }).click();

  // A time is always one of a day.
  await dialog.getByRole("button", { name: "Time: None" }).click();
  const picker = page.getByRole("dialog", { name: "Time", exact: true });
  await picker.getByText("14", { exact: true }).click();
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Date: Today" }).click();
  await page.getByRole("button", { name: "No date" }).click();
  await expect(
    dialog.getByRole("button", { name: "Time: None" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(getColumn(page, "To do").getByText("Call Anna")).toBeVisible();
});

test("sorts the tasks of a day by their time", async ({ page }) => {
  await page.goto("/week");
  await addTask(page, "Any time");
  const dialog = await openWith(page, "n", "New task");
  await dialog.getByRole("textbox", { name: "Task" }).fill("Dentist");
  await dialog.getByRole("button", { name: "Time: None" }).click();
  const picker = page.getByRole("dialog", { name: "Time", exact: true });
  await picker.getByText("14", { exact: true }).click();
  await picker.getByText("30", { exact: true }).click();
  await expect(picker).toBeHidden();
  await dialog.getByRole("button", { name: "Time: 14:30" }).click();
  // By keyboard, from the hour that is chosen.
  await expect(picker.getByRole("radio", { name: "14" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(picker).toBeHidden();
  await expect(
    dialog.getByRole("button", { name: "Time: 15:30" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(dialog).toBeHidden();

  const tasks = page
    .locator("[data-date] [data-task-row]")
    .filter({ visible: true });
  await expect(tasks).toHaveText([/^Dentist15:30/, /^Any time/]);
});

test("moves a task to another day of the week", async ({ page }) => {
  // A week from now, so that no day of it has passed.
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() + 8 + ((7 - monday.getUTCDay()) % 7));
  const toDate = (days: number) =>
    new Date(monday.getTime() + days * 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/week?day=${toDate(0)}`);
  await addTask(page, "Call Anna");
  // While the view loads, a hidden copy of it may be in the page too.
  const getDay = (date: string) =>
    page.locator(`[data-date="${date}"]`).filter({ visible: true });
  const from = getDay(toDate(0));
  const to = getDay(toDate(1));
  const box = (await from
    .getByText("Call Anna", { exact: true })
    .boundingBox())!;
  const target = (await to.boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + 40, {
    steps: 10,
  });
  await page.mouse.up();

  await expect(from.getByText("Call Anna", { exact: true })).toBeHidden();
  await to.getByRole("button", { name: /1 open task/ }).click();
  await expect(to.getByText("Call Anna", { exact: true })).toBeVisible();
});

test("shows the completed tasks of one list", async ({ page }) => {
  await page.goto("/board");
  await page.getByRole("button", { name: "New list" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Work");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/lists\//);
  for (const text of ["Send the invoice #Work", "Buy milk"]) {
    await page.goto("/board");
    await addTask(page, text);
    const title = text.replace(" #Work", "");
    await page
      .getByRole("checkbox", { name: new RegExp(title) })
      .first()
      .click();
    await expect(getColumn(page, "Done").getByText(title)).toBeVisible();
  }

  await page.goto("/completed");
  const main = page.getByRole("main");
  await expect(main.getByText("Buy milk", { exact: true })).toBeVisible();
  const work = page.getByRole("menuitemcheckbox", { name: "Work" });
  await insist(
    () => page.keyboard.press("f"),
    () => expect(work).toBeVisible({ timeout: 2000 }),
  );
  await work.click();
  await expect(main.getByText("Buy milk", { exact: true })).toBeHidden();
  await expect(
    main.getByText("Send the invoice", { exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\?list=/);
});

test("lets a task wait for another one", async ({ page }) => {
  await page.goto("/board");
  for (const title of ["Order boxes", "Pack", "Sign"]) {
    await addTask(page, title);
  }
  const todo = getColumn(page, "To do");
  const pack = todo.getByRole("listitem").filter({ hasText: "Pack" });
  await expect(pack).toBeVisible();
  await todo.getByRole("button", { name: "Pack", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Task" });
  await dialog.getByRole("button", { name: /^Waits for: / }).click();

  // By keyboard, and more than one without leaving the search.
  const search = page.getByRole("combobox", { name: "Search tasks" });
  const options = page.getByRole("listbox", { name: "Results" });
  const waitsFor = dialog.getByRole("region", { name: "Waits for" });
  await expect(options.getByRole("option")).toHaveCount(2);
  await search.fill("sign");
  await search.press("Enter");
  await expect(waitsFor.getByText("Sign")).toBeVisible();
  await search.fill("boxes");
  await search.press("Enter");
  await expect(waitsFor.getByText("Order boxes")).toBeVisible();
  await search.press("Escape");
  await waitsFor
    .getByRole("button", { name: 'Do not wait for "Sign"' })
    .click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(pack.getByTitle('Waits for "Order boxes"')).toBeVisible();

  // The other one says so too, and cannot wait for it in turn.
  await todo.getByRole("button", { name: "Order boxes", exact: true }).click();
  await expect(
    dialog.getByRole("region", { name: "Needed for" }).getByText("Pack"),
  ).toBeVisible();
  await dialog.getByRole("button", { name: /^Waits for: / }).click();
  await expect(options.getByRole("option")).toHaveCount(1);
  await expect(options.getByRole("option", { name: "Sign" })).toBeVisible();
  await search.press("Escape");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  // It can be done anyway.
  await pack.getByRole("checkbox", { name: "Pack" }).click();
  await expect(
    page.getByText('Completed "Pack", which still waits for "Order boxes"'),
  ).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(pack).toBeVisible();

  await todo.getByRole("checkbox", { name: "Order boxes" }).click();
  await expect(getColumn(page, "Done").getByText("Order boxes")).toBeVisible();
  await expect(pack.getByTitle(/^Waits for/)).toBeHidden();
});

test("keeps what another tab changed in a task", async ({ page, context }) => {
  await page.goto("/board");
  await addTask(page, "Call Anna");
  const other = await context.newPage();
  await other.goto("/board");
  const open = async (tab: typeof page) => {
    const dialog = tab.getByRole("dialog", { name: "Task" });
    await insist(
      () => getColumn(tab, "To do").getByText("Call Anna").click(),
      () => expect(dialog).toBeVisible({ timeout: 2000 }),
    );
    return dialog;
  };
  const mine = await open(page);
  const theirs = await open(other);
  await theirs.getByRole("textbox", { name: "Notes" }).fill("About the keys");
  await theirs.getByRole("button", { name: "Save" }).click();
  await expect(theirs).toBeHidden();

  // The same field has to be looked at first.
  await mine.getByRole("textbox", { name: "Notes" }).fill("About the party");
  await mine.getByRole("button", { name: "Save" }).click();
  await expect(mine.getByText(/Changed somewhere else.*: notes/)).toBeVisible();
  await mine.getByRole("button", { name: "Cancel" }).click();
  await expect(mine).toBeHidden();
  await expect(getColumn(page, "To do")).toContainText("About the keys");
});

test("never loses a step when there is no room for more", async ({ page }) => {
  await page.goto("/board");
  await addTask(page, "Pack");
  await getColumn(page, "To do").getByText("Pack").click();
  const dialog = page.getByRole("dialog", { name: "Task" });
  await dialog.getByRole("button", { name: "Add a step" }).click();
  const step = dialog.getByRole("textbox", { name: "Step" });
  await page.context().grantPermissions(["clipboard-write", "clipboard-read"]);
  await page.evaluate(() =>
    navigator.clipboard.writeText(
      Array.from({ length: 52 }, (_, i) => `Thing ${i + 1}`).join("\n"),
    ),
  );
  await step.press("ControlOrMeta+v");
  await expect(step).toHaveCount(50);
  await expect(dialog.getByText("2 lines of what you pasted")).toBeVisible();

  await step.nth(2).press("Enter");
  await expect(step).toHaveCount(50);
  await expect(step.last()).toHaveValue("Thing 50");
});

test("formats the notes of a task", async ({ page }) => {
  await page.goto("/board");
  const dialog = await openWith(page, "n", "New task");
  await dialog.getByRole("textbox", { name: "Task" }).fill("Paint the hall");
  const notes = dialog.locator("[contenteditable][aria-label=Notes]");
  await notes.click();
  await page.keyboard.type("Buy **white** paint");
  await page.keyboard.press("Enter");
  await page.keyboard.type("- Rollers");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Brush");
  for (let index = 0; index < 5; index += 1) {
    await page.keyboard.press("Shift+ArrowLeft");
  }
  await dialog.getByRole("button", { name: "Link" }).click();
  const link = dialog.getByRole("textbox", { name: "Link address" });
  await expect(link).toBeFocused();
  // Only the field for the link closes.
  await page.keyboard.press("Escape");
  await expect(link).toBeHidden();
  await expect(notes).toBeFocused();
  await page.keyboard.press("ControlOrMeta+k");
  await link.fill("example.com");
  await page.keyboard.press("Enter");
  await notes.press("ControlOrMeta+Enter");
  await expect(dialog).toBeHidden();

  const card = getColumn(page, "To do").getByRole("listitem");
  await expect(card.getByRole("strong")).toHaveText("white");
  await page
    .getByRole("button", { name: "Paint the hall", exact: true })
    .click();
  const saved = page.locator("[contenteditable][aria-label=Notes]");
  await expect(saved.getByRole("listitem")).toHaveText(["Rollers", "Brush"]);
  await expect(saved.getByRole("link", { name: "Brush" })).toHaveAttribute(
    "href",
    "https://example.com",
  );
});

test("says when a dialog did not load, and opens it the next time", async ({
  page,
  context,
}) => {
  // It never comes ahead of the click then.
  await page.addInitScript(() => {
    window.requestIdleCallback = () => 0;
  });
  await page.goto("/board");
  const button = page.getByRole("button", { name: "New task", exact: true });
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await insist(
    () => button.click(),
    () => expect(page.getByText("This did not load.")).toBeVisible(),
  );
  await context.setOffline(false);
  await button.click();
  await expect(page.getByRole("dialog", { name: "New task" })).toBeVisible();
});
