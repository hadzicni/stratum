import { afterAll, beforeEach, expect, it } from "vitest";

import {
  hasAccounts,
  isSignUpOpen,
  setSignUpOpen,
} from "@/db/admin/server-settings";
import { getDb } from "@/db/index";
import { user } from "@/db/schema";

beforeEach(async () => {
  await getDb().delete(user);
});
afterAll(() => getDb().$client.end());

it("knows whether someone has an account, and lets the first one register", async () => {
  await setSignUpOpen(null, false);
  expect(await hasAccounts()).toBe(false);
  expect(await isSignUpOpen()).toBe(true);

  await getDb()
    .insert(user)
    .values({ firstName: "Ada", lastName: "Test", email: "ada@example.com" });
  expect(await hasAccounts()).toBe(true);
  expect(await isSignUpOpen()).toBe(false);
  await setSignUpOpen(null, true);
});
