"use client";

import { SettingsIcon, ShieldIcon, Trash2Icon } from "lucide-react";

import { Avatar } from "@/components/avatar";
import { SidebarLink } from "@/components/sidebar-link";
import { buttonVariants } from "@/components/ui/button";
import { ViewLink } from "@/components/view-link";
import { useCurrentPath } from "@/lib/current-path";
import { getInitial } from "@/lib/user-name";
import { cn } from "@/lib/utils";

/** Leads to the trash, to what belongs to the user and to what belongs to the device. */
export function UserNav(props: {
  name: string;
  pictureId: string | null;
  isAdmin: boolean;
}) {
  return <UserLinks {...props} pathname={useCurrentPath()} />;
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
  return (
    <>
      <SidebarLink
        href="/trash"
        current={pathname === "/trash"}
        icon={<Trash2Icon />}
      >
        Trash
      </SidebarLink>
      {isAdmin && (
        <SidebarLink
          href="/admin"
          // The accounts and the log belong to it.
          current={`${pathname}/`.startsWith("/admin/")}
          icon={<ShieldIcon />}
        >
          Admin
        </SidebarLink>
      )}
      <div className="flex items-center gap-1">
        {name === undefined ? (
          <div className="flex-1" />
        ) : (
          <SidebarLink
            href="/profile"
            current={pathname === "/profile"}
            icon={
              <Avatar pictureId={pictureId} className="-ml-0.5 size-5 text-xs">
                {getInitial(name)}
              </Avatar>
            }
            className="w-auto flex-1"
          >
            {name}
            <span className="sr-only">, profile</span>
          </SidebarLink>
        )}
        <ViewLink
          href="/settings"
          aria-label="Settings"
          title="Settings"
          aria-current={pathname === "/settings" ? "page" : undefined}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon-sm" }),
            "aria-[current=page]:bg-card aria-[current=page]:text-foreground",
          )}
        >
          <SettingsIcon />
        </ViewLink>
      </div>
    </>
  );
}
