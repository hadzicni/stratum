import type { CSSProperties } from "react";

import { CompletedProjects } from "@/components/projects/completed-projects";
import { ProjectIcon } from "@/components/projects/project-icon";
import {
  ProjectDates,
  ProjectProgress,
} from "@/components/projects/project-progress";
import { DateSync } from "@/components/shared/date-sync";
import { EmptyState } from "@/components/shared/empty-state";
import { ViewLink } from "@/components/shared/view-link";
import type { ProjectSummary } from "@/db/projects/projects";
import { countTasksByProject } from "@/db/tasks/task-queries";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { getUserProjects } from "@/lib/projects/projects";

const listClass =
  "space-y-0.5 sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]";

/** All projects, with how far they are. */
export async function ProjectsView() {
  const user = await requireUser();
  const [projects, counts, { today, storedTimeZone }] = await Promise.all([
    getUserProjects(user.id),
    countTasksByProject(user.id),
    getToday(),
  ]);

  const renderProject = (project: ProjectSummary, index: number) => (
    <li
      key={project.id}
      style={{ "--at": index * 4 } as CSSProperties}
      className="group/project sm:col-span-full sm:grid sm:grid-cols-subgrid"
    >
      <ViewLink
        href={`/projects/${project.id}`}
        className="flex items-start gap-x-3.5 rounded-[0.25rem] bg-layer px-4 py-3.5 transition-colors group-first/project:rounded-t-xl group-last/project:rounded-b-xl hover:bg-accent sm:col-span-full sm:grid sm:grid-cols-subgrid [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
      >
        <ProjectIcon icon={project.icon} />
        {/* What is below each other in the list is in a column of its own. */}
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-6 gap-y-1 sm:col-span-3 sm:grid sm:grid-cols-subgrid sm:gap-x-0">
          <span className="min-w-0 wrap-anywhere">{project.name}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground sm:contents">
            <span className="sm:pl-6">
              <ProjectProgress
                {...(counts.get(project.id) ?? { open: 0, done: 0 })}
                completed={project.completedAt !== null}
              />
            </span>
            <span className="flex flex-wrap gap-x-3 gap-y-1 empty:hidden sm:pl-3">
              <ProjectDates project={project} today={today} />
            </span>
          </span>
        </span>
      </ViewLink>
    </li>
  );

  const open = projects.filter(({ completedAt }) => !completedAt);
  const completed = projects.filter(({ completedAt }) => completedAt);
  return (
    <div className="space-y-8">
      <DateSync today={today} timeZone={storedTimeZone} />
      {projects.length === 0 && (
        <EmptyState drawing="projects" title="Room for something bigger">
          A project holds the tasks, the notes and the end date of what takes
          more than one day.
        </EmptyState>
      )}
      {open.length > 0 && (
        <ul className={listClass}>{open.map(renderProject)}</ul>
      )}
      {completed.length > 0 && (
        <CompletedProjects count={completed.length}>
          <ul className={listClass}>{completed.map(renderProject)}</ul>
        </CompletedProjects>
      )}
    </div>
  );
}
