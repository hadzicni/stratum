import type { ComponentProps, ReactNode } from "react";
import { Collapsible } from "@base-ui/react/collapsible";

import { SidebarMenuButton } from "@/components/ui/sidebar";
import { ViewLink } from "@/components/view-link";
import { cn } from "@/lib/utils";

/** Looks like a link next to it, but folds what is below it. */
export const SidebarFolder = ({
  current,
  icon,
  className,
  children,
}: {
  current: boolean;
  icon: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <SidebarMenuButton
    // Firefox does not let a button start dragging what is around it.
    render={<Collapsible.Trigger nativeButton={false} render={<div />} />}
    isActive={current}
    className={cn("select-none", className)}
  >
    {icon}
    <span className="truncate">{children}</span>
  </SidebarMenuButton>
);

/** A link in the sidebar that is marked while its page is open. */
export function SidebarLink({
  current,
  icon,
  hint,
  tooltip,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof ViewLink>, "children" | "className"> & {
  current: boolean;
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
      className={className}
    >
      {icon}
      <span className="truncate">{children}</span>
      {hint}
    </SidebarMenuButton>
  );
}
