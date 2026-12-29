import { randomInt } from "node:crypto";

import {
  createUser,
  expect,
  insist,
  makeAdmin,
  openWith,
  signUp,
  test,
} from "./fixtures";

test("shows the admin view only to admins", async ({ page, baseURL }) => {
  const user = createUser();
  await signUp(page, baseURL!, user);
  await page.goto("/board");
  const link = page.getByRole("link", { name: "Admin", exact: true });
  await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
  await expect(link).toHaveCount(0);
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Nothing here" }),
  ).toBeVisible();
  await expect(page.getByText("PostgreSQL")).toHaveCount(0);

  await makeAdmin(user.email);
  await page.goto("/board");
  await link.click();
  await page.waitForURL("/admin");
  await expect(
    page.getByRole("region", { name: "Server" }).getByText(/^PostgreSQL \d/),
  ).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Open registration" }),
  ).toBeChecked();

  await page.goto("/week");
  const menu = await openWith(page, "ControlOrMeta+k", "Search and commands");
  await menu.getByRole("combobox").fill("admin");
  await menu.getByRole("option", { name: "Admin", exact: true }).click();
  await page.waitForURL("/admin");
});

test("adds an account, blocks it, and deletes it", async ({
  page,
  baseURL,
  browser,
}) => {
  const admin = createUser();
  const added = { ...createUser(), name: "Grace", lastName: "Hopper" };
  const name = `${added.name} ${added.lastName}`;
  await signUp(page, baseURL!, admin);
  await makeAdmin(admin.email);
  await page.goto("/admin");
  await page.getByRole("link", { name: "Manage accounts" }).click();
  await page.waitForURL("/admin/accounts");

  const dialog = page.getByRole("dialog", { name: "New account" });
  await insist(
    () => page.getByRole("button", { name: "New account" }).click(),
    () => expect(dialog).toBeVisible({ timeout: 2000 }),
  );
  await dialog.getByLabel("First name").fill(added.name);
  await dialog.getByLabel("Last name").fill(added.lastName);
  await dialog.getByLabel("Email").fill(added.email);
  await dialog.getByLabel("Password", { exact: true }).fill(added.password);
  await dialog.getByRole("button", { name: "Create account" }).click();
  const row = page.getByRole("listitem").filter({ hasText: added.email });
  await expect(row).toContainText("Not signed in");

  // Finds one of many.
  await page.getByRole("searchbox").fill(added.email);
  await expect(page.getByText("1 account", { exact: true })).toBeVisible();
  await expect(row).toBeVisible();

  const choose = async (action: string) => {
    await row.getByRole("button", { name: `Actions for ${name}` }).click();
    await page.getByRole("menuitem", { name: action, exact: true }).click();
  };

  // On a device of their own.
  const context = await browser.newContext({
    baseURL,
    extraHTTPHeaders: { "x-forwarded-for": `10.200.0.${randomInt(256)}` },
  });
  const theirs = await context.newPage();
  const signIn = async (password: string) => {
    await theirs.goto("/login");
    await theirs.getByLabel("Email").fill(added.email);
    await theirs.getByLabel("Password", { exact: true }).fill(password);
    await theirs.getByRole("button", { name: "Sign in" }).click();
  };
  await signIn(added.password);
  await theirs.waitForURL("/board");

  await choose("Block");
  await expect(row).toContainText("Blocked");
  await theirs.goto("/week");
  await theirs.waitForURL("/login");
  await signIn(added.password);
  await expect(theirs.getByText("This account is blocked")).toBeVisible();
  await choose("Unblock");
  await expect(row).not.toContainText("Blocked");

  await choose("Set new password");
  const password = page.getByRole("dialog", { name: /^Set a new password/ });
  await password.getByRole("button", { name: "Generate password" }).click();
  // It can be seen, to pass it on.
  const field = password.getByRole("textbox", { name: "New password" });
  await expect(field).toHaveAttribute("type", "text");
  const newPassword = await field.inputValue();
  expect(newPassword).toMatch(/^\S{19}$/);
  await password.getByLabel("Your password").fill("a-wrong-password");
  await password.getByRole("button", { name: "Set password" }).click();
  await expect(password.getByText("Your password is incorrect.")).toBeVisible();
  await password.getByLabel("Your password").fill(admin.password);
  await password.getByRole("button", { name: "Set password" }).click();
  await expect(password).toBeHidden();
  await signIn(newPassword);
  await theirs.waitForURL("/board");
  await context.close();

  await choose("Delete account");
  const remove = page.getByRole("alertdialog");
  await remove.getByLabel("Your password").fill(admin.password);
  await remove.getByRole("button", { name: "Delete for good" }).click();
  await expect(row).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New account" })).toBeFocused();
});

test("publishes a privacy policy for everyone", async ({
  page,
  baseURL,
  browser,
}) => {
  const admin = createUser();
  await signUp(page, baseURL!, admin);
  await makeAdmin(admin.email);
  await page.goto("/admin");
  await page.getByRole("link", { name: "Write the privacy policy" }).click();
  await page.waitForURL("/admin/legal/privacy");

  const text = page.getByLabel("Text, in Markdown");
  await insist(
    () => page.getByRole("button", { name: "Start with a draft" }).click(),
    () => expect(text).toHaveValue(/What is stored/, { timeout: 2000 }),
  );
  const publish = page.getByRole("button", { name: "Publish" });
  await publish.click();
  await expect(page.getByText(/marked with TODO first/)).toBeVisible();
  await text.fill("## Who is responsible\n\nThe **crew** of this test.");
  await publish.click();
  await expect(page.getByRole("link", { name: "View" })).toBeVisible();

  const context = await browser.newContext({ baseURL });
  const visitor = await context.newPage();
  await visitor.goto("/login");
  await visitor.getByRole("link", { name: "Privacy policy" }).click();
  await visitor.waitForURL("/privacy");
  await expect(
    visitor.getByRole("heading", { name: "Who is responsible" }),
  ).toBeVisible();
  await context.close();

  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("link", { name: "View" })).toHaveCount(0);
  await page.goto("/admin/log");
  await expect(
    page.getByText("Ada Lovelace removed the privacy policy").first(),
  ).toBeVisible();
});
