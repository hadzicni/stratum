import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { getDb } from "@/db";
import { user } from "@/db/schema";

import { getAuth } from "./auth";

const ORIGIN = "http://localhost:3000";
const account = {
  name: "User",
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
});

afterAll(async () => {
  await getDb().$client.end();
});

describe("sign-up", () => {
  it("creates an account and starts a session", async () => {
    const response = await post("/sign-up/email", account);
    expect(response.status).toBe(200);
    const current = await getSession(toCookieHeader(response));
    expect(current?.user).toMatchObject({
      name: account.name,
      email: account.email,
    });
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
  ])("rejects invalid input %#", async (input, code) => {
    const response = await post("/sign-up/email", input);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code });
    expect(await getDb().select().from(user)).toEqual([]);
  });
});

describe("disabled sign-up", () => {
  it("rejects new accounts but keeps sign-in working", async () => {
    await post("/sign-up/email", account);
    vi.stubEnv("DISABLE_SIGN_UP", "true");
    vi.resetModules();
    const { getAuth: getClosedAuth } = await import("./auth");
    const send = (path: string, body: object) =>
      getClosedAuth().handler(
        new Request(`${ORIGIN}/api/auth${path}`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: ORIGIN },
          body: JSON.stringify(body),
        }),
      );

    const signUp = await send("/sign-up/email", {
      ...account,
      email: "new@example.com",
    });
    expect(signUp.status).toBe(400);
    expect(await getDb().select().from(user)).toHaveLength(1);
    expect((await send("/sign-in/email", account)).status).toBe(200);
    vi.unstubAllEnvs();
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
