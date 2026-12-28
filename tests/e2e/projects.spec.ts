import { readFile } from "node:fs/promises";

import { strToU8, zipSync } from "fflate";

import {
  addTask,
  createPage,
  expect,
  getColumn,
  insist,
  openWith,
  userTest as test,
  waitForSave,
} from "./fixtures";
import type { Page } from "@playwright/test";

// Wide enough for the notes next to the board.
test.use({ viewport: { width: 1440, height: 900 } });

async function createProject(page: Page, name: string) {
  await page.goto("/projects");
  const dialog = page.getByRole("dialog", { name: "New project" });
  await insist(
    () => page.getByRole("button", { name: "New project" }).click(),
    () => expect(dialog).toBeVisible({ timeout: 2000 }),
  );
  await dialog.getByRole("textbox", { name: "Name" }).fill(name);
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

test("creates and edits a project with an icon and dates", async ({ page }) => {
  await page.goto("/projects");
  const created = page.getByRole("dialog", { name: "New project" });
  await insist(
    () => page.getByRole("button", { name: "New project" }).click(),
    () => expect(created).toBeVisible({ timeout: 2000 }),
  );
  const name = created.getByRole("textbox", { name: "Name" });
  await expect(name).toBeFocused();
  await name.fill("Move house");
  await created.getByRole("button", { name: "Icon: None" }).click();
  await page.getByRole("textbox", { name: "Search icons" }).fill("home");
  await page.keyboard.press("Enter");
  await expect(
    created.getByRole("button", { name: "Icon: Home" }),
  ).toBeFocused();
  await created.getByRole("button", { name: "Start: None" }).click();
  await page.keyboard.press("Enter");
  await expect(
    created.getByRole("button", { name: "Start: Today" }),
  ).toBeVisible();
  await name.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Move house", level: 1 }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: 'Actions for the project "Move house"' })
    .click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const edited = page.getByRole("dialog", { name: "Edit project" });
  await expect(
    edited.getByRole("button", { name: "Icon: Home" }),
  ).toBeVisible();
  await edited.getByRole("button", { name: "Start: Today" }).click();
  await page.getByRole("button", { name: "No date" }).click();
  await edited.getByRole("button", { name: "Save" }).click();
  await expect(edited).toBeHidden();
  await page.reload();
  await page
    .getByRole("button", { name: 'Actions for the project "Move house"' })
    .click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await expect(
    edited.getByRole("button", { name: "Start: None" }),
  ).toBeVisible();
});

test("brings the board, the notes and the progress of a project together", async ({
  page,
}) => {
  await createProject(page, "Move house");
  await expect(page.getByText("No tasks yet")).toBeVisible();
  await addTask(page, "Order boxes");
  const todo = getColumn(page, "To do");
  await expect(todo.getByText("Order boxes")).toBeVisible();

  // A task in the notes is one of the project.
  const notes = page.getByRole("textbox", { name: "Page content" });
  await notes.focus();
  await page.keyboard.type("/task");
  await page.keyboard.press("Enter");
  await notes.getByRole("textbox", { name: "New task" }).fill("Ask Anna");
  const saved = waitForSave(page);
  await page.keyboard.press("Enter");
  await saved;
  await expect(todo.getByText("Ask Anna")).toBeVisible();
  await expect(page.getByText("0 of 2 done")).toBeVisible();

  await todo.getByRole("checkbox", { name: "Order boxes" }).click();
  await expect(page.getByText("1 of 2 done")).toBeVisible();

  await page.goto("/board");
  await addTask(page, "Buy milk");
  await page.keyboard.press("f");
  await page.getByRole("menuitemcheckbox", { name: "Move house" }).click();
  await page.keyboard.press("Escape");
  await expect(todo.getByText("Ask Anna")).toBeVisible();
  await expect(todo.getByText("Buy milk")).toBeHidden();
});

test("gives a task to a project, and keeps it when the project is deleted", async ({
  page,
}) => {
  await createProject(page, "Move house");
  await page.goto("/board");
  await addTask(page, "Order boxes");
  const card = getColumn(page, "To do");
  await card.getByText("Order boxes").click();
  const task = page.getByRole("dialog", { name: "Task" });
  await task.getByRole("combobox", { name: "Project" }).click();
  await page.getByRole("option", { name: "Move house" }).click();
  await task.getByRole("button", { name: "Save" }).click();
  await card.getByRole("link", { name: "Move house" }).click();

  const heading = page.getByRole("heading", { name: "Move house", level: 1 });
  await expect(heading).toBeVisible();
  await expect(card.getByText("Order boxes")).toBeVisible();

  const actions = page.getByRole("button", {
    name: 'Actions for the project "Move house"',
  });
  await actions.click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /Move house/ })).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await main.getByRole("link", { name: /Move house/ }).click();
  await expect(card.getByText("Order boxes")).toBeVisible();

  await actions.click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await page.goto("/board");
  await expect(card.getByText("Order boxes")).toBeVisible();
  await expect(card.getByRole("link", { name: "Move house" })).toBeHidden();
});

