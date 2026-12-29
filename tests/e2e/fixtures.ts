import { randomInt, randomUUID } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";
import { Client } from "pg";

import { TIME_ZONE_COOKIE } from "@/lib/dates/today";

export { expect };

/** Every test comes from its own address, since signing up is rate limited. */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    const address = Array.from({ length: 3 }, () => randomInt(256)).join(".");
    await provide({ "x-forwarded-for": `10.${address}` });
  },
});

export const createUser = () => ({
  // The first name, as Better Auth calls it.
  name: "Ada",
  lastName: "Lovelace",
  email: `${randomUUID()}@example.com`,
  password: randomUUID(),
});

/** Registers a user without the form, who is signed in then. */
export async function signUp(
  page: Page,
  origin: string,
  user = createUser(),
): Promise<void> {
  const response = await page.request.post("/api/auth/sign-up/email", {
    data: user,
    headers: { origin },
  });
  expect(response.ok(), await response.text()).toBe(true);
}

/** Makes a user an admin, which only the first one of all is by default. */
export async function makeAdmin(email: string): Promise<void> {
  // The database that `start.mts` creates.
  const url = new URL(process.env.TEST_DATABASE_URL!);
  url.pathname += "_e2e";
  const client = new Client({ connectionString: url.href });
  await client.connect();
  await client.query(`update "user" set is_admin = true where email = $1`, [
    email,
  ]);
  await client.end();
}

/** A test with a new user who is signed in and has nothing yet. */
export const userTest = test.extend<{ signedIn: void }>({
  signedIn: [
    async ({ page, baseURL }, provide) => {
      await signUp(page, baseURL!);
      // As after the first visit. Until then, the server takes the date of UTC for today, and
      // a task that is added at once would be of another day at some hours.
      const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
      await page.context().addCookies([
        {
          name: TIME_ZONE_COOKIE,
          value: encodeURIComponent(timeZone),
          url: baseURL!,
        },
      ]);
      await provide();
    },
    { auto: true },
  ],
});

/**
 * Does something until it has an effect. Right after a view was loaded, it can be seen
 * but does not answer yet, for longer on a slow computer.
 */
export const insist = (
  action: () => Promise<void>,
  effect: () => Promise<void>,
) =>
  expect(async () => {
    await action();
    await effect();
  }).toPass();

/** Presses keys that open something, and returns it. */
export async function openWith(page: Page, keys: string, name: string) {
  const dialog = page.getByRole("dialog", { name });
  await insist(
    () => page.keyboard.press(keys),
    () => expect(dialog).toBeVisible({ timeout: 2000 }),
  );
  return dialog;
}

/** Adds a task as a user would, from anywhere. */
export async function addTask(page: Page, text: string) {
  const dialog = await openWith(page, "n", "New task");
  await dialog.getByRole("textbox", { name: "Task" }).fill(text);
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(dialog).toBeHidden();
}

export const getColumn = (page: Page, title: string) =>
  page.getByRole("region", { name: new RegExp(`^${title} \\d`) });

export async function createPage(page: Page, title: string) {
  await insist(
    () =>
      page
        .getByRole("button", { name: "New page", exact: true })
        .click({ timeout: 1000 }),
    () => page.waitForURL(/\/pages\//, { timeout: 5000 }),
  );
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.keyboard.press("Enter");
  const content = page.getByRole("textbox", { name: "Page content" });
  await expect(content).toBeFocused();
  return content;
}

/** Resolves once the server has answered the next change. */
export const waitForSave = (page: Page, text = "") =>
  page.waitForResponse(
    (response) =>
      (response.request().postData() ?? "").includes(text) &&
      // The text and title of a page are saved without a Server Action.
      (response.request().method() === "PUT" ||
        "next-action" in response.request().headers()) &&
      response.ok(),
  );
