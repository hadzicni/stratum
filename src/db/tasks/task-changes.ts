import { and, asc, eq, inArray, isNull, min, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { projectOfPage } from "@/db/projects/visible-projects";
import { tasks } from "@/db/schema";
import { findOpenBlockers } from "@/db/tasks/dependencies";
import { findStatusId, lockOrder } from "@/db/tasks/statuses";
import { inStatus, saveTaskOrder } from "@/db/tasks/task-order";
import {
  completeTask,
  deleteTasks,
  edited,
  moveTasks,
  reopenTask,
  toOwnList,
  toOwnProject,
} from "@/db/tasks/tasks";
import { visibleTo } from "@/db/tasks/visible-tasks";
import { getColumn } from "@/lib/tasks/board";
import type { TasksChange, TaskState } from "@/lib/tasks/task-changes";

const taskState = {
  id: tasks.id,
  statusId: tasks.statusId,
  position: tasks.position,
  completedAt: tasks.completedAt,
  dueDate: tasks.dueDate,
  dueTime: tasks.dueTime,
  repeatStart: tasks.repeatStart,
  listId: tasks.listId,
  projectId: tasks.projectId,
  priority: tasks.priority,
};

/**
 * Changes several tasks in the same way and returns how those that did change were
 * before, for `restoreTasks`. On the board, they come first in their new column. With
 * them come the IDs of those that got done although they still wait for others.
 */
export async function changeTasks(
  userId: string,
  ids: string[],
  change: TasksChange,
  today: string,
): Promise<{ before: TaskState[]; waitingIds: string[] }> {
  return getDb().transaction(async (tx) => {
    await lockOrder(tx, userId);
    const statusId =
      "column" in change && change.column !== "done"
        ? await findStatusId(tx, userId, change.column)
        : null;
    const found = await tx
      .select({
        ...taskState,
        repeat: tasks.repeat,
        pageProjectId: projectOfPage(sql`tasks.page_id`),
      })
      .from(tasks)
      .where(and(inArray(tasks.id, ids), visibleTo(userId)))
      .orderBy(asc(tasks.id))
      .for("update");
    const changed = found.filter((task) => {
      if ("column" in change) {
        return (
          getColumn(task) !==
          (change.column === "done" ? "done" : (statusId ?? "todo"))
        );
      }
      if ("dueDate" in change) {
        return (
          !task.completedAt &&
          task.dueDate !== change.dueDate &&
          // Without a date there would be nothing to repeat.
          (change.dueDate !== null || !task.repeat)
        );
      }
      if ("priority" in change) {
        return task.priority !== change.priority;
      }
      if ("projectId" in change) {
        // One in the notes of a project belongs to that.
        return !task.pageProjectId && task.projectId !== change.projectId;
      }
      return !("listId" in change) || task.listId !== change.listId;
    });
    const changedIds = changed.map(({ id }) => id);

    if ("deleted" in change) {
      await deleteTasks(userId, changedIds, tx);
    } else if ("dueDate" in change) {
      const { dueDate } = change;
      await moveTasks(
        userId,
        changedIds.map((id) => ({ id, dueDate })),
        tx,
      );
    } else if ("listId" in change) {
      await tx
        .update(tasks)
        .set({ ...edited, listId: toOwnList(userId, change.listId) })
        .where(inArray(tasks.id, changedIds));
    } else if ("projectId" in change) {
      await tx
        .update(tasks)
        .set({ ...edited, projectId: toOwnProject(userId, change.projectId) })
        .where(inArray(tasks.id, changedIds));
    } else if ("priority" in change) {
      await tx
        .update(tasks)
        .set({ ...edited, priority: change.priority })
        .where(inArray(tasks.id, changedIds));
    } else if (change.column === "done") {
      for (const id of changedIds) {
        await completeTask(userId, id, today, tx);
      }
    } else {
      for (const { id, completedAt } of changed) {
        if (completedAt) {
          await reopenTask(userId, id, tx);
        }
      }
      const [{ first }] = await tx
        .select({ first: min(tasks.position) })
        .from(tasks)
        .where(
          and(visibleTo(userId), isNull(tasks.completedAt), inStatus(statusId)),
        );
      // Above the others, which keep their places so that this can be undone, and in
      // the order in which the board had them.
      const top = Math.min(first ?? 0, 0) - changedIds.length;
      await tx
        .update(tasks)
        .set({ ...edited, statusId })
        .where(inArray(tasks.id, changedIds));
      await saveTaskOrder(
        tx,
        userId,
        ids.filter((id) => changedIds.includes(id)),
        top,
      );
    }
    // Only now, since those that got done together do not wait for each other anymore.
    const blockers =
      "column" in change && change.column === "done"
        ? await findOpenBlockers(tx, userId, changedIds)
        : [];
    const before = found
      .filter(({ id }) => changedIds.includes(id))
      .map(({ id, statusId, position, completedAt, ...task }) => ({
        id,
        statusId,
        position,
        completedAt,
        dueDate: task.dueDate,
        dueTime: task.dueTime,
        repeatStart: task.repeatStart,
        listId: task.listId,
        projectId: task.projectId,
        priority: task.priority,
      }));
    return {
      before,
      waitingIds: [...new Set(blockers.map(({ taskId }) => taskId))],
    };
  });
}

/** Undoes `changeTasks`, also with the next tasks of those that repeat. */
export async function restoreTasks(
  userId: string,
  states: TaskState[],
  today: string,
): Promise<void> {
  await getDb().transaction(async (tx) => {
    await lockOrder(tx, userId);
    for (const { id, dueDate, dueTime, statusId, ...state } of states) {
      const { listId, projectId, position } = state;
      const ownStatusId = await findStatusId(tx, userId, statusId ?? "todo");
      const own = and(eq(tasks.id, id), eq(tasks.userId, userId));
      const [task] = await tx
        .update(tasks)
        // The place is what a next task takes over.
        .set({ deletedAt: null, statusId: ownStatusId, position })
        .where(own)
        .returning();
      if (task?.completedAt && !state.completedAt) {
        await reopenTask(userId, id, tx);
      } else if (task && !task.completedAt && state.completedAt) {
        await completeTask(userId, id, today, tx);
      }
      await tx
        .update(tasks)
        .set({
          ...state,
          // It may repeat by now, which needs a date.
          ...(dueDate || !task?.repeat ? { dueDate, dueTime } : {}),
          listId: toOwnList(userId, listId),
          projectId: toOwnProject(userId, projectId),
        })
        .where(own);
    }
  });
}
