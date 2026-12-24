import { cache } from "react";
import { io } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/lib/auth";

export type CurrentUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  sessionId: string;
};

/** Returns the signed-in user, if there is one. */
export const getUser = cache(async (): Promise<CurrentUser | null> => {
  const requestHeaders = await headers();
  // Checking the session expiry reads the current time.
  await io();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) {
    return null;
  }
  const { id, name: firstName, lastName, email } = session.user;
  return { id, firstName, lastName, email, sessionId: session.session.id };
});

/** Returns the signed-in user, or redirects to the login page. */
export async function requireUser(): Promise<CurrentUser> {
  return (await getUser()) ?? redirect("/login");
}
