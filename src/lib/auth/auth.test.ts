import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { deleteExpiredSessions } from "@/db/account/account";
import { setSignUpOpen } from "@/db/admin/server-settings";
import { listWeeks } from "@/db/admin/weekly-numbers";
import {
  account as accounts,
  lists,
  pages,
  session,
  statuses,
  tasks,
  templates,
  user,
  weeklyNumbers,
} from "@/db/schema";

import { getAuth } from "./auth";
import { version } from "@/lib/repository";
import { SESSION_DAYS } from "./session-days";

const ORIGIN = "http://localhost:3000";
const account = {
  name: "Ada",
  lastName: "Lovelace",
  email: "user@example.com",
  password: "a-long-test-password",
};

function post(path: string, body: object, headers: HeadersInit = {}) {
  return getAuth().handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: ORIGIN,
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );
}

const toCookieHeader = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

const getSession = (cookie: string) =>
  getAuth().api.getSession({ headers: new Headers({ cookie }) });

beforeEach(async () => {
  await getDb().delete(user);
  await setSignUpOpen(null, true);
});

afterAll(async () => {
  await getDb().$client.end();
});

it("counts who registers and who is here", async () => {
  await getDb().delete(weeklyNumbers);
  const cookie = toCookieHeader(await post("/sign-up/email", account));
  await post("/sign-in/email", account);
  expect(await listWeeks(1)).toMatchObject([{ registered: 1, active: 1 }]);

  // In another week, they come back without signing in again.
  await getDb().update(user).set({ activeWeek: "2020-01-06" });
  await getDb()
    .update(session)
    .set({
      expiresAt: new Date(Date.now() + (SESSION_DAYS - 1) * 86_400_000),
    });
  await getSession(cookie);
  expect(await listWeeks(1)).toMatchObject([{ registered: 1, active: 2 }]);
});

describe("sign-up", () => {
  it("creates an account and starts a session", async () => {
    const response = await post("/sign-up/email", account);
    expect(response.status).toBe(200);
    const current = await getSession(toCookieHeader(response));
    expect(current?.user).toMatchObject({
      name: account.name,
      lastName: account.lastName,
      email: account.email,
    });
    expect(await getDb().select().from(user)).toMatchObject([
      { firstName: account.name, lastName: account.lastName },
    ]);
  });

  it("takes a date of birth, but keeps it out of the session", async () => {
    const response = await post("/sign-up/email", {
      ...account,
      birthDate: "1990-05-17",
    });
    expect(response.status).toBe(200);
    expect(await getDb().select().from(user)).toMatchObject([
      { birthDate: "1990-05-17" },
    ]);
    const current = await getSession(toCookieHeader(response));
    expect(current?.user).not.toHaveProperty("birthDate");
  });

  it("does not show new users what is new", async () => {
    await post("/sign-up/email", account);
    expect(await getDb().select().from(user)).toMatchObject([
      { seenRelease: version },
    ]);
  });

  it("gives new users a first status", async () => {
    await post("/sign-up/email", account);
    expect(await getDb().select().from(statuses)).toMatchObject([
      { title: "Doing" },
    ]);
  });

  it("rejects an email that is already in use, ignoring case", async () => {
    await post("/sign-up/email", account);
    const response = await post("/sign-up/email", {
      ...account,
      email: "USER@example.com",
      password: "another-test-password",
    });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
    });
    expect(await getDb().select().from(user)).toHaveLength(1);
  });

  it.each([
    [{ ...account, password: "short" }, "PASSWORD_TOO_SHORT"],
    [{ ...account, email: "not-an-email" }, "VALIDATION_ERROR"],
    [{ ...account, lastName: undefined }, "MISSING_FIELD"],
    [{ ...account, name: "x".repeat(101) }, "INVALID_NAME"],
    [{ ...account, lastName: " " }, "INVALID_NAME"],
    [{ ...account, birthDate: "1899-12-31" }, "VALIDATION_ERROR"],
    [{ ...account, birthDate: "2999-01-01" }, "VALIDATION_ERROR"],
    [{ ...account, birthDate: "" }, "VALIDATION_ERROR"],
  ])("rejects invalid input %#", async (input, code) => {
    const response = await post("/sign-up/email", input);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code });
    expect(await getDb().select().from(user)).toEqual([]);
  });
});

