import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { session, user } from "@/db/schema";

import { createAccount, getAuth } from "./auth";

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
  it("is closed in the app", async () => {
    const response = await post("/sign-up/email", account);
    expect(response.status).toBe(400);
    expect(await getDb().select().from(user)).toEqual([]);
  });

  it("creates an account without a session through the script", async () => {
    await createAccount(account);
    expect(await getDb().select().from(user)).toHaveLength(1);
    expect(await getDb().select().from(session)).toEqual([]);
  });

  it("rejects an email that is already in use, ignoring case", async () => {
    await createAccount(account);
    await expect(
      createAccount({ ...account, email: "USER@example.com" }),
    ).rejects.toThrow("already exists");
  });

  it("rejects short passwords", async () => {
    await expect(
      createAccount({ ...account, password: "short" }),
    ).rejects.toThrow();
  });
});

describe("sign-in", () => {
  beforeEach(async () => {
    await createAccount(account);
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
