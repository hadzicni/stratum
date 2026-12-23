import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";

import { getDb } from "@/db";
import * as authSchema from "@/db/auth-schema";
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
