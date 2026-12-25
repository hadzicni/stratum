import {
  CirclePlusIcon,
  FilePlusIcon,
  FolderDownIcon,
  FolderPlusIcon,
  FolderUpIcon,
  KeyboardIcon,
  MoonIcon,
  NewspaperIcon,
  NotebookPenIcon,
  PanelLeftIcon,
  SunIcon,
  SunMoonIcon,
  TargetIcon,
} from "lucide-react";
import { useTheme } from "next-themes";

import { useOpenDayNote } from "@/components/calendar/day-note";
import { useShortcuts } from "@/components/commands/shortcuts";
import { useWhatsNew } from "@/components/layout/whats-new";
import { useNewFolder } from "@/components/pages/new-folder";
import { useCreatePage } from "@/components/pages/new-page";
import { useNewProject } from "@/components/projects/new-project";
import { useNewTask } from "@/components/tasks/new-task";
import { useSidebar } from "@/components/ui/sidebar";
import { useImport } from "@/hooks/use-import";
import { useSetTheme } from "@/hooks/use-set-theme";
import { downloadEverything } from "@/lib/files/download";
import { getToggledTheme } from "@/lib/theme";

/** What the command menu can do, whatever is found. */
export function useMenuCommands({
  today,
  close,
  createPage,
}: {
  today: string;
  close: () => void;
  createPage: ReturnType<typeof useCreatePage>["createPage"];
}) {
  const newFolder = useNewFolder();
  const newProject = useNewProject();
  const newTask = useNewTask();
  const shortcuts = useShortcuts();
  const whatsNew = useWhatsNew();
  const { chooseFiles } = useImport();
  const { openDayNote } = useOpenDayNote();
  const sidebar = useSidebar();
  const { resolvedTheme, systemTheme, theme } = useTheme();
  const setTheme = useSetTheme();

  return [
    {
      name: "New task",
      icon: CirclePlusIcon,
      run() {
        close();
        newTask.setOpen(true);
      },
    },
    {
      name: "New page",
      icon: FilePlusIcon,
      run() {
        close();
        createPage(null);
      },
    },
    {
      name: "New folder",
      icon: FolderPlusIcon,
      run() {
        close();
        newFolder(null);
      },
    },
    {
      name: "New project",
      icon: TargetIcon,
      run() {
        close();
        newProject.setOpen(true);
      },
    },
    {
      name: "Note of today",
      icon: NotebookPenIcon,
      run() {
        close();
        openDayNote(today);
      },
    },
    {
      name: `Switch to the ${resolvedTheme === "dark" ? "light" : "dark"} theme`,
      icon: resolvedTheme === "dark" ? SunIcon : MoonIcon,
      run() {
        close();
        setTheme(getToggledTheme(resolvedTheme, systemTheme));
      },
    },
    // On a phone, the bar at the bottom opens it.
    ...(sidebar.isMobile
      ? []
      : [
          {
            name: sidebar.open ? "Collapse the sidebar" : "Expand the sidebar",
            icon: PanelLeftIcon,
            run() {
              close();
              sidebar.toggleSidebar();
            },
          },
        ]),
    {
      name: "Import files",
      icon: FolderUpIcon,
      run() {
        close();
        chooseFiles();
      },
    },
    {
      name: "Download everything",
      icon: FolderDownIcon,
      run() {
        close();
        downloadEverything();
      },
    },
    {
      name: "Keyboard shortcuts",
      icon: KeyboardIcon,
      run() {
        close();
        shortcuts.setOpen(true);
      },
    },
    {
      name: "What's new",
      icon: NewspaperIcon,
      run() {
        close();
        whatsNew.setOpen(true);
      },
    },
    ...(theme === "system"
      ? []
      : [
          {
            name: "Use the theme of the system",
            icon: SunMoonIcon,
            run() {
              close();
              setTheme("system");
            },
          },
        ]),
  ];
}
