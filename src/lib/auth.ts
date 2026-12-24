import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";

import { getDb } from "@/db";
import * as authSchema from "@/db/auth-schema";
import { createFirstStatus } from "@/db/statuses";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { isSignUpEnabled } from "@/lib/sign-up";

function createAuth() {
  return betterAuth({
    database: drizzleAdapter(getDb(), { provider: "pg", schema: authSchema }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: !isSignUpEnabled(),
      minPasswordLength: MIN_PASSWORD_LENGTH,
    },
    user: { deleteUser: { enabled: true } },
    databaseHooks: {
      user: { create: { after: ({ id }) => createFirstStatus(id) } },
    },
    // Often enough to say on which day a device was used last.
    session: { updateAge: 60 * 60 },
    // Nothing uses them: one tells whether a password is right, without the limit below,
    // and the other gives away the tokens of all sessions.
    disabledPaths: ["/verify-password", "/list-sessions"],
    rateLimit: {
      // Also takes a password, but is not limited like the others by default.
      customRules: { "/delete-user": { window: 10, max: 3 } },
    },
    hooks: {
      // Without a password, someone at an open browser could delete everything.
      before: createAuthMiddleware(async ({ path, body }) => {
        if (path === "/delete-user" && !body?.password) {
          throw APIError.from("BAD_REQUEST", {
            code: "INVALID_PASSWORD",
            message: "Invalid password",
          });
        }
      }),
    },
    advanced: { database: { generateId: "uuid" } },
    // Must stay the last plugin.
    plugins: [nextCookies()],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

// Created on first use because `next build` runs without secrets.
export function getAuth() {
  auth ??= createAuth();
  return auth;
}
