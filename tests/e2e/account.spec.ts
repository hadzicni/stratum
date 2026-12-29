import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

import { parseChangelog } from "@/lib/release";

import {
  createUser,
  expect,
  insist,
  openWith,
  signUp,
  test,
  userTest,
  waitForSave,
} from "./fixtures";

async function openBirthDate(page: Page) {
  const calendar = page.getByRole("dialog", { name: "Date of birth" });
  await insist(
    () =>
      page
        .getByRole("button", { name: /^Date of birth: / })
        .click({ timeout: 1000 }),
    () => expect(calendar).toBeVisible({ timeout: 2000 }),
  );
  return calendar;
}

async function pickBirthDate(
  page: Page,
  year: string,
  month: string,
  day: string,
) {
  const calendar = await openBirthDate(page);
  await calendar.getByRole("combobox", { name: "Year" }).selectOption(year);
  await calendar.getByRole("combobox", { name: "Month" }).selectOption(month);
  await calendar.getByRole("button", { name: day }).click();
  await expect(calendar).toBeHidden();
}

test("registers, signs out and signs in again", async ({ page }) => {
  const user = createUser();
  await page.goto("/register");
  await page.getByLabel("First name").fill(user.name);
  await page.getByLabel("Last name").fill(user.lastName);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("/board");

  await page.getByRole("link", { name: "Ada Lovelace , profile" }).click();
  await page.waitForURL("/profile");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL("/login");

  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toBeVisible();

  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("/board");
});

