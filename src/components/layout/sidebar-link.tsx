import type { ComponentProps, ReactNode } from "react";
import { Collapsible } from "@base-ui/react/collapsible";

import { ViewLink } from "@/components/shared/view-link";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

/** Only its name stands out. */
const unmarkedClass = "aria-[current=page]:not-hover:bg-transparent";

/** Looks like a link next to it, but folds what is below it. */
export const SidebarFolder = ({
  current,
  marked = current,
  icon,
  className,
  children,
}: {
  current: boolean;
  marked?: boolean;
  icon: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <SidebarMenuButton
    // Firefox does not let a button start dragging what is around it.
    render={<Collapsible.Trigger nativeButton={false} render={<div />} />}
    isActive={current}
    className={cn(
      "select-none",
      current && !marked && unmarkedClass,
      className,
    )}
  >
    {icon}
    <span className="truncate">{children}</span>
  </SidebarMenuButton>
);

/** A link in the sidebar that is marked while its page is open. */
export function SidebarLink({
  current,
  marked = current,
  icon,
  hint,
  tooltip,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof ViewLink>, "children" | "className"> & {
  current: boolean;
  /** Unset where another link to the same page is marked already. */
  marked?: boolean;
  icon?: ReactNode;
  hint?: ReactNode;
  /** For what stays in the sidebar while it is collapsed. */
  tooltip?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <SidebarMenuButton
      render={<ViewLink {...props} />}
      isActive={current}
      tooltip={tooltip}
      className={cn(current && !marked && unmarkedClass, className)}
    >
      {icon}
      <span className="truncate">{children}</span>
      {hint}
    </SidebarMenuButton>
  );
}