test("is found by name, and its page leads to it", async ({ page }) => {
  await createProject(page, "Move house");
  await createPage(page, "Trip");
  await page.keyboard.type("[[Move");
  await page.getByRole("option", { name: /Move house/ }).click();
  await page.waitForLoadState("networkidle");
  await page
    .getByRole("textbox", { name: "Page content" })
    .getByRole("link", { name: "Move house" })
    .click();
  await expect(page).toHaveURL(/\/projects\//);

  await page.goto("/week");
  const menu = await openWith(page, "/", "Search and commands");
  await menu.getByRole("combobox").fill("move");
  await menu.getByRole("option", { name: /Move house/ }).click();
  await expect(page).toHaveURL(/\/projects\//);
});

test("switches to the notes where only one of them fits", async ({ page }) => {
  await createProject(page, "Move house");
  await page.setViewportSize({ width: 320, height: 640 });
  const notes = page.getByRole("textbox", { name: "Page content" });
  await expect(notes).toBeHidden();
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await expect(notes).toBeVisible();
  await expect(getColumn(page, "To do")).toBeHidden();
  await page.goBack();
  await expect(page.getByRole("button", { name: "New project" })).toBeVisible();
});

test("comes back with its notes and tasks from an export", async ({ page }) => {
  await createProject(page, "Move house");
  await addTask(page, "Order boxes");
  const todo = getColumn(page, "To do");
  await expect(todo.getByText("Order boxes")).toBeVisible();
  const notes = page.getByRole("textbox", { name: "Page content" });
  await notes.focus();
  await page.keyboard.type("/task");
  await page.keyboard.press("Enter");
  await notes.getByRole("textbox", { name: "New task" }).fill("Ask Anna");
  const saved = waitForSave(page);
  await page.keyboard.press("Enter");
  await saved;
  await expect(todo.getByText("Ask Anna")).toBeVisible();

  await page.goto("/profile");
  const [archive] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download everything" }).click(),
  ]);
  const path = await archive.path();
  await page.goto("/projects");
  const main = page.getByRole("main");
  await main.getByRole("link", { name: /Move house/ }).click();
  await page
    .getByRole("button", { name: 'Actions for the project "Move house"' })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(main.getByRole("link", { name: /Move house/ })).toBeHidden();

  await page.goto("/profile");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Import" }).click(),
  ]);
  await chooser.setFiles({
    name: "stratum.zip",
    mimeType: "application/zip",
    buffer: await readFile(path),
  });
  await expect(page.getByText("Imported 1 project and 2 tasks")).toBeVisible();

  await page.goto("/projects");
  await main.getByRole("link", { name: /Move house/ }).click();
  await expect(todo.getByText("Order boxes")).toBeVisible();
  // The same task in both places, and not only a to-do in the notes.
  await expect(notes.getByText("Ask Anna")).toBeVisible();
  await todo.getByRole("checkbox", { name: "Ask Anna" }).click();
  await expect(notes.getByRole("checkbox", { name: "Ask Anna" })).toBeChecked();
  await expect(page.getByText("1 of 2 done")).toBeVisible();
});

