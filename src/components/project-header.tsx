"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  CircleCheckIcon,
  EllipsisIcon,
  HistoryIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";

import {
  deleteProjectAction,
  restoreProjectAction,
  setProjectCompletedAction,
  setProjectIconAction,
  updateProjectAction,
} from "@/app/project-actions";
import { IconPicker } from "@/components/icon-picker";
import { ProjectDialog } from "@/components/project-dialog";
import { ProjectIcon } from "@/components/project-icon";
import { ProjectDates, ProjectProgress } from "@/components/project-progress";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useOfferUndo } from "@/components/undo";
import {
  viewHeadClass,
  viewSummaryClass,
  ViewTools,
} from "@/components/view-head";
import { VIEW_CHANGE } from "@/components/view-link";
import type { ProjectSummary } from "@/db/projects";
import { useRefreshOnPageChange } from "@/lib/page-changes";
import { getVersionsHref } from "@/lib/page-versions";
import { useServerChange } from "@/lib/use-server-change";
import { cn } from "@/lib/utils";
import type { DayCounts } from "@/lib/year";

/** The name of a project, how far it is and what one can do with it, above its board. */
export function ProjectHeader({
  project,
  counts,
  today,
  children,
}: {
  project: ProjectSummary;
  counts: DayCounts;
  today: string;
  /** Next to "New task". */
  children: ReactNode;
}) {
  const { id, name, icon, startDate, endDate, completedAt } = project;
  const router = useRouter();
  const offerUndo = useOfferUndo();
  const [editing, setEditing] = useState(false);
  const [pickingIcon, setPickingIcon] = useState(false);
  const [, startChange] = useServerChange();
  useRefreshOnPageChange(project.pageId);

  // Next.js keeps hidden pages, so close what is open when leaving.
  useEffect(
    () => () => {
      setPickingIcon(false);
      setEditing(false);
    },
    [],
  );

  function handleDelete() {
    startChange(async () => {
      offerUndo(null);
      await deleteProjectAction(id);
      router.push("/projects", { transitionTypes: [VIEW_CHANGE] });
      router.refresh();
      offerUndo({
        message: `Deleted "${name}" and kept its tasks`,
        undo: () => restoreProjectAction(id),
      });
    });
  }

  return (
    <header className={viewHeadClass}>
      <div className="mr-auto min-w-0">
        <div className="flex items-center gap-1.5">
          <Popover open={pickingIcon} onOpenChange={setPickingIcon}>
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="-ml-1 shrink-0 text-muted-foreground md:size-9 [&_svg]:size-5 md:[&_svg]:size-6"
                  aria-label="Change icon"
                  title="Change icon"
                >
                  <ProjectIcon icon={icon} />
                </Button>
              }
            />
            <PopoverContent label="Choose an icon">
              <IconPicker
                current={icon}
                onSelect={(icon) => {
                  setPickingIcon(false);
                  startChange(() => setProjectIconAction(id, icon));
                }}
              />
            </PopoverContent>
          </Popover>
          <h1 className="truncate font-title text-title">{name}</h1>
          <Menu>
            <MenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0"
                  aria-label={`Actions for the project "${name}"`}
                >
                  <EllipsisIcon />
                </Button>
              }
            />
            <MenuContent>
              <MenuItem onClick={() => setEditing(true)}>
                <PencilIcon />
                Edit
              </MenuItem>
              <MenuItem
                onClick={() =>
                  startChange(() => setProjectCompletedAction(id, !completedAt))
                }
              >
                {completedAt ? <RotateCcwIcon /> : <CircleCheckIcon />}
                {completedAt ? "Reopen" : "Complete"}
              </MenuItem>
              <MenuItem
                onClick={() =>
                  router.push(getVersionsHref(project.pageId), {
                    transitionTypes: [VIEW_CHANGE],
                  })
                }
              >
                <HistoryIcon />
                Earlier versions of the notes
              </MenuItem>
              <MenuItem onClick={handleDelete}>
                <Trash2Icon />
                Delete
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
        <p
          className={cn(
            viewSummaryClass,
            "flex items-center gap-x-2 sm:gap-x-3",
          )}
        >
          {/* In a narrow window, the words and the date only just fit. */}
          <ProjectProgress {...counts} barClass="max-lg:hidden" />
          <ProjectDates project={project} today={today} />
        </p>
      </div>
      <ViewTools>{children}</ViewTools>
      <ProjectDialog
        open={editing}
        onOpenChange={setEditing}
        project={{ name, icon, startDate, endDate }}
        today={today}
        save={(input) => updateProjectAction(id, input)}
      />
    </header>
  );
}