it("changes a name only to one that fits", async () => {
  const cookie = toCookieHeader(await post("/sign-up/email", account));
  const response = await post(
    "/update-user",
    { name: "x".repeat(5000) },
    { cookie },
  );
  expect(await response.json()).toMatchObject({ code: "INVALID_NAME" });
  await post("/update-user", { name: " Ada\n Maria " }, { cookie });
  expect(await getDb().select().from(user)).toMatchObject([
    { firstName: "Ada Maria", lastName: account.lastName },
  ]);
});

it("deletes sessions that have ended", async () => {
  await post("/sign-up/email", account);
  await post("/sign-in/email", account);
  expect(await deleteExpiredSessions()).toBe(0);
  const [{ id }] = await getDb().select().from(session);
  await getDb()
    .update(session)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(session.id, id));
  expect(await deleteExpiredSessions()).toBe(1);
  expect(await getDb().$count(session)).toBe(1);
});

describe("closed registration", () => {
  const another = { ...account, email: "new@example.com" };

  beforeEach(() => setSignUpOpen(null, false));

  it("takes the first account and no other, but keeps sign-in working", async () => {
    expect((await post("/sign-up/email", account)).status).toBe(200);

    const response = await post("/sign-up/email", another);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: "EMAIL_PASSWORD_SIGN_UP_DISABLED",
    });
    expect(await getDb().select().from(user)).toHaveLength(1);
    expect((await post("/sign-in/email", account)).status).toBe(200);
  });

  it("can be opened without a restart", async () => {
    await post("/sign-up/email", account);
    await setSignUpOpen(null, true);
    expect((await post("/sign-up/email", another)).status).toBe(200);
  });
});

describe("admins", () => {
  const another = { ...account, email: "new@example.com" };

  const listAdmins = async () =>
    (await getDb().select().from(user).where(eq(user.isAdmin, true))).map(
      ({ email }) => email,
    );

  it("makes only the first user an admin", async () => {
    const first = await post("/sign-up/email", account);
    const second = await post("/sign-up/email", another);
    expect(await listAdmins()).toEqual([account.email]);
    const sessions = await Promise.all(
      [first, second].map((response) => getSession(toCookieHeader(response))),
    );
    expect(sessions.map((session) => session?.user.isAdmin)).toEqual([
      true,
      false,
    ]);
  });

  it("makes only one of two who register at once an admin", async () => {
    await Promise.all(
      [account, another].map((input) => post("/sign-up/email", input)),
    );
    expect(await getDb().select().from(user)).toHaveLength(2);
    expect(await listAdmins()).toHaveLength(1);
  });

  it("lets nobody make themselves an admin", async () => {
    await post("/sign-up/email", account);
    const response = await post("/sign-up/email", {
      ...another,
      isAdmin: true,
    });
    const cookie = toCookieHeader(response);
    await post("/update-user", { isAdmin: true }, { cookie });
    expect(await listAdmins()).toEqual([account.email]);
  });
});

