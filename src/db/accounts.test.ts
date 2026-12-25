import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { isBlocked, isLastAdmin } from "./account";
import {
  deleteAccount,
  listAccounts,
  makeAdmin,
  removeAdmin,
  setBlocked,
  setPasswordHash,
  signOutAccount,
} from "./accounts";
import { getDb } from "./index";
import { account, pages, session, tasks, user } from "./schema";

let admin: string;
let second: string;
let member: string;

async function addUser(firstName: string, isAdmin: boolean) {
  const [{ id }] = await getDb()
    .insert(user)
    .values({
      firstName,
      lastName: "Test",
      email: `${firstName.toLowerCase()}@example.com`,
      isAdmin,
    })
    .returning({ id: user.id });
  await getDb().insert(account).values({
    userId: id,
    accountId: id,
    providerId: "credential",
    password: "old",
  });
  return id;
}

/** Signs a user in, last used some hours ago. */
const signIn = (userId: string, hours = 0, valid = true) =>
  getDb()
    .insert(session)
    .values({
      userId,
      token: crypto.randomUUID(),
      updatedAt: new Date(Date.now() - hours * 3_600_000),
      expiresAt: new Date(Date.now() + (valid ? 1 : -1) * 3_600_000),
    });

const listSignedIn = async () =>
  (await getDb().select().from(session)).map(({ userId }) => userId);

const listAdmins = async () =>
  (await listAccounts())
    .filter(({ isAdmin }) => isAdmin)
    .map(({ firstName }) => firstName);

beforeEach(async () => {
  await getDb().delete(user);
  admin = await addUser("Ada", true);
  second = await addUser("Bob", true);
  member = await addUser("Cleo", false);
});

afterAll(async () => {
  await getDb().$client.end();
});

describe("listAccounts", () => {
  it("counts what is in each account, without the trash and folders", async () => {
    const db = getDb();
    const now = new Date();
    const [page] = await db
      .insert(pages)
      .values({ userId: member, title: "Secret plan" })
      .returning();
    const [trashed] = await db
      .insert(pages)
      .values({ userId: member, deletedAt: now })
      .returning();
    await db
      .insert(pages)
      .values([
        { userId: member, isFolder: true },
        { userId: admin },
        { userId: admin },
      ]);
    await db.insert(tasks).values([
      { userId: member, title: "Secret task" },
      { userId: member, title: "Written in a page", pageId: page.id },
      { userId: member, title: "Hidden", pageId: trashed.id },
      { userId: member, title: "Deleted", deletedAt: now },
    ]);

    const accounts = await listAccounts();

    expect(accounts.map(({ pages, tasks }) => [pages, tasks])).toEqual([
      [2, 0],
      [0, 0],
      [1, 2],
    ]);
    // An admin sees how much there is, but not what it says.
    expect(JSON.stringify(accounts)).not.toContain("Secret");
  });

  it("says when each account was last used", async () => {
    await signIn(member, 5);
    await signIn(member, 2);
    await signIn(second, 1, false);

    const [first, other, last] = await listAccounts();
    expect([first.usedAt, other.usedAt]).toEqual([null, null]);
    const hours = (Date.now() - last.usedAt!.getTime()) / 3_600_000;
    expect(hours).toBeCloseTo(2, 1);
  });
});

describe("changing an account", () => {
  const changes = {
    block: (by: string, id: string) => setBlocked(by, id, true),
    unblock: (by: string, id: string) => setBlocked(by, id, false),
    "sign out": signOutAccount,
    "make admin": makeAdmin,
    "remove admin": removeAdmin,
    "set password": (by: string, id: string) => setPasswordHash(by, id, "new"),
    delete: deleteAccount,
  };

  const readAll = async () => [
    await getDb().select().from(user).orderBy(user.id),
    await getDb().select().from(account).orderBy(account.id),
    await getDb().select().from(session).orderBy(session.id),
  ];

  it.each(Object.entries(changes))(
    "refuses to %s for all but an admin and someone else",
    async (_, change) => {
      await signIn(admin);
      await signIn(member);
      const before = await readAll();
      expect(await change(member, admin)).toBe(false);
      expect(await change(admin, admin)).toBe(false);
      expect(await change(admin, crypto.randomUUID())).toBe(false);
      expect(await readAll()).toEqual(before);

      await setBlocked(admin, second, true);
      const blocked = await readAll();
      expect(await change(second, member)).toBe(false);
      expect(await readAll()).toEqual(blocked);
    },
  );

  it("blocks and signs out only the one it is about", async () => {
    await signIn(admin);
    await signIn(member);
    expect(await setBlocked(admin, member, true)).toBe(true);
    expect(await isBlocked(member)).toBe(true);
    expect(await isBlocked(second)).toBe(false);
    expect(await listSignedIn()).toEqual([admin]);

    expect(await setBlocked(admin, member, false)).toBe(true);
    expect(await isBlocked(member)).toBe(false);
  });

  it("signs out everywhere", async () => {
    await signIn(admin);
    await signIn(member);
    await signIn(member);
    expect(await signOutAccount(admin, member)).toBe(true);
    expect(await listSignedIn()).toEqual([admin]);
  });

  it("replaces only one password and signs out", async () => {
    await signIn(member);
    expect(await setPasswordHash(admin, member, "new")).toBe(true);
    const stored = await getDb().select().from(account);
    expect(
      Object.fromEntries(stored.map((row) => [row.userId, row.password])),
    ).toEqual({ [admin]: "old", [second]: "old", [member]: "new" });
    expect(await listSignedIn()).toEqual([]);
  });

  it("deletes an account with everything in it", async () => {
    await getDb()
      .insert(tasks)
      .values([
        { userId: member, title: "Gone" },
        { userId: admin, title: "Kept" },
      ]);
    expect(await deleteAccount(admin, member)).toBe(true);
    expect((await listAccounts()).map(({ id }) => id)).toEqual([admin, second]);
    expect(await getDb().select().from(tasks)).toMatchObject([
      { title: "Kept" },
    ]);
  });

  it("makes and removes admins", async () => {
    await makeAdmin(admin, member);
    expect(await listAdmins()).toEqual(["Ada", "Bob", "Cleo"]);
    await removeAdmin(member, second);
    expect(await listAdmins()).toEqual(["Ada", "Cleo"]);
  });

  it.each([removeAdmin, deleteAccount, changes.block])(
    "leaves an admin when two turn on each other at once %#",
    async (change) => {
      const results = await Promise.all([
        change(admin, second),
        change(second, admin),
      ]);
      expect(results.sort()).toEqual([false, true]);
      const left = (await listAccounts()).filter(
        ({ isAdmin, blockedAt }) => isAdmin && !blockedAt,
      );
      expect(left).toHaveLength(1);
    },
  );

  it("does not count on an admin who is blocked", async () => {
    expect(await isLastAdmin(admin)).toBe(false);
    await setBlocked(admin, second, true);
    expect(await isLastAdmin(admin)).toBe(true);
  });
});
