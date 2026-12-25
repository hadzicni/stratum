"use client";

import { useState } from "react";

import { deleteTaskForeverAction, restoreTaskAction } from "@/actions/tasks";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { TaskIcon } from "@/components/tasks/task-icon";
import { TrashRow } from "@/components/trash/trash-row";
import type { TrashedTask } from "@/db/trash";
import { useServerChange } from "@/hooks/use-server-change";

/** The deleted tasks. They share one dialog, because there may be many of them. */
export function TrashedTasks({
  tasks,
}: {
  tasks: (TrashedTask & { deletedDay: string })[];
}) {
  const [restoring, startRestore] = useServerChange();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<TrashedTask>();

  return (
    <>
      <ul className="-mx-2 max-sm:space-y-2">
        {tasks.map((task) => (
          <TrashRow
            key={task.id}
            id={task.id}
            icon={
              <span className="mt-1 flex w-5 shrink-0 justify-center">
                <TaskIcon task={task} />
              </span>
            }
            title={
              <span className="block truncate font-medium">{task.title}</span>
            }
            name={task.title}
            deletedOn={task.deletedOn}
            deletedDay={task.deletedDay}
            onRestore={() => startRestore(() => restoreTaskAction(task.id))}
            onDelete={() => {
              setChosen(task);
              setOpen(true);
            }}
            disabled={restoring}
          />
        ))}
      </ul>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete this task for good?"
        description={`"${chosen?.title}" cannot be restored afterwards.`}
        confirmLabel="Delete for good"
        onConfirm={async () => {
          if (chosen) {
            await deleteTaskForeverAction(chosen.id);
          }
        }}
      />
    </>
  );
}
