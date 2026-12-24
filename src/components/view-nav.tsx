"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  CalendarCheckIcon,
  CalendarRangeIcon,
  CheckCheckIcon,
  SearchIcon,
} from "lucide-react";

import { SidebarLink } from "@/components/sidebar-link";
import { useShortcut } from "@/lib/use-shortcut";

const views = [
  { href: "/search", label: "Search", icon: SearchIcon },
  { href: "/", label: "Today", icon: CalendarCheckIcon },
  { href: "/upcoming", label: "Upcoming", icon: CalendarRangeIcon },
  { href: "/completed", label: "Completed", icon: CheckCheckIcon },
] as const;

export function ViewNav() {
  const pathname = usePathname();
  const router = useRouter();

  useShortcut("/", () => {
    // The search page moves the focus to its field instead.
    if (pathname !== "/search") {
      router.push("/search");
    }
  });

  return <ViewLinks pathname={pathname} />;
}

/** The links without a current page, for while the path is not known yet. */
export function ViewLinks({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Views" className="space-y-px">
      {views.map(({ href, label, icon: Icon }) => (
        <SidebarLink
          key={href}
          href={href}
          current={pathname === href}
          icon={<Icon />}
        >
          {label}
        </SidebarLink>
      ))}
    </nav>
  );
}
