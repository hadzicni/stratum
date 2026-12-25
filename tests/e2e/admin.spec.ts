import {
  createUser,
  expect,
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
  await expect(page.getByText("Registration is open")).toBeVisible();

  await page.goto("/week");
  const menu = await openWith(page, "ControlOrMeta+k", "Search and commands");
  await menu.getByRole("combobox").fill("admin");
  await menu.getByRole("option", { name: "Admin", exact: true }).click();
  await page.waitForURL("/admin");
});
