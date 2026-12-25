"use client";

import type { ReactNode } from "react";
import {
  CalendarDaysIcon,
  CalendarIcon,
  CalendarRangeIcon,
  CheckCheckIcon,
  SearchIcon,
  SquareKanbanIcon,
  TargetIcon,
} from "lucide-react";

import {
  CommandMenuHint,
  useCommandMenu,
  useOpenOnClick,
} from "@/components/command-menu";
import { SidebarLink } from "@/components/sidebar-link";
import { useCurrentPath } from "@/lib/current-path";
import { useShortcut } from "@/lib/use-shortcut";

const views = [
  { href: "/search", label: "Search", icon: SearchIcon },
  { href: "/board", label: "Board", icon: SquareKanbanIcon },
  { href: "/week", label: "Week", icon: CalendarRangeIcon },
  { href: "/month", label: "Month", icon: CalendarDaysIcon },
  { href: "/year", label: "Year", icon: CalendarIcon },
  { href: "/completed", label: "Completed", icon: CheckCheckIcon },
  { href: "/projects", label: "Projects", icon: TargetIcon },
] as const;

export function ViewNav({ children }: { children: ReactNode }) {
  const pathname = useCurrentPath();
  const { setOpen } = useCommandMenu();

  useShortcut("/", () => {
    // These move the focus to their own field instead.
    if (pathname !== "/search" && pathname !== "/admin/accounts") {
      setOpen(true);
    }
  });

  return <ViewLinks pathname={pathname}>{children}</ViewLinks>;
}

/** The links without a current page, for while the path is not known yet. */
export function ViewLinks({
  pathname,
  children,
}: {
  pathname?: string;
  /** The projects, below their link. */
  children?: ReactNode;
}) {
  const openMenu = useOpenOnClick();
  const searchProps = {
    className:
      "mb-3 border border-sidebar-border bg-card/60 text-muted-foreground hover:bg-card",
    hint: <CommandMenuHint />,
    ...openMenu,
  };
  return (
    <nav aria-label="Views" className="space-y-px">
      {views.map(({ href, label, icon: Icon }) => (
        <SidebarLink
          key={href}
          href={href}
          // The review belongs to the week. A project has its own link.
          current={
            href === "/projects"
              ? pathname === href
              : `${pathname}/`.startsWith(`${href}/`)
          }
          icon={<Icon />}
          {...(href === "/search" && searchProps)}
        >
          {label}
        </SidebarLink>
      ))}
      {children}
    </nav>
  );
}
