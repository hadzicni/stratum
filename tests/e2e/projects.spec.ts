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
