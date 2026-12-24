import {
  createUser,
  expect,
  insist,
  signUp,
  test,
  userTest,
  waitForSave,
} from "./fixtures";

test("registers, signs out and signs in again", async ({ page }) => {
  const user = createUser();
  await page.goto("/register");
  await page.getByLabel("First name").fill(user.name);
  await page.getByLabel("Last name").fill(user.lastName);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByLabel("Repeat password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("/board");

  await page.getByRole("link", { name: "Ada Lovelace , profile" }).click();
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

test("says when a new password is long enough", async ({ page }) => {
  await page.goto("/register");
  // Next.js keeps the view before it, hidden, which has such a field too.
  const password = page
    .getByLabel("Password", { exact: true })
    .filter({ visible: true });
  const enough = page.getByText("Long enough");

  await password.fill("x".repeat(11));
  await expect(enough).not.toBeAttached();
  await password.press("x");
  await expect(enough).toBeAttached();
  await password.press("Backspace");
  await expect(enough).not.toBeAttached();

  // Nothing is left of it when the user comes back.
  await password.press("x");
  await expect(enough).toBeAttached();
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.waitForURL("/login");
  await page.getByRole("link", { name: "Create one" }).click();
  await page.waitForURL("/register");
  await expect(password).toHaveValue("");
  await expect(enough).not.toBeAttached();
});

test("shows nothing to someone who is not signed in", async ({ page }) => {
  for (const path of ["/board", "/week", "/profile"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
  }
});

test("changes the first and last name, but never to nothing", async ({
  page,
  baseURL,
}) => {
  await signUp(page, baseURL!);
  await page.goto("/profile");
  const first = page.getByRole("textbox", { name: "First name" });
  const last = page.getByRole("textbox", { name: "Last name" });
  const profile = (name: string) =>
    page.getByRole("link", { name: `${name} , profile` });

  await insist(
    () => last.fill("King"),
    () => expect(profile("Ada King")).toBeVisible({ timeout: 2000 }),
  );

  await first.fill("");
  await last.fill("Byron");
  await expect(first).toHaveValue("Ada");
  await expect(profile("Ada Byron")).toBeVisible();

  await page.reload();
  await expect(first).toHaveValue("Ada");
  await expect(last).toHaveValue("Byron");
});

test("changes the email, which signs in from then on", async ({
  page,
  baseURL,
}) => {
  const user = createUser();
  const newEmail = createUser().email;
  await signUp(page, baseURL!, user);

  await page.goto("/profile");
  const dialog = page.getByRole("dialog", { name: "Change your email" });
  await insist(
    () => page.getByRole("button", { name: "Change email" }).click(),
    () => expect(dialog).toBeVisible({ timeout: 2000 }),
  );
  await dialog.getByLabel("New email").fill(newEmail);
  await dialog.getByLabel("Password").fill("not the password");
  await dialog.getByRole("button", { name: "Change email" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(/incorrect/);

  await dialog.getByLabel("Password").fill(user.password);
  await dialog.getByRole("button", { name: "Change email" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page
      .getByRole("region", { name: "Sign-in" })
      .getByText(newEmail, { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL("/login");
  await page.getByLabel("Email").fill(newEmail);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("/board");
});

test("changes the password, which signs in from then on", async ({
  page,
  baseURL,
}) => {
  const user = createUser();
  const newPassword = createUser().password;
  await signUp(page, baseURL!, user);

  await page.goto("/profile");
  const dialog = page.getByRole("dialog", { name: "Change your password" });
  const current = dialog.getByLabel("Current password");
  await insist(
    () => page.getByRole("button", { name: "Change password" }).click(),
    () => expect(dialog).toBeVisible({ timeout: 2000 }),
  );
  await current.fill(user.password);
  await dialog.getByLabel("New password", { exact: true }).fill(newPassword);
  await dialog.getByLabel("Repeat new password").fill("something else");

  // A click next to the dialog may only have missed it.
  await page.mouse.click(5, 5);
  await expect(current).toBeFocused();
  await expect(current).toHaveValue(user.password);

  await dialog.getByRole("button", { name: "Change password" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(/do not match/);

  await dialog.getByLabel("Repeat new password").fill(newPassword);
  await dialog.getByRole("button", { name: "Change password" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/^Password changed/)).toBeVisible();

  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(newPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("/board");
});

test("signs out all devices, also this one", async ({
  page,
  baseURL,
  browser,
}) => {
  const user = createUser();
  await signUp(page, baseURL!, user);
  const otherDevice = await browser.newContext({ baseURL });
  const otherPage = await otherDevice.newPage();
  const signedIn = await otherPage.request.post("/api/auth/sign-in/email", {
    data: { email: user.email, password: user.password },
    headers: { origin: baseURL! },
  });
  expect(signedIn.ok(), await signedIn.text()).toBe(true);
  await otherPage.goto("/profile");
  await expect(otherPage).toHaveURL("/profile");

  await page.goto("/profile");
  const devices = page.getByRole("region", { name: "Devices" });
  await expect(devices.getByText(/^Signed in Today \d/)).toHaveCount(2);
  await insist(
    () =>
      page
        .getByRole("button", { name: "Sign out all devices" })
        .click({ timeout: 1000 }),
    () => page.waitForURL("/login", { timeout: 5000 }),
  );

  for (const device of [page, otherPage]) {
    await device.goto("/profile");
    await expect(device).toHaveURL("/login");
  }
  await otherDevice.close();
});

userTest("offers one way to sign out the only device", async ({ page }) => {
  await page.goto("/profile");
  await expect(page.getByText("This device")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Sign out/ })).toHaveCount(1);
});

userTest("saves, corrects and removes a date of birth", async ({ page }) => {
  await page.goto("/profile");
  const field = page.getByRole("textbox", { name: "Date of birth" });
  const alert = page.getByRole("alert").filter({ hasText: "full date" });

  let saved = waitForSave(page);
  await field.fill("1990-05-17");
  await saved;
  await page.reload();
  await expect(field).toHaveValue("1990-05-17");

  await page.getByRole("button", { name: "Open calendar" }).click();
  const calendar = page.getByRole("dialog", { name: "Date of birth" });
  await calendar.getByRole("combobox", { name: "Year" }).selectOption("1988");
  await calendar.getByRole("combobox", { name: "Month" }).selectOption("Feb");
  saved = waitForSave(page);
  await calendar.getByRole("button", { name: "February 29th, 1988" }).click();
  await saved;
  await expect(calendar).toBeHidden();
  await page.reload();
  await expect(field).toHaveValue("1988-02-29");

  // A day that was deleted alone is no date, and leaves what was saved.
  await field.click({ position: { x: 45, y: 20 } });
  await page.keyboard.press("Backspace");
  await field.blur();
  await expect(alert).toBeVisible();
  await page.reload();
  await expect(field).toHaveValue("1988-02-29");

  saved = waitForSave(page);
  await field.fill("");
  await saved;
  await expect(alert).toBeHidden();
  await page.reload();
  await expect(field).toHaveValue("");
});

userTest("starts with the view that was chosen", async ({ page }) => {
  await page.goto("/settings");
  const month = page
    .getByRole("radiogroup", { name: "Start with" })
    .getByRole("radio", { name: "Month" });
  const saved = waitForSave(page);
  await month.check();
  await saved;

  await page.goto("/");
  await expect(page).toHaveURL("/month");
  await page.goto("/settings");
  await expect(month).toBeChecked();
});
