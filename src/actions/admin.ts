"use server";

import { refresh } from "next/cache";

import { removeAdmin, setBlocked, signOutAccount } from "@/db/admin/accounts";
import { saveLegalText } from "@/db/admin/legal-texts";
import { setSignUpOpen } from "@/db/admin/server-settings";
import { requireAdmin } from "@/lib/auth/session";
import { parsePageContent } from "@/lib/editor/content";
import { isId } from "@/lib/id";
import { hasOpenPoints, isLegalKind } from "@/lib/legal/legal";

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

/**
 * Publishes a legal text for everyone, or takes it away without one. The browser has read
 * the Markdown, which could keep the server busy.
 */
export async function saveLegalTextAction(
  kind: string,
  json: string | null,
): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  if (!isLegalKind(kind)) {
    throw new Error("Invalid text.");
  }
  const parsed = json === null ? null : parsePageContent(json);
  if (parsed) {
    if ("error" in parsed) {
      return parsed;
    }
    if (!parsed.text.trim()) {
      return { error: "Write something first." };
    }
    if (hasOpenPoints(parsed.text)) {
      return { error: "Replace everything that is marked with TODO first." };
    }
  }
  await saveLegalText(admin.id, kind, parsed && parsed.content);
  refresh();
  return {};
}
