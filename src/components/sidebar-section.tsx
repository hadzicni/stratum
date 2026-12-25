"use client";

import { useId, useState, type ReactNode } from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronRightIcon } from "lucide-react";

import { SidebarGroup, SidebarGroupLabel } from "@/components/ui/sidebar";
import { useFoldedGroup } from "@/lib/folded-groups";

/** A group of the sidebar that folds, and leaves while only the icons are there. */
export function SidebarSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const [folded, setFolded] = useFoldedGroup(title);
  // It moves when the user asks for it, not when it is loaded.
  const [unfolds, setUnfolds] = useState(false);

  return (
    <Collapsible.Root
      open={!folded}
      onOpenChange={(open) => {
        setUnfolds(true);
        setFolded(!open);
      }}
      render={
        <SidebarGroup aria-labelledby={id} className="collapsed:hidden" />
      }
    >
      <div className="mb-0.5 flex h-7 items-center justify-between pr-1">
        <SidebarGroupLabel id={id}>
          <Collapsible.Trigger className="group/label flex h-7 items-center gap-1 rounded-sm px-2 transition-colors hover:text-sidebar-accent-foreground">
            {title}
            <ChevronRightIcon
              aria-hidden="true"
              // While it is open, only who may fold it sees the arrow.
              className="size-3.5 transition-[rotate,opacity] duration-calm group-data-panel-open/label:rotate-90 group-data-panel-open/label:not-group-hover/label:not-group-focus-visible/label:opacity-0 pointer-coarse:opacity-100!"
            />
          </Collapsible.Trigger>
        </SidebarGroupLabel>
        {action}
      </div>
      <div data-unfolds={unfolds ? "" : undefined}>
        {/* The mark of the current view glides in and out of it. */}
        <Collapsible.Panel className="unfold overflows">
          {children}
        </Collapsible.Panel>
      </div>
    </Collapsible.Root>
  );
}
