"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronRightIcon } from "lucide-react";

import { SidebarLink } from "@/components/layout/sidebar-link";
import { ProjectIcon } from "@/components/projects/project-icon";
import {
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import type { ProjectSummary } from "@/db/projects/projects";
import { useFoldedGroup } from "@/hooks/use-folded-group";
import { cn } from "@/lib/utils";

/**
 * The projects below the link to all of them, which fold. That has the completed ones too.
 */
export function ProjectNav({ projects }: { projects: ProjectSummary[] }) {
  const pathname = usePathname();
  const { folded, setFolded, sentGroup } = useFoldedGroup("Projects");
  // It moves when the user asks for it, not when it is loaded.
  const [unfolds, setUnfolds] = useState(false);
  const shown = projects.filter(
    ({ id, completedAt }) => !completedAt || pathname === `/projects/${id}`,
  );
  return (
    shown.length > 0 && (
      <Collapsible.Root
        open={!folded}
        onOpenChange={(open) => {
          setUnfolds(true);
          setFolded(!open);
        }}
        data-group={sentGroup}
        className="relative collapsed:hidden"
      >
        {/* In the row of the link above, which leads to the view. */}
        <div className="absolute right-1 bottom-full z-10 flex h-8 items-center pointer-coarse:h-10">
          <Collapsible.Trigger
            aria-label={folded ? "Expand projects" : "Collapse projects"}
            render={
              <SidebarMenuAction className="aria-expanded:not-hover:bg-transparent aria-expanded:not-hover:text-muted-foreground" />
            }
          >
            <ChevronRightIcon
              className={cn(
                "fold-arrow size-3.5 transition-[rotate] duration-calm",
                !folded && "rotate-90",
              )}
            />
          </Collapsible.Trigger>
        </div>
        <div data-unfolds={unfolds ? "" : undefined}>
          <Collapsible.Panel className="unfold overflows">
            <SidebarMenu aria-label="Projects" className="pt-px pl-4">
              {shown.map(({ id, name, icon }) => (
                <SidebarMenuItem key={id}>
                  <SidebarLink
                    href={`/projects/${id}`}
                    current={pathname === `/projects/${id}`}
                    icon={<ProjectIcon icon={icon} />}
                  >
                    {name}
                  </SidebarLink>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </Collapsible.Panel>
        </div>
      </Collapsible.Root>
    )
  );
}
