"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { ProjectSummary } from "@/db/projects/projects";
import type { List, Task } from "@/db/schema";
import type { Dependencies } from "@/db/tasks/dependencies";
import type { Column } from "@/lib/tasks/board";

export type PageTasks = {
  pageId: string;
  tasks: (Task & Dependencies)[];
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
};

type PageTasksContext = PageTasks & {
  /** Whether the server does not know yet which blocks the page has. */
  unsaved: boolean;
  /** Puts a task that was added in the place of the line it was typed into. */
  onAdded: (title: string, blockId: string) => void;
};

const Context = createContext<PageTasksContext | undefined>(undefined);

/** Gives the task blocks in the editor access to their tasks. */
export function PageTasksProvider({
  children,
  ...value
}: PageTasksContext & { children: ReactNode }) {
  return <Context value={value}>{children}</Context>;
}

export function usePageTasks(): PageTasksContext {
  const context = useContext(Context);
  if (!context) {
    throw new Error("Task blocks need a PageTasksProvider.");
  }
  return context;
}