test("leads from the form into the app with motion too", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const user = createUser();
  await page.goto("/register");
  await page.getByLabel("First name").fill(user.name);
  await page.getByLabel("Last name").fill(user.lastName);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("/board");

  // Nothing is left over the app, and it does not come again.
  const root = page.locator("html");
  await expect(root).not.toHaveAttribute("data-arriving");
  await page.reload();
  await expect(root).not.toHaveAttribute("data-arriving");
  await page.getByRole("button", { name: "New task" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("knows the day of the user from the first view on", async ({
  browser,
  baseURL,
}) => {
  // Half a day ahead of UTC, and then half a day behind.
  const context = await browser.newContext({
    timezoneId: "Pacific/Kiritimati",
    extraHTTPHeaders: { "x-forwarded-for": "10.201.0.1" },
  });
  const page = await context.newPage();
  const user = createUser();
  await signUp(page, baseURL!, user);
  await context.clearCookies();

  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  const first = page.waitForRequest((request) =>
    new URL(request.url()).pathname.startsWith("/board"),
  );
  await page.getByRole("button", { name: "Sign in" }).click();
  expect((await (await first).allHeaders()).cookie).toContain(
    "time-zone=Pacific%2FKiritimati",
  );
  const getHeading = (timeZone: string) =>
    page.getByRole("heading", {
      level: 1,
      name: new Intl.DateTimeFormat("en-GB", {
        timeZone,
        weekday: "long",
      }).format(),
    });
  await expect(getHeading("Pacific/Kiritimati")).toBeVisible();

  // The computer is somewhere else now, with the tab still open.
  await page.evaluate(() => {
    const { resolvedOptions } = Intl.DateTimeFormat.prototype;
    Intl.DateTimeFormat.prototype.resolvedOptions = function () {
      return { ...resolvedOptions.call(this), timeZone: "Pacific/Pago_Pago" };
    };
    window.dispatchEvent(new Event("focus"));
  });
  await expect(getHeading("Pacific/Pago_Pago")).toBeVisible();
  await context.close();
});

test("stays out of search engines and frames", async ({ request }) => {
  for (const path of ["/login", "/icon.svg", "/api/health"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["x-robots-tag"]).toBe("noindex, nofollow");
    expect(headers["content-security-policy"]).toBe("frame-ancestors 'none'");
  }
});

test("stays signed in only if that is wanted", async ({ page, baseURL }) => {
  const user = createUser();
  await signUp(page, baseURL!, user);
  for (const stay of [true, false]) {
    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(user.password);
    const checkbox = page.getByRole("checkbox", { name: /^Stay signed in/ });
    await expect(checkbox).toBeChecked();
    await checkbox.setChecked(stay);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("/board");
    const cookies = await page.context().cookies();
    const session = cookies.find(({ name }) => name.endsWith("session_token"));
    // Without a date, it is gone once the browser is closed.
    expect(session?.expires === -1).toBe(!stay);
  }
});

test("shows the password and hides it again", async ({ page }) => {
  await page.goto("/login");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("wrong password");
  await insist(
    () =>
      page
        .getByRole("button", { name: "Show password" })
        .click({ timeout: 1000 }),
    () => expect(password).toHaveAttribute("type", "text", { timeout: 2000 }),
  );
  await expect(password).toHaveValue("wrong password");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");

  // Sending it hides it too.
  await page.getByRole("button", { name: "Show password" }).click();
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toBeVisible();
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

test("shows nothing to someone who is not signed in", async ({
  page,
  baseURL,
}) => {
  // Without any account, there would be nothing to sign in to.
  await signUp(page, baseURL!);
  await page.context().clearCookies();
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
  await dialog.getByLabel("Password", { exact: true }).fill("not the password");
  await dialog.getByRole("button", { name: "Change email" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(/incorrect/);

  await dialog.getByLabel("Password", { exact: true }).fill(user.password);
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
  await page.getByLabel("Password", { exact: true }).fill(user.password);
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
  await expect(dialog.getByRole("status")).toHaveText("Long enough");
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
  await page.getByLabel("Password", { exact: true }).fill(newPassword);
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

userTest("picks, corrects and removes a date of birth", async ({ page }) => {
  await page.goto("/profile");
  const getField = (date: string) =>
    page.getByRole("button", { name: `Date of birth: ${date}` });

  let saved = waitForSave(page);
  await pickBirthDate(page, "1990", "May", "17 May 1990");
  await saved;
  await page.reload();
  await expect(getField("17 May 1990")).toBeVisible();

  saved = waitForSave(page);
  await pickBirthDate(page, "1988", "Feb", "29 February 1988");
  await saved;
  await page.reload();
  await expect(getField("29 February 1988")).toBeVisible();

  const calendar = await openBirthDate(page);
  saved = waitForSave(page);
  await calendar.getByRole("button", { name: "No date" }).click();
  await saved;
  await page.reload();
  await expect(getField("No date")).toBeVisible();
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

userTest("writes dates in the way that was chosen", async ({ page }) => {
  await page.goto("/week?day=2027-01-03");
  // A Sunday, which ends the week.
  await expect(page.getByText("Week 53")).toBeVisible();

  await page.goto("/settings");
  for (const name of ["Sunday", "12 hours"]) {
    const saved = waitForSave(page);
    await page.getByRole("radio", { name }).check();
    await saved;
  }
  await page.goto("/week?day=2027-01-03");
  await expect(page.getByText("Week 1 ")).toBeVisible();
  await page.goto("/month?month=2027-01");
  await expect(page.getByRole("region").first()).toHaveAccessibleName("Sunday");

  await page.goto("/week");
  const dialog = await openWith(page, "n", "New task");
  await dialog.getByRole("textbox", { name: "Task" }).fill("Call Anna");
  await dialog.getByRole("button", { name: "Time: None" }).click();
  const time = page.getByRole("dialog", { name: "Time" });
  await time.getByRole("radio", { name: "2 PM", exact: true }).press("Space");
  await page.keyboard.press("Enter");
  await expect(
    dialog.getByRole("button", { name: "Time: 2:00 PM" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("main").getByText("2:00 PM")).toBeVisible();
});

userTest("shows what earlier versions changed", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "What’s new" }).click();
  const news = page.getByRole("dialog", { name: /^What’s new in/ });
  await news.getByRole("button", { name: "Earlier versions" }).click();
  // The first of them is the one before the latest, which every release changes.
  const [, { version }] = parseChangelog(readFileSync("CHANGELOG.md", "utf8"));
  await expect(news.getByRole("article", { name: version })).toBeVisible();
  await expect(
    news.getByRole("heading", { name: version, exact: true }),
  ).toBeFocused();
});
