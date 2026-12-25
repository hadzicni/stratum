"use client";

import { ProjectIcon } from "@/components/project-icon";
import { SidebarLink } from "@/components/sidebar-link";
import type { ProjectSummary } from "@/db/projects";
import { useCurrentPath } from "@/lib/current-path";

/** The projects below the link to all of them. That has the completed ones too. */
export function ProjectNav({ projects }: { projects: ProjectSummary[] }) {
  const pathname = useCurrentPath();
  const shown = projects.filter(
    ({ id, completedAt }) => !completedAt || pathname === `/projects/${id}`,
  );
  return (
    shown.length > 0 && (
      <ul aria-label="Projects" className="space-y-px pl-4">
        {shown.map(({ id, name, icon }) => (
          <li key={id}>
            <SidebarLink
              href={`/projects/${id}`}
              current={pathname === `/projects/${id}`}
              icon={<ProjectIcon icon={icon} />}
            >
              {name}
            </SidebarLink>
          </li>
        ))}
      </ul>
    )
  );
}
