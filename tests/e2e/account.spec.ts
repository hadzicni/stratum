import { createUser, expect, test } from "./fixtures";

test("registers, signs out and signs in again", async ({ page }) => {
  const user = createUser();
  await page.goto("/register");
  await page.getByLabel("Name").fill(user.name);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByLabel("Repeat password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("/board");

  await page.getByRole("link", { name: "Ada , profile" }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL("/login");

  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toBeVisible();

  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("/board");
});

test("shows nothing to someone who is not signed in", async ({ page }) => {
  for (const path of ["/board", "/week", "/profile"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
  }
});
