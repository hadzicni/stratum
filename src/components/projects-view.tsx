import { DateSync } from "@/components/date-sync";
import { EmptyState } from "@/components/empty-state";
import { ProjectIcon } from "@/components/project-icon";
import { ProjectDates, ProjectProgress } from "@/components/project-progress";
import { ViewLink } from "@/components/view-link";
import type { ProjectSummary } from "@/db/projects";
import { countTasksByProject } from "@/db/tasks";
import { getUserProjects } from "@/lib/projects";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

/** All projects, with how far they are. */
export async function ProjectsView() {
  const user = await requireUser();
  const [projects, counts, { today, storedTimeZone }] = await Promise.all([
    getUserProjects(user.id),
    countTasksByProject(user.id),
    getToday(),
  ]);

  const renderProject = (project: ProjectSummary) => (
    <li key={project.id} className="group/project">
      <ViewLink
        href={`/projects/${project.id}`}
        className="flex items-start gap-3.5 rounded-[0.25rem] bg-layer px-4 py-3.5 transition-colors group-first/project:rounded-t-xl group-last/project:rounded-b-xl hover:bg-accent [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
      >
        <ProjectIcon icon={project.icon} />
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <span className="min-w-0 wrap-anywhere">{project.name}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <ProjectProgress
              {...(counts.get(project.id) ?? { open: 0, done: 0 })}
            />
            <ProjectDates project={project} today={today} />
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
        <ul className="space-y-0.5">{open.map(renderProject)}</ul>
      )}
      {completed.length > 0 && (
        <section>
          <h2 className="mb-2.5 text-lg font-semibold tracking-tight">
            Completed
          </h2>
          <ul className="space-y-0.5">{completed.map(renderProject)}</ul>
        </section>
      )}
    </div>
  );
}
