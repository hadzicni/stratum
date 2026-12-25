"use server";

import { refresh } from "next/cache";

import { setSignUpOpen } from "@/db/server-settings";
import { requireAdmin } from "@/lib/session";

/** Lets anyone who can reach the app create an account, or only the admins. */
export async function setSignUpOpenAction(open: boolean): Promise<void> {
  await requireAdmin();
  if (typeof open !== "boolean") {
    throw new Error("Invalid setting.");
  }
  await setSignUpOpen(open);
  refresh();
}
