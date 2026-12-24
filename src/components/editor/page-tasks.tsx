"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { List, Task } from "@/db/schema";

export type PageTasks = {
  pageId: string;
  tasks: Task[];
  lists: List[];
  today: string;
};

type PageTasksContext = PageTasks & {
  /** Whether the server does not know yet which blocks the page has. */
  unsaved: boolean;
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
