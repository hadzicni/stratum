import { randomInt, randomUUID } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";

export { expect };

/** Every test comes from its own address, since signing up is rate limited. */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    const address = Array.from({ length: 3 }, () => randomInt(256)).join(".");
    await provide({ "x-forwarded-for": `10.${address}` });
  },
});

export const createUser = () => ({
  name: "Ada",
  email: `${randomUUID()}@example.com`,
  password: randomUUID(),
});

/** A test with a new user who is signed in and has nothing yet. */
export const userTest = test.extend<{ signedIn: void }>({
  signedIn: [
    async ({ page, baseURL }, provide) => {
      const response = await page.request.post("/api/auth/sign-up/email", {
        data: createUser(),
        headers: { origin: baseURL! },
      });
      expect(response.ok(), await response.text()).toBe(true);
      await provide();
    },
    { auto: true },
  ],
});

/** Adds a task as a user would, from anywhere. */
export async function addTask(page: Page, text: string) {
  await page.keyboard.press("n");
  const dialog = page.getByRole("dialog", { name: "New task" });
  await dialog.getByRole("textbox", { name: "Task" }).fill(text);
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(dialog).toBeHidden();
}

export const getColumn = (page: Page, title: string) =>
  page.getByRole("region", { name: new RegExp(`^${title} \\d`) });

export async function createPage(page: Page, title: string) {
  await page.getByRole("button", { name: "New page", exact: true }).click();
  await page.waitForURL(/\/pages\//);
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.keyboard.press("Enter");
  const content = page.getByRole("textbox", { name: "Page content" });
  await expect(content).toBeFocused();
  return content;
}

/** Resolves once the server has answered the next change. */
export const waitForSave = (page: Page) =>
  page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      "next-action" in response.request().headers() &&
      response.ok(),
  );
