import { drizzleAdapter } from "better-auth/adapters/drizzle";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from "better-auth/api";
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";

import { getDb } from "@/db";
import { isLastAdmin, makeFirstAdmin } from "@/db/account";
import * as authSchema from "@/db/auth-schema";
import { isSignUpOpen } from "@/db/server-settings";
import { createFirstStatus } from "@/db/statuses";
import { birthDateSchema } from "@/lib/birth-date";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { SESSION_DAYS } from "@/lib/session-days";

const refusePassword = () =>
  APIError.from("BAD_REQUEST", {
    code: "INVALID_PASSWORD",
    message: "Invalid password",
  });

/**
 * Better Auth changes the email without a password, and says that it did when it did not
 * because someone else has it.
 */
async function checkEmailChange(
  ctx: Parameters<typeof getSessionFromCtx>[0],
): Promise<void> {
  const session = await getSessionFromCtx(ctx);
  if (!session) {
    // Refused by the route itself.
    return;
  }
  const { internalAdapter, password } = ctx.context;
  const { password: given, newEmail } = ctx.body ?? {};
  const account = await internalAdapter.findCredentialAccount(session.user.id);
  if (
    typeof given !== "string" ||
    !account?.password ||
    !(await password.verify({ hash: account.password, password: given }))
  ) {
    throw refusePassword();
  }
  const found =
    typeof newEmail === "string" &&
    (await internalAdapter.findUserByEmail(newEmail.toLowerCase()));
  if (found && found.user.id !== session.user.id) {
    throw APIError.from("UNPROCESSABLE_ENTITY", {
      code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
      message: "User already exists. Use another email.",
    });
  }
}

function createAuth() {
  return betterAuth({
    database: drizzleAdapter(getDb(), { provider: "pg", schema: authSchema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
    },
    user: {
      // Better Auth insists on one name, which is the first one here.
      fields: { name: "firstName" },
      additionalFields: {
        lastName: { type: "string", required: true },
        birthDate: {
          type: "string",
          required: false,
          // Not needed with every request.
          returned: false,
          validator: { input: birthDateSchema },
        },
        // Nobody can send it along, neither when registering nor later.
        isAdmin: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
      },
      deleteUser: {
        enabled: true,
        beforeDelete: async ({ id }) => {
          if (await isLastAdmin(id)) {
            throw APIError.from("BAD_REQUEST", {
              code: "LAST_ADMIN",
              message: "The only admin cannot leave others behind",
            });
          }
        },
      },
      // Nothing sends emails, so the new one cannot be verified.
      changeEmail: { enabled: true, updateEmailWithoutVerification: true },
    },
    databaseHooks: {
      user: {
        create: {
          after: async ({ id }) => {
            await createFirstStatus(id);
            await makeFirstAdmin(id);
          },
        },
      },
    },
    session: {
      // For who stays signed in. Otherwise, a session ends after a day at the latest.
      expiresIn: SESSION_DAYS * 24 * 60 * 60,
      // Often enough to say on which day a device was used last.
      updateAge: 60 * 60,
    },
    // Nothing uses them: one tells whether a password is right, without the limit below,
    // and the other gives away the tokens of all sessions.
    disabledPaths: ["/verify-password", "/list-sessions"],
    rateLimit: {
      // Also takes a password, but is not limited like the others by default.
      customRules: { "/delete-user": { window: 10, max: 3 } },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // Not a setting of Better Auth, which would only read it when the server starts.
        if (ctx.path === "/sign-up/email" && !(await isSignUpOpen())) {
          throw APIError.from("BAD_REQUEST", {
            code: "EMAIL_PASSWORD_SIGN_UP_DISABLED",
            message: "Registration is closed",
          });
        }
        // Without a password, someone at an open browser could delete everything
        // or take the account over.
        if (ctx.path === "/delete-user" && !ctx.body?.password) {
          throw refusePassword();
        }
        if (ctx.path === "/change-email") {
          await checkEmailChange(ctx);
        }
      }),
    },
    logger: {
      log: (level, message, ...values) =>
        console[level](`Auth: ${message}`, ...values),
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
