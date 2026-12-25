import { cache } from "react";
import { io } from "next/cache";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { getAuth } from "@/lib/auth/auth";

export type CurrentUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  isAdmin: boolean;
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
  const { id, name: firstName, lastName, email, isAdmin } = session.user;
  return {
    id,
    firstName,
    lastName,
    email,
    isAdmin: isAdmin === true,
    sessionId: session.session.id,
  };
});

/** Returns the signed-in user, or redirects to the login page. */
export async function requireUser(): Promise<CurrentUser> {
  return (await getUser()) ?? redirect("/login");
}

/** Returns the signed-in user if they are an admin. For others, there is nothing here. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  return user.isAdmin ? user : notFound();
}