describe("sign-in", () => {
  beforeEach(async () => {
    await post("/sign-up/email", account);
  });

  it("starts a session that sign-out ends", async () => {
    const response = await post("/sign-in/email", account);
    expect(response.status).toBe(200);
    const cookie = toCookieHeader(response);
    expect((await getSession(cookie))?.user.email).toBe(account.email);

    await post("/sign-out", {}, { cookie });
    expect(await getSession(cookie)).toBeNull();
  });

  it.each([
    { ...account, password: "a-wrong-test-password" },
    { ...account, email: "unknown@example.com" },
  ])("rejects wrong credentials the same way", async (credentials) => {
    const response = await post("/sign-in/email", credentials);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      code: "INVALID_EMAIL_OR_PASSWORD",
    });
  });

  it.each([
    { rememberMe: true, maxAge: `Max-Age=${SESSION_DAYS * 86_400}`, days: 30 },
    // The browser forgets it, and the server does after a day.
    { rememberMe: false, maxAge: undefined, days: 1 },
  ])("stays signed in if wanted: $rememberMe", async (expected) => {
    const { rememberMe, maxAge, days } = expected;
    const response = await post("/sign-in/email", { ...account, rememberMe });
    const cookie = response.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith("better-auth.session_token="));
    expect(cookie?.split("; ").find((part) => /^max-age/i.test(part))).toBe(
      maxAge,
    );
    const session = await getSession(toCookieHeader(response));
    const left = session!.session.expiresAt.getTime() - Date.now();
    expect(left / 86_400_000).toBeCloseTo(days, 1);
  });

  it("rejects a forged session cookie", async () => {
    const cookie = "better-auth.session_token=forged.signature";
    expect(await getSession(cookie)).toBeNull();
  });
});

describe("change password", () => {
  const newPassword = "a-new-test-password";
  let cookie: string;

  beforeEach(async () => {
    cookie = toCookieHeader(await post("/sign-up/email", account));
  });

  const change = (body: object, headers: HeadersInit = { cookie }) =>
    post("/change-password", { revokeOtherSessions: true, ...body }, headers);

  const canSignInWith = async (password: string) =>
    (await post("/sign-in/email", { ...account, password })).status === 200;

  it("replaces the password and ends all other sessions", async () => {
    const other = toCookieHeader(await post("/sign-in/email", account));

    const response = await change({
      currentPassword: account.password,
      newPassword,
    });

    expect(response.status).toBe(200);
    expect(await getSession(toCookieHeader(response))).not.toBeNull();
    expect(await getSession(other)).toBeNull();
    expect(await getSession(cookie)).toBeNull();
    expect(await canSignInWith(account.password)).toBe(false);
    expect(await canSignInWith(newPassword)).toBe(true);
  });

  it.each([
    [
      { currentPassword: "a-wrong-test-password", newPassword },
      "INVALID_PASSWORD",
    ],
    [
      { currentPassword: account.password, newPassword: "short" },
      "PASSWORD_TOO_SHORT",
    ],
  ])(
    "keeps the password and sessions on invalid input %#",
    async (body, code) => {
      const response = await change(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ code });
      expect(await getSession(cookie)).not.toBeNull();
      expect(await canSignInWith(account.password)).toBe(true);
    },
  );

  it("requires a session", async () => {
    const response = await change(
      { currentPassword: account.password, newPassword },
      {},
    );
    expect(response.status).toBe(401);
    expect(await canSignInWith(account.password)).toBe(true);
  });
});

describe("change email", () => {
  const newEmail = "new@example.com";
  const { password } = account;
  let cookie: string;

  beforeEach(async () => {
    cookie = toCookieHeader(await post("/sign-up/email", account));
  });

  const change = (body: object, headers: HeadersInit = { cookie }) =>
    post("/change-email", body, headers);

  const canSignInWith = async (email: string) =>
    (await post("/sign-in/email", { email, password })).status === 200;

  it("replaces the email and keeps the session", async () => {
    const response = await change({ newEmail: "New@example.com", password });

    expect(response.status).toBe(200);
    expect((await getSession(cookie))?.user.email).toBe(newEmail);
    expect(await canSignInWith(account.email)).toBe(false);
    expect(await canSignInWith(newEmail)).toBe(true);
  });

  it.each([
    [{ newEmail }, "INVALID_PASSWORD"],
    [{ newEmail, password: "" }, "INVALID_PASSWORD"],
    [{ newEmail, password: { length: 20 } }, "INVALID_PASSWORD"],
    [{ newEmail, password: "a-wrong-test-password" }, "INVALID_PASSWORD"],
    [{ newEmail: "not-an-email", password }, "VALIDATION_ERROR"],
    [{ newEmail: 1, password }, "VALIDATION_ERROR"],
    [{ password }, "VALIDATION_ERROR"],
  ])("keeps the email on invalid input %#", async (body, code) => {
    const response = await change(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code });
    expect((await getSession(cookie))?.user.email).toBe(account.email);
  });

  it("says when someone else has the email, but only with the password", async () => {
    await post("/sign-up/email", { ...account, email: newEmail });

    const response = await change({ newEmail: "NEW@example.com", password });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
    });
    expect((await getSession(cookie))?.user.email).toBe(account.email);

    const guess = await change({ newEmail, password: "a-wrong-test-password" });
    expect(await guess.json()).toMatchObject({ code: "INVALID_PASSWORD" });
  });

  it("requires a session", async () => {
    const response = await change({ newEmail, password }, {});
    expect(response.status).toBe(401);
    expect(await canSignInWith(account.email)).toBe(true);
  });
});

