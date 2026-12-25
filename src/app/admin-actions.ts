"use server";

import { refresh } from "next/cache";

import { removeAdmin, setBlocked, signOutAccount } from "@/db/accounts";
import { setSignUpOpen } from "@/db/server-settings";
import { requireAdmin } from "@/lib/session";
import { isId } from "@/lib/task-input";

/** Lets anyone who can reach the app create an account, or only the admins. */
export async function setSignUpOpenAction(open: boolean): Promise<void> {
  const admin = await requireAdmin();
  if (typeof open !== "boolean") {
    throw new Error("Invalid setting.");
  }
  await setSignUpOpen(admin.id, open);
  refresh();
}

// What needs the password of the admin is in `adminRoutes()`, which is rate limited.

/** Keeps someone from signing in, or lets them again. */
export async function setBlockedAction(
  id: string,
  blocked: boolean,
): Promise<void> {
  const admin = await requireAdmin();
  if (!isId(id) || typeof blocked !== "boolean") {
    throw new Error("Invalid account.");
  }
  assertChanged(await setBlocked(admin.id, id, blocked));
}

/** Ends all sessions of someone. */
export async function signOutAccountAction(id: string): Promise<void> {
  const admin = await requireAdmin();
  if (!isId(id)) {
    throw new Error("Invalid account.");
  }
  assertChanged(await signOutAccount(admin.id, id));
}

export async function removeAdminAction(id: string): Promise<void> {
  const admin = await requireAdmin();
  if (!isId(id)) {
    throw new Error("Invalid account.");
  }
  assertChanged(await removeAdmin(admin.id, id));
}

function assertChanged(changed: boolean): void {
  if (!changed) {
    throw new Error("The account cannot be changed.");
  }
  refresh();
}
