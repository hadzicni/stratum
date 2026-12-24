"use client";

import type { ComponentProps } from "react";
import { usePathname } from "next/navigation";
import { SettingsIcon } from "lucide-react";

import { sidebarItemClass } from "@/components/sidebar-link";
import { buttonVariants } from "@/components/ui/button";
import { ViewLink } from "@/components/view-link";
import { getInitial } from "@/lib/user-name";
import { cn } from "@/lib/utils";

const currentClass =
  "aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-[0_1px_2px_rgb(26_45_66/0.1)]";

/** Leads to what belongs to the user, and next to it to what belongs to the device. */
export function UserNav({ name }: { name: string }) {
  return <UserLinks name={name} pathname={usePathname()} />;
}

/** The links without a name and a current view, for while they are not known yet. */
export function UserLinks({
  name,
  pathname,
}: {
  name?: string;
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
          <span
            aria-hidden="true"
            className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground text-xs font-semibold text-background"
          >
            {getInitial(name)}
          </span>
          <span className="truncate">
            {name}
            <span className="sr-only">, profile</span>
          </span>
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
