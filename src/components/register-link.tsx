import Link from "next/link";
import { connection } from "next/server";

import { isSignUpEnabled } from "@/lib/sign-up";

export async function RegisterLink() {
  // Reads the setting when the page is requested, not when it is built.
  await connection();
  if (!isSignUpEnabled()) {
    return null;
  }

  return (
    <p className="text-sm text-muted-foreground">
      No account yet?{" "}
      <Link
        href="/register"
        className="text-foreground underline underline-offset-4"
      >
        Create one
      </Link>
    </p>
  );
}
