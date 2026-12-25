import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

import { isSignUpOpen } from "@/db/admin/server-settings";
import { getStartHref, START_COOKIE } from "@/lib/settings";

/**
 * Redirects visitors without a session cookie before anything renders. This is
 * not an access check: requireUser() validates the session. It also leads "/" to
 * the view the user starts with.
 */
export async function proxy(request: NextRequest) {
  const allowed =
    request.nextUrl.pathname === "/register"
      ? await isSignUpOpen()
      : getSessionCookie(request) !== null;
  if (!allowed) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (request.nextUrl.pathname === "/") {
    const start = request.cookies.get(START_COOKIE)?.value;
    return NextResponse.redirect(new URL(getStartHref(start), request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api/auth/|api/health$|login$|privacy$|terms$|_next/|favicon\\.ico$|icon\\.svg$|apple-icon\\.png$).*)",
  ],
};
