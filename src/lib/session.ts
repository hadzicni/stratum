import { cache } from "react";
import { io } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/lib/auth";

export type CurrentUser = { id: string; name: string; email: string };

/** Returns the signed-in user, or redirects to the login page. */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const requestHeaders = await headers();
  // Checking the session expiry reads the current time.
  await io();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) {
    redirect("/login");
  }
  const { id, name, email } = session.user;
  return { id, name, email };
});
