import type { ComponentProps, ReactNode } from "react";

import { ViewLink } from "@/components/view-link";
import { cn } from "@/lib/utils";

export const sidebarItemClass =
  "flex h-8 w-full min-w-0 items-center gap-2.5 rounded-lg px-2 text-left text-base transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground pointer-coarse:h-10 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

/** A link in the sidebar that is marked while its page is open. */
export function SidebarLink({
  current,
  icon,
  hint,
  mark = "current",
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof ViewLink>, "children"> & {
  current: boolean;
  icon?: ReactNode;
  hint?: ReactNode;
  /** The name of the mark that glides here. Two at once need different ones. */
  mark?: string;
  children: ReactNode;
}) {
  return (
    <ViewLink
      aria-current={current ? "page" : undefined}
      className={cn(
        sidebarItemClass,
        "relative aria-[current=page]:bg-transparent aria-[current=page]:font-medium aria-[current=page]:text-sidebar-primary aria-[current=page]:[&_svg]:text-sidebar-primary",
        className,
      )}
      {...props}
    >
      {current && (
        <span
          aria-hidden="true"
          data-glide={mark}
          className="absolute inset-0 -z-10 rounded-lg bg-card shadow-[0_1px_2px_rgb(26_45_66/0.1)]"
        />
      )}
      {icon}
      <span className="truncate">{children}</span>
      {hint}
    </ViewLink>
  );
}
