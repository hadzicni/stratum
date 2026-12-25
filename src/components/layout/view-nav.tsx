"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  CalendarDaysIcon,
  CheckCheckIcon,
  SearchIcon,
  SquareKanbanIcon,
  TargetIcon,
} from "lucide-react";

import {
  CommandMenuHint,
  useOpenOnClick,
} from "@/components/commands/command-menu";
import { SidebarLink } from "@/components/layout/sidebar-link";
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useFoldedGroup } from "@/hooks/use-folded-group";
import { isCalendar } from "@/lib/dates/calendar";

const views = [
  { href: "/search", label: "Search", icon: SearchIcon },
  { href: "/board", label: "Board", icon: SquareKanbanIcon },
  { href: "/week", label: "Calendar", icon: CalendarDaysIcon },
  { href: "/completed", label: "Completed", icon: CheckCheckIcon },
  { href: "/projects", label: "Projects", icon: TargetIcon },
] as const;

export function ViewNav({ children }: { children: ReactNode }) {
  return <ViewLinks pathname={usePathname()}>{children}</ViewLinks>;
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
  const { open, isMobile } = useSidebar();
  const { folded: projectsFolded } = useFoldedGroup("Projects");
  const showsProjects = (open || isMobile) && !projectsFolded;
  const searchProps = {
    className:
      "mb-3 border border-sidebar-border bg-card/60 text-muted-foreground hover:bg-card",
    hint: <CommandMenuHint />,
    ...openMenu,
  };
  return (
    <SidebarGroup aria-label="Views">
      <SidebarMenu>
        {views.map(({ href, label, icon: Icon }) => (
          <SidebarMenuItem key={href}>
            <SidebarLink
              href={href}
              // A project has its own link, unless that is folded or only the icons are there.
              current={
                href === "/week"
                  ? isCalendar(pathname)
                  : href === "/projects" && showsProjects
                    ? pathname === href
                    : `${pathname}/`.startsWith(`${href}/`)
              }
              icon={<Icon />}
              tooltip={label}
              {...(href === "/search" && searchProps)}
            >
              {label}
            </SidebarLink>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
      {children}
    </SidebarGroup>
  );
}
