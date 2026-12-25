import { eq } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";

import {
  getBirthDate,
  getSeenRelease,
  listDevices,
  renameUser,
  saveBirthDate,
  saveSeenRelease,
  signOutDevice,
  signOutOtherDevices,
} from "@/db/account/account";
import { getDb } from "@/db/index";
import { session, user } from "@/db/schema";

let userId: string;
let otherUserId: string;

/** Signs a user in on a device, last used some hours ago. */
async function signIn(owner: string, userAgent: string, hours = 0) {
  const now = Date.now();
  const [{ id }] = await getDb()
    .insert(session)
    .values({
      userId: owner,
      token: crypto.randomUUID(),
      userAgent,
      updatedAt: new Date(now - hours * 3_600_000),
      expiresAt: new Date(now + (hours > 99 ? -1 : 1) * 3_600_000),
    })
    .returning({ id: session.id });
  return id;
}

const list = async (id = userId) =>
  (await listDevices(id)).map(({ userAgent }) => userAgent);

beforeEach(async () => {
  await getDb().delete(user);
  const users = await getDb()
    .insert(user)
    .values([
      { firstName: "User", lastName: "Name", email: "user@example.com" },
      { firstName: "Other", lastName: "Name", email: "other@example.com" },
    ])
    .returning({ id: user.id });
  [userId, otherUserId] = users.map(({ id }) => id);
});

afterAll(async () => {
  await getDb().$client.end();
});

it("remembers for each user which release they have seen", async () => {
  await saveSeenRelease(userId, "0.1.0");
  await saveSeenRelease(otherUserId, "0.2.0");
  expect(await getSeenRelease(userId)).toBe("0.1.0");
  expect(await getSeenRelease(otherUserId)).toBe("0.2.0");
});

it("lists devices that are still signed in, the last used first", async () => {
  await signIn(userId, "older", 5);
  await signIn(userId, "newer", 1);
  await signIn(userId, "ended", 100);
  await signIn(otherUserId, "other");

  expect(await list()).toEqual(["newer", "older"]);
});

it("knows when a device was signed in, apart from its last use", async () => {
  const signedInAt = new Date("2026-12-20T08:30:00Z");
  const id = await signIn(userId, "phone", 2);
  await getDb()
    .update(session)
    .set({ createdAt: signedInAt, updatedAt: new Date() })
    .where(eq(session.id, id));

  const [device] = await listDevices(userId);
  expect(device.signedInAt).toEqual(signedInAt);
  expect(device.usedAt > signedInAt).toBe(true);
});

it("only signs out devices of the user", async () => {
  const id = await signIn(userId, "phone");
  await signIn(userId, "laptop");
  const otherId = await signIn(otherUserId, "other");

  await signOutDevice(userId, otherId);
  await signOutDevice(userId, id);

  expect(await list()).toEqual(["laptop"]);
  expect(await list(otherUserId)).toEqual(["other"]);
});

it("signs out all devices but this one", async () => {
  const id = await signIn(userId, "this");
  await signIn(userId, "phone");
  await signIn(userId, "laptop");
  await signIn(otherUserId, "other");

  await signOutOtherDevices(userId, id);

  expect(await list()).toEqual(["this"]);
  expect(await list(otherUserId)).toEqual(["other"]);
});

it("renames only the user", async () => {
  await renameUser(userId, { firstName: "Ada", lastName: "Lovelace" });
  const names = await getDb()
    .select({ firstName: user.firstName, lastName: user.lastName })
    .from(user)
    .orderBy(user.firstName);
  expect(names).toEqual([
    { firstName: "Ada", lastName: "Lovelace" },
    { firstName: "Other", lastName: "Name" },
  ]);
});

it("changes and removes the date of birth of only the user", async () => {
  expect(await getBirthDate(userId)).toBeNull();
  await saveBirthDate(userId, "1990-05-17");
  await saveBirthDate(otherUserId, "1988-02-29");
  expect(await getBirthDate(userId)).toBe("1990-05-17");

  await saveBirthDate(userId, null);
  expect(await getBirthDate(userId)).toBeNull();
  expect(await getBirthDate(otherUserId)).toBe("1988-02-29");
});
