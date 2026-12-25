"use client";

import type { ComponentProps } from "react";
import { usePathname } from "next/navigation";
import { SettingsIcon, ShieldIcon } from "lucide-react";

import { Avatar } from "@/components/avatar";
import { sidebarItemClass } from "@/components/sidebar-link";
import { buttonVariants } from "@/components/ui/button";
import { ViewLink } from "@/components/view-link";
import { getInitial } from "@/lib/user-name";
import { cn } from "@/lib/utils";

const currentClass =
  "aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-[0_1px_2px_rgb(26_45_66/0.1)]";

/** Leads to what belongs to the user, and next to it to what belongs to the device. */
export function UserNav(props: {
  name: string;
  pictureId: string | null;
  isAdmin: boolean;
}) {
  return <UserLinks {...props} pathname={usePathname()} />;
}

/** The links without a name and a current view, for while they are not known yet. */
export function UserLinks({
  name,
  pictureId = null,
  isAdmin = false,
  pathname,
}: {
  name?: string;
  pictureId?: string | null;
  isAdmin?: boolean;
  pathname?: string;
}) {
  const getCurrent = (href: string): ComponentProps<"a">["aria-current"] =>
    pathname === href ? "page" : undefined;
  return (
    <>
      {name === undefined ? (
        <div className="flex-1" />
      ) : (
        <ViewLink
          href="/profile"
          aria-current={getCurrent("/profile")}
          className={cn(sidebarItemClass, "w-auto flex-1", currentClass)}
        >
          <Avatar pictureId={pictureId} className="size-5 text-xs">
            {getInitial(name)}
          </Avatar>
          <span className="truncate">
            {name}
            <span className="sr-only">, profile</span>
          </span>
        </ViewLink>
      )}
      {isAdmin && (
        <ViewLink
          href="/admin"
          aria-label="Admin"
          title="Admin"
          // The accounts and the log belong to it.
          aria-current={getCurrent(
            pathname?.startsWith("/admin/") ? pathname : "/admin",
          )}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon-sm" }),
            currentClass,
          )}
        >
          <ShieldIcon />
        </ViewLink>
      )}
      <ViewLink
        href="/settings"
        aria-label="Settings"
        title="Settings"
        aria-current={getCurrent("/settings")}
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon-sm" }),
          currentClass,
        )}
      >
        <SettingsIcon />
      </ViewLink>
    </>
  );
}
