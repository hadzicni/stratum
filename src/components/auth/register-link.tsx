import Link from "next/link";
import { connection } from "next/server";

import { isSignUpOpen } from "@/db/admin/server-settings";

export async function RegisterLink() {
  // Reads the setting when the page is requested, not when it is built.
  await connection();
  if (!(await isSignUpOpen())) {
    return null;
  }

  return (
    <p className="text-muted-foreground">
      No account yet?{" "}
      <Link
        href="/register"
        className="rounded-sm font-medium text-primary underline underline-offset-4"
      >
        Create one
      </Link>
    </p>
  );
}
