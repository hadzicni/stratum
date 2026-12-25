import type { BetterAuthPlugin } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  getSessionFromCtx,
} from "better-auth/api";

import { getDb } from "@/db";
import { logAdminAction } from "@/db/admin-log";
import { deleteAccount, makeAdmin, setPasswordHash } from "@/db/accounts";
import {
  checkPassword,
  refuseEmail,
  refusePassword,
  type AuthContext,
} from "@/lib/auth/auth-checks";
import { isId } from "@/lib/tasks/task-input";
import { parseUserName } from "@/lib/account/user-name";

/** What Better Auth takes when someone signs in, so that everyone added here can. */
const EMAIL_PATTERN =
  /^(?!\.)(?!.*\.\.)[A-Za-z0-9_'+\-.]*[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

const POST = { method: "POST" } as const;

const refuseAccount = () =>
  APIError.from("NOT_FOUND", {
    code: "ACCOUNT_NOT_FOUND",
    message: "Account not found",
  });

/** Returns the ID of the admin who asks. */
async function requireAdminId(ctx: AuthContext): Promise<string> {
  const session = await getSessionFromCtx(ctx);
  if (!session) {
    throw APIError.from("UNAUTHORIZED", {
      code: "UNAUTHORIZED",
      message: "Unauthorized",
    });
  }
  if (session.user.isAdmin !== true) {
    throw refuseAccount();
  }
  return session.user.id;
}

/**
 * Changes an account once the admin has entered their own password. Otherwise, someone at
 * an open browser could take any account over.
 */
async function changeWithPassword(
  ctx: AuthContext,
  change: (adminId: string, id: string) => Promise<boolean>,
) {
  const adminId = await requireAdminId(ctx);
  const { id, password } = ctx.body ?? {};
  await checkPassword(ctx, adminId, password);
  if (!isId(id) || !(await change(adminId, id))) {
    throw refuseAccount();
  }
  return { success: true };
}

/** Returns what is stored for a new password. */
async function hashNewPassword(
  { context: { password } }: AuthContext,
  value: unknown,
): Promise<string> {
  if (typeof value !== "string") {
    throw refusePassword();
  }
  const { minPasswordLength, maxPasswordLength } = password.config;
  if (value.length < minPasswordLength) {
    throw APIError.from("BAD_REQUEST", {
      code: "PASSWORD_TOO_SHORT",
      message: "Password too short",
    });
  }
  if (value.length > maxPasswordLength) {
    throw APIError.from("BAD_REQUEST", {
      code: "PASSWORD_TOO_LONG",
      message: "Password too long",
    });
  }
  return password.hash(value);
}

/**
 * What admins do with accounts and takes a password. It is here and not in Server Actions
 * because only the routes of Better Auth are rate limited.
 */
export const adminRoutes = () =>
  ({
    id: "stratum-admin",
    rateLimit: [
      {
        pathMatcher: (path) => path.startsWith("/admin/"),
        window: 10,
        max: 3,
      },
    ],
    endpoints: {
      /** Adds an account, also while registration is closed. */
      createAccount: createAuthEndpoint(
        "/admin/create-account",
        POST,
        async (ctx) => {
          const adminId = await requireAdminId(ctx);
          const { internalAdapter } = ctx.context;
          const body = ctx.body ?? {};
          const firstName = parseUserName(body.firstName);
          const lastName = parseUserName(body.lastName);
          if (!firstName || !lastName) {
            throw APIError.from("BAD_REQUEST", {
              code: "INVALID_NAME",
              message: "Invalid name",
            });
          }
          if (
            typeof body.email !== "string" ||
            !EMAIL_PATTERN.test(body.email)
          ) {
            throw APIError.from("BAD_REQUEST", {
              code: "INVALID_EMAIL",
              message: "Invalid email",
            });
          }
          const email = body.email.toLowerCase();
          const hash = await hashNewPassword(ctx, body.newPassword);
          if (await internalAdapter.findUserByEmail(email)) {
            throw refuseEmail();
          }
          const { id } = await internalAdapter.createUser(
            { email, name: firstName, lastName, emailVerified: false },
            { method: "email-password" },
          );
          await internalAdapter.linkAccount({
            userId: id,
            providerId: "credential",
            accountId: id,
            password: hash,
          });
          await logAdminAction(getDb(), {
            action: "account-added",
            adminId,
            userId: id,
          });
          return { success: true };
        },
      ),
      setAccountPassword: createAuthEndpoint(
        "/admin/set-password",
        POST,
        (ctx) =>
          changeWithPassword(ctx, async (adminId, id) =>
            setPasswordHash(
              adminId,
              id,
              await hashNewPassword(ctx, ctx.body.newPassword),
            ),
          ),
      ),
      deleteAccount: createAuthEndpoint("/admin/delete-account", POST, (ctx) =>
        changeWithPassword(ctx, deleteAccount),
      ),
      makeAdmin: createAuthEndpoint("/admin/make-admin", POST, (ctx) =>
        changeWithPassword(ctx, makeAdmin),
      ),
    },
  }) satisfies BetterAuthPlugin;
