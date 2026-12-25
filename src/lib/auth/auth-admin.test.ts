import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { listAccounts, setBlocked } from "@/db/admin/accounts";
import { setSignUpOpen } from "@/db/admin/server-settings";
import { session, statuses, user } from "@/db/schema";

import { getAuth } from "./auth";

const ORIGIN = "http://localhost:3000";
const PASSWORD = "a-long-test-password";
const ADMIN = "admin@example.com";
const MEMBER = "member@example.com";

let adminCookie: string;
let memberCookie: string;
let memberId: string;

function post(path: string, body: object, cookie = "") {
  return getAuth().handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, cookie },
      body: JSON.stringify(body),
    }),
  );
}

const signIn = (email: string, password = PASSWORD) =>
  post("/sign-in/email", { email, password });

async function register(email: string) {
  const response = await post("/sign-up/email", {
    name: "Ada",
    lastName: "Lovelace",
    email,
    password: PASSWORD,
  });
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

const isSignedIn = async (cookie: string) =>
  (await getAuth().api.getSession({ headers: new Headers({ cookie }) })) !==
  null;

const find = async (email: string) =>
  (await listAccounts()).accounts.find((account) => account.email === email);

const refusal = async (response: Response) => {
  const { code } = await response.json();
  return [response.status, code];
};

beforeEach(async () => {
  await getDb().delete(user);
  await setSignUpOpen(null, true);
  adminCookie = await register(ADMIN);
  memberCookie = await register(MEMBER);
  memberId = (await find(MEMBER))!.id;
  await setSignUpOpen(null, false);
});

afterAll(async () => {
  await getDb().$client.end();
});

describe("create account", () => {
  const input = {
    firstName: " Grace ",
    lastName: "Hopper",
    email: "Grace.O'Test+1@example.com",
    newPassword: "another-test-password",
  };
  const create = (body: object, cookie = adminCookie) =>
    post("/admin/create-account", body, cookie);

  it("adds one that can sign in, while registration is closed", async () => {
    const response = await create({ ...input, isAdmin: true });
    expect(response.status).toBe(200);
    // The admin stays who they are.
    expect(response.headers.getSetCookie()).toEqual([]);

    const email = input.email.toLowerCase();
    const added = await find(email);
    expect(added).toMatchObject({
      firstName: "Grace",
      lastName: "Hopper",
      isAdmin: false,
      usedAt: null,
    });
    expect(
      await getDb()
        .select()
        .from(statuses)
        .where(eq(statuses.userId, added!.id)),
    ).toHaveLength(1);
    expect((await signIn(email, input.newPassword)).status).toBe(200);
  });

  it.each([
    [{ firstName: " " }, "INVALID_NAME"],
    [{ lastName: undefined }, "INVALID_NAME"],
    [{ email: "not-an-email" }, "INVALID_EMAIL"],
    [{ email: "a..b@example.com" }, "INVALID_EMAIL"],
    [{ email: 1 }, "INVALID_EMAIL"],
    [{ newPassword: "short" }, "PASSWORD_TOO_SHORT"],
    [{ newPassword: "x".repeat(129) }, "PASSWORD_TOO_LONG"],
    [{ newPassword: undefined }, "INVALID_PASSWORD"],
  ])("refuses %j", async (change, code) => {
    expect(await refusal(await create({ ...input, ...change }))).toEqual([
      400,
      code,
    ]);
    expect((await listAccounts()).accounts).toHaveLength(2);
  });

  it("refuses an email that is in use", async () => {
    const response = await create({ ...input, email: MEMBER.toUpperCase() });
    expect(await refusal(response)).toEqual([
      422,
      "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
    ]);
  });

  it("is only for admins", async () => {
    expect((await create(input, memberCookie)).status).toBe(404);
    expect((await create(input, "")).status).toBe(401);
    expect((await listAccounts()).accounts).toHaveLength(2);
  });
});

describe("what needs the password of the admin", () => {
  const newPassword = "another-test-password";

  it("sets a new password and signs the user out", async () => {
    const response = await post(
      "/admin/set-password",
      { id: memberId, password: PASSWORD, newPassword },
      adminCookie,
    );
    expect(response.status).toBe(200);
    expect(await isSignedIn(memberCookie)).toBe(false);
    expect(await isSignedIn(adminCookie)).toBe(true);
    expect((await signIn(MEMBER)).status).toBe(401);
    expect((await signIn(MEMBER, newPassword)).status).toBe(200);
  });

  it("keeps the password if the new one is too short", async () => {
    const response = await post(
      "/admin/set-password",
      { id: memberId, password: PASSWORD, newPassword: "short" },
      adminCookie,
    );
    expect(await refusal(response)).toEqual([400, "PASSWORD_TOO_SHORT"]);
    expect(await isSignedIn(memberCookie)).toBe(true);
  });

  it("makes someone an admin", async () => {
    const body = { id: memberId, password: PASSWORD };
    const response = await post("/admin/make-admin", body, adminCookie);
    expect(response.status).toBe(200);
    expect((await find(MEMBER))?.isAdmin).toBe(true);
  });

  it("deletes an account", async () => {
    const body = { id: memberId, password: PASSWORD };
    const response = await post("/admin/delete-account", body, adminCookie);
    expect(response.status).toBe(200);
    expect(await find(MEMBER)).toBeUndefined();
    expect(await isSignedIn(memberCookie)).toBe(false);
  });

  it.each([
    "/admin/set-password",
    "/admin/make-admin",
    "/admin/delete-account",
  ])("refuses everything else at %s", async (path) => {
    const adminId = (await find(ADMIN))!.id;
    const body = { id: memberId, password: PASSWORD, newPassword };
    const before = (await listAccounts()).accounts;
    const wrong = [400, "INVALID_PASSWORD"];
    const missing = [404, "ACCOUNT_NOT_FOUND"];
    for (const [change, cookie, expected] of [
      [{ password: "a-wrong-test-password" }, adminCookie, wrong],
      [{ password: undefined }, adminCookie, wrong],
      [{ password: { length: 20 } }, adminCookie, wrong],
      [{ id: adminId }, adminCookie, missing],
      [{ id: crypto.randomUUID() }, adminCookie, missing],
      [{ id: "1" }, adminCookie, missing],
      [{ id: adminId }, memberCookie, missing],
      [{}, "", [401, "UNAUTHORIZED"]],
    ] as const) {
      const response = await post(path, { ...body, ...change }, cookie);
      expect(await refusal(response)).toEqual(expected);
    }
    expect((await listAccounts()).accounts).toEqual(before);
    expect((await signIn(MEMBER)).status).toBe(200);
  });
});

describe("a blocked account", () => {
  beforeEach(async () => {
    await setBlocked((await find(ADMIN))!.id, memberId, true);
  });

  it("is signed out and cannot sign in until it is unblocked", async () => {
    expect(await isSignedIn(memberCookie)).toBe(false);
    const response = await signIn(MEMBER);
    expect(await refusal(response)).toEqual([403, "ACCOUNT_BLOCKED"]);
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(
      await getDb().select().from(session).where(eq(session.userId, memberId)),
    ).toEqual([]);

    await setBlocked((await find(ADMIN))!.id, memberId, false);
    expect((await signIn(MEMBER)).status).toBe(200);
  });

  it("does not say so without the right password", async () => {
    const response = await signIn(MEMBER, "a-wrong-test-password");
    expect(await refusal(response)).toEqual([401, "INVALID_EMAIL_OR_PASSWORD"]);
  });
});

it("keeps out who signs in while being blocked", async () => {
  const adminId = (await find(ADMIN))!.id;
  for (let round = 0; round < 5; round++) {
    await Promise.all([signIn(MEMBER), setBlocked(adminId, memberId, true)]);
    expect(
      await getDb().select().from(session).where(eq(session.userId, memberId)),
    ).toEqual([]);
    await setBlocked(adminId, memberId, false);
  }
});
