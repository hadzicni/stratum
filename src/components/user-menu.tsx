import Link from "next/link";

import { SignOutButton } from "@/components/sign-out-button";
import { requireUser } from "@/lib/session";

export async function UserMenu() {
  const user = await requireUser();

  return (
    <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
      <Link
        href="/account"
        aria-label={`${user.name}, account`}
        className="truncate rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {user.name}
      </Link>
      <SignOutButton />
    </div>
  );
}
