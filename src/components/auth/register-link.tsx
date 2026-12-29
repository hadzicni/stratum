import Link from "next/link";
import { connection } from "next/server";

import { hasAccounts, isSignUpOpen } from "@/db/admin/server-settings";

export async function RegisterLink() {
  // Reads the setting when the page is requested, not when it is built.
  await connection();
  const [isOpen, isNew] = await Promise.all([
    isSignUpOpen(),
    hasAccounts().then((found) => !found),
  ]);
  if (!isOpen) {
    return null;
  }

  return (
    <p className="mt-7 text-center text-muted-foreground [--step:7]">
      {isNew ? "Nobody has an account here yet." : "No account yet?"}{" "}
      <Link
        href="/register"
        className="rounded-sm font-medium text-primary underline underline-offset-4"
      >
        {isNew ? "Create the first one" : "Create one"}
      </Link>
    </p>
  );
}