test("is gone again when its import is undone", async ({ page }) => {
  await page.goto("/profile");
  const task = {
    id: "a0000000-0000-4000-8000-000000000001",
    title: "Order boxes",
    status: "Ordered",
    dueDate: null,
    dueTime: null,
    priority: null,
    repeat: null,
    repeatStart: null,
    list: null,
    project: "pages/Projects/Move house.md",
    notes: null,
    files: [],
    steps: [],
    waitsFor: [],
    page: null,
    block: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    completedAt: null,
  };
  const project = {
    name: "Move house",
    icon: null,
    startDate: null,
    endDate: "2027-02-28",
    completedAt: null,
    notes: "pages/Projects/Move house.md",
  };
  const archive = zipSync({
    "pages/Projects/Move house.md": strToU8("# Move house"),
    "projects.json": strToU8(JSON.stringify([project])),
    "columns.json": strToU8(
      JSON.stringify(["To do", "Ordered", "Done"].map((title) => ({ title }))),
    ),
    "tasks.json": strToU8(JSON.stringify([task])),
    "tasks.md": strToU8("# Tasks"),
  });
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Import" }).click(),
  ]);
  await chooser.setFiles({
    name: "stratum.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(archive),
  });
  await expect(page.getByText("Imported 1 project and 1 task")).toBeVisible();
  const undo = page.getByRole("button", { name: "Undo" });
  // The other views have it, without loading the page again.
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Projects" })
    .first()
    .click();
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /Move house/ })).toBeVisible();
  await expect(main.getByText(/28 Feb/)).toBeVisible();

  await undo.click();
  await expect(main.getByRole("link", { name: /Move house/ })).toBeHidden();
  await page.goto("/board");
  await expect(getColumn(page, "To do")).toBeVisible();
  await expect(getColumn(page, "Ordered")).toBeHidden();
  await expect(page.getByText("Order boxes")).toBeHidden();
});

test("folds the projects in the sidebar", async ({ page }) => {
  await createProject(page, "Move house");
  const views = page.getByRole("navigation", { name: "Views" });
  const all = views.getByRole("link", { name: "Projects", exact: true });
  const project = views.getByRole("link", { name: "Move house" });
  await expect(project).toHaveAttribute("aria-current", "page");
  await expect(all).not.toHaveAttribute("aria-current");

  await views.getByRole("button", { name: "Collapse projects" }).click();
  await expect(project).toBeHidden();
  // The link to all of them stands in for the open one.
  await expect(all).toHaveAttribute("aria-current", "page");

  // Also before React is there, which knows that they are folded.
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  await page.reload();
  await expect(views.getByText("Move house")).toBeAttached();
  await expect(views.getByText("Move house")).toBeHidden();
  await page.unroute(/\.js(\?|$)/);

  await page.reload();
  const expand = views.getByRole("button", { name: "Expand projects" });
  await expect(expand).toBeVisible();
  await expect(project).toBeHidden();
  await expand.press("Enter");
  await expect(project).toBeVisible();
});

test("folds the completed projects", async ({ page }) => {
  await createProject(page, "Move house");
  await page
    .getByRole("button", { name: 'Actions for the project "Move house"' })
    .click();
  await page.getByRole("menuitem", { name: "Complete" }).click();
  await expect(
    page.getByRole("main").getByText("Completed", { exact: true }),
  ).toBeVisible();
  await page.goto("/projects");
  const project = page.getByRole("main").getByRole("link", {
    name: /^Move house/,
  });
  const fold = page.getByRole("button", { name: "Completed 1" });
  await expect(project).toBeVisible();
  await insist(
    () => fold.click({ timeout: 1000 }),
    () => expect(project).toBeHidden({ timeout: 2000 }),
  );
  await page.reload();
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(project).toBeHidden();
  await fold.press("Enter");
  await expect(project).toBeVisible();
});

test("shows its last column whole, however many there are", async ({
  page,
}) => {
  await createProject(page, "Move house");
  const done = getColumn(page, "Done");
  const notes = page.getByRole("complementary", { name: "Notes" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(notes).toBeVisible();
  await expect(done).toBeInViewport({ ratio: 1 });

  // With another one, the notes make room for it.
  await page.getByRole("button", { name: "New status" }).click();
  const dialog = page.getByRole("dialog", { name: "New status" });
  await dialog.getByRole("textbox", { name: "Name" }).fill("Waiting");
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(getColumn(page, "Waiting")).toBeVisible();
  await expect(notes).toBeHidden();
  await expect(done).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Notes" }).click();
  await expect(notes).toBeVisible();
});

test("is offered as a project when linking to it", async ({ page }) => {
  await createProject(page, "Move house");
  await createPage(page, "Ideas");
  await page.keyboard.type("[[move");
  const projects = page.getByRole("group", { name: "Projects" });
  await expect(
    projects.getByRole("option", { name: "Move house" }),
  ).toBeVisible();
});
