import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

import { isSignUpEnabled } from "@/lib/sign-up";

/**
 * Redirects visitors without a session cookie before anything renders. This is
 * not an access check: requireUser() validates the session.
 */
export function proxy(request: NextRequest) {
  const allowed =
    request.nextUrl.pathname === "/register"
      ? isSignUpEnabled()
      : getSessionCookie(request) !== null;
  if (!allowed) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api/auth/|api/health$|login$|_next/|favicon\\.ico$|icon\\.svg$|apple-icon\\.png$).*)",
  ],
};
