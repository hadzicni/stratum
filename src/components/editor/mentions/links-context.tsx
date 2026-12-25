"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { LinkedPage } from "@/db/pages/page-queries";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import type { ListedTask } from "@/db/tasks/task-queries";
import type { Column } from "@/lib/tasks/board";
import type { FoundTask } from "@/lib/tasks/to-found-task";

type Links = {
  /** All pages of the user, and those in the trash that the text links to. */
  pages: LinkedPage[];
  /** The tasks that the text links to. */
  linkedTasks: ListedTask[];
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
};

const LinksContext = createContext<Links | undefined>(undefined);

/** Gives the links in a text what they show of their pages and tasks. */
export const LinksProvider = ({
  children,
  ...links
}: Links & { children: ReactNode }) => (
  <LinksContext value={links}>{children}</LinksContext>
);

export function useLinks(): Links {
  const links = useContext(LinksContext);
  if (!links) {
    throw new Error("Links in a text need a LinksProvider.");
  }
  return links;
}

// What was linked to in this tab, for until the page is loaded again.
const addedPages = new Map<string, LinkedPage>();
const addedTasks = new Map<string, FoundTask>();

export const rememberPage = (page: LinkedPage) => addedPages.set(page.id, page);
export const rememberTask = (task: FoundTask) => addedTasks.set(task.id, task);

export const useLinkedPage = (id: string): LinkedPage | undefined =>
  useLinks().pages.find((page) => page.id === id) ?? addedPages.get(id);

/** The second one only has what the search knows about it. */
export function useLinkedTask(id: string) {
  const task = useLinks().linkedTasks.find((task) => task.id === id);
  return { task, added: task ? undefined : addedTasks.get(id) };
}
