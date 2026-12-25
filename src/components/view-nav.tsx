"use client";

import { usePathname } from "next/navigation";
import {
  CalendarDaysIcon,
  CalendarRangeIcon,
  CheckCheckIcon,
  SearchIcon,
  SquareKanbanIcon,
} from "lucide-react";

import {
  CommandMenuHint,
  useCommandMenu,
  useOpenOnClick,
} from "@/components/command-menu";
import { SidebarLink } from "@/components/sidebar-link";
import { useShortcut } from "@/lib/use-shortcut";

const views = [
  { href: "/search", label: "Search", icon: SearchIcon },
  { href: "/board", label: "Board", icon: SquareKanbanIcon },
  { href: "/week", label: "Week", icon: CalendarRangeIcon },
  { href: "/month", label: "Month", icon: CalendarDaysIcon },
  { href: "/completed", label: "Completed", icon: CheckCheckIcon },
] as const;

export function ViewNav() {
  const pathname = usePathname();
  const { setOpen } = useCommandMenu();

  useShortcut("/", () => {
    // These move the focus to their own field instead.
    if (pathname !== "/search" && pathname !== "/admin/accounts") {
      setOpen(true);
    }
  });

  return <ViewLinks pathname={pathname} />;
}

/** The links without a current page, for while the path is not known yet. */
export function ViewLinks({ pathname }: { pathname?: string }) {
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
          // The review belongs to the week.
          current={`${pathname}/`.startsWith(`${href}/`)}
          icon={<Icon />}
          {...(href === "/search" && searchProps)}
        >
          {label}
        </SidebarLink>
      ))}
    </nav>
  );
}
