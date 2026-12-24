import { SignOutButton } from "@/components/sign-out-button";
import { sidebarItemClass } from "@/components/sidebar-link";
import { ViewLink } from "@/components/view-link";
import { requireUser } from "@/lib/session";
import { getInitial } from "@/lib/user-name";
import { cn } from "@/lib/utils";

export async function UserMenu() {
  const user = await requireUser();

  return (
    <>
      <ViewLink
        href="/settings"
        className={cn(sidebarItemClass, "w-auto flex-1")}
      >
        <span
          aria-hidden="true"
          className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground text-xs font-semibold text-background"
        >
          {getInitial(user.name)}
        </span>
        <span className="truncate">
          {user.name}
          <span className="sr-only">, settings</span>
        </span>
      </ViewLink>
      <SignOutButton />
    </>
  );
}
