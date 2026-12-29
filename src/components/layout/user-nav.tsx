"use client";

import { usePathname } from "next/navigation";
import { LogOutIcon, SettingsIcon, ShieldIcon, Trash2Icon } from "lucide-react";

import { Avatar } from "@/components/account/avatar";
import { SidebarLink } from "@/components/layout/sidebar-link";
import { ViewLink } from "@/components/shared/view-link";
import { buttonVariants } from "@/components/ui/button";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useSignOut } from "@/hooks/use-sign-out";
import { getInitial } from "@/lib/account/user-name";
import { cn } from "@/lib/utils";

/** Leads to the trash, to what belongs to the user and the device, and out of the app. */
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
  const [pending, signOut] = useSignOut();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarLink
          href="/trash"
          current={pathname === "/trash"}
          icon={<Trash2Icon />}
          tooltip="Trash"
        >
          Trash
        </SidebarLink>
      </SidebarMenuItem>
      {isAdmin && (
        <SidebarMenuItem>
          <SidebarLink
            href="/admin"
            // The accounts and the log belong to it.
            current={`${pathname}/`.startsWith("/admin/")}
            icon={<ShieldIcon />}
            tooltip="Admin"
          >
            Admin
          </SidebarLink>
        </SidebarMenuItem>
      )}
      <SidebarMenuItem className="flex items-center gap-1 collapsed:flex-col collapsed:gap-px">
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
            tooltip={name}
            className="w-auto flex-1 collapsed:w-full collapsed:flex-none"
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
            "transition-none aria-[current=page]:bg-card aria-[current=page]:text-foreground",
          )}
        >
          <SettingsIcon />
        </ViewLink>
      </SidebarMenuItem>
      <SidebarMenuItem>
        <SidebarMenuButton
          onClick={signOut}
          disabled={pending}
          tooltip="Sign out"
          className="disabled:text-muted-foreground"
        >
          <LogOutIcon />
          <span className="truncate">Sign out</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
