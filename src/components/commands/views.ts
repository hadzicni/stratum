import {
  CalendarDaysIcon,
  CalendarIcon,
  CalendarRangeIcon,
  CheckCheckIcon,
  CircleUserIcon,
  LayersIcon,
  SettingsIcon,
  ShieldIcon,
  SquareKanbanIcon,
  TargetIcon,
  ScrollTextIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";

/** What the command menu leads to. */
export const VIEWS = [
  { href: "/board", name: "Board", icon: SquareKanbanIcon },
  { href: "/week", name: "Week", icon: CalendarRangeIcon },
  { href: "/week/review", name: "Review of the week", icon: LayersIcon },
  { href: "/month", name: "Month", icon: CalendarDaysIcon },
  { href: "/year", name: "Year", icon: CalendarIcon },
  { href: "/completed", name: "Completed", icon: CheckCheckIcon },
  { href: "/projects", name: "Projects", icon: TargetIcon },
  { href: "/trash", name: "Trash", icon: Trash2Icon },
  { href: "/profile", name: "Profile", icon: CircleUserIcon },
  { href: "/settings", name: "Settings", icon: SettingsIcon },
] as const;

export const ADMIN_VIEWS = [
  { href: "/admin", name: "Admin", icon: ShieldIcon },
  { href: "/admin/accounts", name: "Accounts", icon: UsersIcon },
  { href: "/admin/log", name: "Admin log", icon: ScrollTextIcon },
] as const;

export type View = (typeof VIEWS)[number] | (typeof ADMIN_VIEWS)[number];
