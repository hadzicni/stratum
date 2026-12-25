import { eq } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";

import {
  deleteAccount,
  makeAdmin,
  removeAdmin,
  setBlocked,
} from "@/db/admin/accounts";
import { listAdminLog, logAdminAction } from "@/db/admin/admin-log";
import { setSignUpOpen } from "@/db/admin/server-settings";
import { getDb } from "@/db/index";
import { adminLog, user } from "@/db/schema";
import { describeAction } from "@/lib/admin/admin-actions";

let admin: string;
let member: string;

const addUser = async (firstName: string, isAdmin: boolean) => {
  const [{ id }] = await getDb()
    .insert(user)
    .values({
      firstName,
      lastName: "Test",
      email: `${firstName.toLowerCase()}@example.com`,
      isAdmin,
    })
    .returning({ id: user.id });
  return id;
};

const read = async () => (await listAdminLog()).entries.map(describeAction);

beforeEach(async () => {
  await getDb().delete(adminLog);
  await getDb().delete(user);
  admin = await addUser("Ada", true);
  member = await addUser("Cleo", false);
});

afterAll(async () => {
  await getDb().delete(adminLog);
  await getDb().$client.end();
});

it("has what was done, the last first", async () => {
  await setBlocked(admin, member, true);
  await setBlocked(admin, member, false);
  await setSignUpOpen(admin, false);
  expect(await read()).toEqual([
    "Ada Test closed the registration",
    "Ada Test unblocked Cleo Test",
    "Ada Test blocked Cleo Test",
  ]);
});

it("leaves out what was refused", async () => {
  await setBlocked(member, admin, true);
  await removeAdmin(admin, admin);
  await deleteAccount(admin, crypto.randomUUID());
  expect(await read()).toEqual([]);
});

it("only keeps the email of an account that was deleted by an admin", async () => {
  await makeAdmin(admin, member);
  await deleteAccount(admin, member);
  expect(await read()).toEqual([
    "Ada Test deleted the account cleo@example.com",
    "Ada Test made a deleted account an admin",
  ]);

  const other = await addUser("Bob", false);
  await setBlocked(admin, other, true);
  await getDb().delete(user).where(eq(user.id, other));
  await getDb().delete(user).where(eq(user.id, admin));
  expect((await read())[0]).toBe("A former admin blocked a deleted account");
  expect(JSON.stringify(await listAdminLog())).not.toContain("Bob");
});

it("forgets what is older than a year", async () => {
  const day = 86_400_000;
  await getDb()
    .insert(adminLog)
    .values(
      [364, 367].map((days) => ({
        action: "sign-up-opened",
        at: new Date(Date.now() - days * day),
      })),
    );
  await logAdminAction(getDb(), { action: "sign-up-closed", adminId: admin });
  expect((await listAdminLog()).total).toBe(2);
});

it("has pages", async () => {
  for (let index = 0; index < 3; index++) {
    await setSignUpOpen(admin, index % 2 === 0);
  }
  expect((await listAdminLog(1, 2)).entries).toHaveLength(2);
  const last = await listAdminLog(9, 2);
  expect([last.entries.length, last.page, last.total]).toEqual([1, 2, 3]);
});
