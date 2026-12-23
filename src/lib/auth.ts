import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";

// Relative imports with extensions let Node.js run scripts/create-user.ts.
import * as authSchema from "../db/auth-schema.ts";
import { getDb } from "../db/index.ts";

function createAuth({ allowSignUp }: { allowSignUp: boolean }) {
  return betterAuth({
    database: drizzleAdapter(getDb(), { provider: "pg", schema: authSchema }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: !allowSignUp,
      autoSignIn: false,
      minPasswordLength: 12,
    },
    advanced: { database: { generateId: "uuid" } },
    // Must stay the last plugin.
    plugins: [nextCookies()],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

// Created on first use because `next build` runs without secrets.
export function getAuth() {
  auth ??= createAuth({ allowSignUp: false });
  return auth;
}

/**
 * Creates an account. Sign-up is closed in the app, so this is only meant for
 * scripts/create-user.ts.
 */
export async function createAccount(account: {
  name: string;
  email: string;
  password: string;
}): Promise<void> {
  // Better Auth reports success for existing emails to not reveal them.
  const existing = await getDb()
    .select({ id: authSchema.user.id })
    .from(authSchema.user)
    .where(eq(authSchema.user.email, account.email.toLowerCase()));
  if (existing.length > 0) {
    throw new Error("An account with this email already exists.");
  }
  await createAuth({ allowSignUp: true }).api.signUpEmail({ body: account });
}
