import { SignOutButton } from "@/components/sign-out-button";
import { requireUser } from "@/lib/session";

export async function UserMenu() {
  const user = await requireUser();

  return (
    <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
      <span className="truncate">{user.name}</span>
      <SignOutButton />
    </div>
  );
}
