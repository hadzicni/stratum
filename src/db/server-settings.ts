import { sql } from "drizzle-orm";

import { getDb } from "@/db";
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

export async function setSignUpOpen(signUpOpen: boolean): Promise<void> {
  await getDb()
    .insert(serverSettings)
    .values({ signUpOpen })
    .onConflictDoUpdate({ target: serverSettings.id, set: { signUpOpen } });
}