describe("delete account", () => {
  let cookie: string;
  let userId: string;

  beforeEach(async () => {
    cookie = toCookieHeader(await post("/sign-up/email", account));
    userId = (await getSession(cookie))!.user.id;
  });

  const remove = (body: object, headers: HeadersInit = { cookie }) =>
    post("/delete-user", body, headers);

  it("offers no other way to try passwords or to read tokens", async () => {
    const { password } = account;
    const headers = { cookie };
    expect((await post("/verify-password", { password }, headers)).status).toBe(
      404,
    );
    const response = await getAuth().handler(
      new Request(`${ORIGIN}/api/auth/list-sessions`, { headers }),
    );
    expect(response.status).toBe(404);
  });

  it("removes everything of the user, and nothing of others", async () => {
    const other = await post("/sign-up/email", {
      ...account,
      email: "other@example.com",
    });
    const otherId = (await getSession(toCookieHeader(other)))!.user.id;
    for (const owner of [userId, otherId]) {
      const db = getDb();
      const [page] = await db
        .insert(pages)
        .values({ userId: owner })
        .returning();
      await db.insert(pages).values({ userId: owner, parentId: page.id });
      const [list] = await db
        .insert(lists)
        .values({ userId: owner, name: "Home" })
        .returning();
      await db.insert(tasks).values({
        userId: owner,
        title: "Task",
        listId: list.id,
        pageId: page.id,
      });
      await db
        .insert(templates)
        .values({ userId: owner, title: "", content: { type: "doc" } });
    }

    // Otherwise, the other one would be left without an admin.
    await getDb().update(user).set({ isAdmin: true });

    const response = await remove({ password: account.password });

    expect(response.status).toBe(200);
    expect(await getSession(cookie)).toBeNull();
    for (const table of [
      pages,
      lists,
      statuses,
      tasks,
      templates,
      session,
      accounts,
    ]) {
      const rows = await getDb().select({ userId: table.userId }).from(table);
      expect(new Set(rows.map(({ userId }) => userId))).toEqual(
        new Set([otherId]),
      );
    }
    expect((await getDb().select().from(user)).map(({ id }) => id)).toEqual([
      otherId,
    ]);
  });

  it("keeps the only admin while there are others", async () => {
    const other = await post("/sign-up/email", {
      ...account,
      email: "other@example.com",
    });

    const response = await remove({ password: account.password });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "LAST_ADMIN" });
    expect(await getSession(cookie)).not.toBeNull();

    const headers = { cookie: toCookieHeader(other) };
    for (const each of [headers, { cookie }]) {
      const { status } = await remove({ password: account.password }, each);
      expect(status).toBe(200);
    }
    expect(await getDb().select().from(user)).toEqual([]);
  });

  it.each([{}, { password: "" }, { password: "a-wrong-test-password" }])(
    "needs the right password, not %j",
    async (body) => {
      const response = await remove(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ code: "INVALID_PASSWORD" });
      expect(await getSession(cookie)).not.toBeNull();
    },
  );

  it("requires a session", async () => {
    const response = await remove({ password: account.password }, {});
    expect(response.status).toBe(401);
    expect(await getDb().select().from(user)).toHaveLength(1);
  });
});
