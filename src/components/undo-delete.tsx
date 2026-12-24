"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { restoreTaskAction } from "@/app/actions";
import { Button } from "@/components/ui/button";

type DeletedTask = { id: string; title: string };

const VISIBLE_FOR_MS = 10_000;

const UndoDeleteContext = createContext<(task: DeletedTask) => void>(() => {});

/** Returns a function that offers to undo the deletion of a task. */
export const useOfferUndo = () => useContext(UndoDeleteContext);

export function UndoDelete({ children }: { children: ReactNode }) {
  const [task, setTask] = useState<DeletedTask>();
  // Someone about to undo should not see the button disappear.
  const [paused, setPaused] = useState(false);
  const [restoring, startRestore] = useTransition();

  useEffect(() => {
    if (!task || paused || restoring) {
      return;
    }
    const timer = setTimeout(() => setTask(undefined), VISIBLE_FOR_MS);
    return () => clearTimeout(timer);
  }, [task, paused, restoring]);

  function handleUndo() {
    if (task) {
      startRestore(async () => {
        await restoreTaskAction(task.id);
        setTask(undefined);
        setPaused(false);
      });
    }
  }

  return (
    <UndoDeleteContext value={setTask}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center px-6"
      >
        {task && (
          <div
            className="pointer-events-auto flex max-w-full animate-in items-center gap-3 rounded-lg bg-foreground py-1.5 pr-1.5 pl-4 text-sm text-background shadow-raised duration-200 fade-in slide-in-from-bottom-3"
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            <span className="truncate">Deleted &quot;{task.title}&quot;</span>
            <Button
              variant="ghost"
              size="sm"
              className="text-background underline underline-offset-4 hover:bg-background/15 hover:text-background focus-visible:outline-background"
              onClick={handleUndo}
              disabled={restoring}
            >
              Undo
            </Button>
          </div>
        )}
      </div>
    </UndoDeleteContext>
  );
}
