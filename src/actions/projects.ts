"use server";

import { refresh } from "next/cache";

import {
  createProject,
  deleteProject,
  restoreProject,
  setProjectCompleted,
  setProjectIcon,
  updateProject,
} from "@/db/projects";
import { requireUser } from "@/lib/auth/session";
import { findPageIcon } from "@/lib/pages/page-icons";
import { parseProject, type ProjectInput } from "@/lib/projects/project-input";
import type { SaveResult } from "@/lib/save-result";
import { isId } from "@/lib/tasks/task-input";

function requireId(id: unknown): asserts id is string {
  if (!isId(id)) {
    throw new Error("Invalid project ID.");
  }
}

/** Creates a project and returns its ID. */
export async function addProjectAction(
  input: ProjectInput,
): Promise<SaveResult & { id?: string }> {
  const user = await requireUser();
  const project = parseProject(input);
  if ("error" in project) {
    return project;
  }
  const id = await createProject(user.id, project);
  refresh();
  return { id };
}

export async function updateProjectAction(
  id: string,
  input: ProjectInput,
): Promise<SaveResult> {
  const user = await requireUser();
  requireId(id);
  const project = parseProject(input);
  if ("error" in project) {
    return project;
  }
  await updateProject(user.id, id, project);
  refresh();
  return {};
}

export async function setProjectIconAction(
  id: string,
  icon: string | null,
): Promise<void> {
  const user = await requireUser();
  requireId(id);
  if (icon !== null && !findPageIcon(icon)) {
    throw new Error("Invalid icon.");
  }
  await setProjectIcon(user.id, id, icon);
  refresh();
}

export async function setProjectCompletedAction(
  id: string,
  completed: boolean,
): Promise<void> {
  const user = await requireUser();
  requireId(id);
  await setProjectCompleted(user.id, id, completed === true);
  refresh();
}

/** Deletes a project and keeps its tasks. The view of it has to be left after that. */
export async function deleteProjectAction(id: string): Promise<void> {
  const user = await requireUser();
  requireId(id);
  await deleteProject(user.id, id);
}

export async function restoreProjectAction(id: string): Promise<void> {
  const user = await requireUser();
  requireId(id);
  await restoreProject(user.id, id);
  refresh();
}
