import { lazyDialog } from "@/components/shared/lazy-dialog";

/*
 * The dialogs of the views that everyone opens all the time. Their code would be about a
 * fifth of what such a view needs otherwise, so use them from here.
 */

export const CommandMenuDialog = lazyDialog(() =>
  import("@/components/commands/command-menu-dialog").then(
    (file) => file.CommandMenuDialog,
  ),
);

export const ConfirmDialog = lazyDialog(() =>
  import("@/components/shared/confirm-dialog").then(
    (file) => file.ConfirmDialog,
  ),
);

export const ImageViewer = lazyDialog(() =>
  import("@/components/shared/image-viewer").then((file) => file.ImageViewer),
);

export const ImportReportDialog = lazyDialog(() =>
  import("@/components/layout/import-report-dialog").then(
    (file) => file.ImportReportDialog,
  ),
);

export const MovePageDialog = lazyDialog(() =>
  import("@/components/pages/move-page-dialog").then(
    (file) => file.MovePageDialog,
  ),
);

export const NameDialog = lazyDialog(() =>
  import("@/components/shared/name-dialog").then((file) => file.NameDialog),
);

export const NewTaskDialog = lazyDialog(() =>
  import("@/components/tasks/new-task-dialog").then(
    (file) => file.NewTaskDialog,
  ),
);

export const ProjectDialog = lazyDialog(() =>
  import("@/components/projects/project-dialog").then(
    (file) => file.ProjectDialog,
  ),
);

export const ReleaseDialog = lazyDialog(() =>
  import("@/components/layout/release-dialog").then(
    (file) => file.ReleaseDialog,
  ),
);

export const RenamePageDialog = lazyDialog(() =>
  import("@/components/pages/rename-page-dialog").then(
    (file) => file.RenamePageDialog,
  ),
);

/** The sidebar of a phone. */
export const Sheet = lazyDialog(() =>
  import("@/components/ui/sheet").then((file) => file.Sheet),
);

export const ShortcutsDialog = lazyDialog(() =>
  import("@/components/commands/shortcuts-dialog").then(
    (file) => file.ShortcutsDialog,
  ),
);

export const TaskDialog = lazyDialog(() =>
  import("@/components/tasks/task-dialog").then((file) => file.TaskDialog),
);

export const TemplateDialog = lazyDialog(() =>
  import("@/components/editor/template-dialog").then(
    (file) => file.TemplateDialog,
  ),
);
