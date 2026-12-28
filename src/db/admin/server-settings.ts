import { sql } from "drizzle-orm";

import { getDb } from "@/db";
import { logAdminAction } from "@/db/admin/admin-log";
import { serverSettings, user } from "@/db/schema";

/**
 * Whether accounts can be created. That is up to the admins, and always possible as long
 * as there is no account, whose user becomes the first of them.
 */
export async function isSignUpOpen(): Promise<boolean> {
  const { rows } = await getDb().execute<{ open: boolean }>(
    sql`select exists (select from ${serverSettings} where ${serverSettings.signUpOpen})
      or not exists (select from ${user}) as open`,
  );
  return rows[0].open;
}

/** Whether someone uses this server already. The first account becomes the admin. */
export async function hasAccounts(): Promise<boolean> {
  const { rows } = await getDb().execute<{ found: boolean }>(
    sql`select exists (select from ${user}) as found`,
  );
  return rows[0].found;
}

export async function setSignUpOpen(
  adminId: string | null,
  signUpOpen: boolean,
): Promise<void> {
  await getDb().transaction(async (tx) => {
    await tx
      .insert(serverSettings)
      .values({ signUpOpen })
      .onConflictDoUpdate({ target: serverSettings.id, set: { signUpOpen } });
    await logAdminAction(tx, {
      action: signUpOpen ? "sign-up-opened" : "sign-up-closed",
      adminId,
    });
  });
}
