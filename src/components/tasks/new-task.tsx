"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { PlusIcon } from "lucide-react";

import { NewTaskDialog } from "@/components/shared/dialogs";
import { Button } from "@/components/ui/button";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import { useShortcut } from "@/hooks/use-shortcut";

type State = {
  open: boolean;
  /** The day it was opened for, if any. */
  date?: string;
  setOpen: (open: boolean) => void;
  openFor: (date: string) => void;
};

const Context = createContext<State>({
  open: false,
  setOpen: () => {},
  openFor: () => {},
});

export const useNewTask = () => useContext(Context);

/** Lets the whole app open the dialog for a new task, also with N. */
export function NewTaskProvider({ children }: { children: ReactNode }) {
  const [{ open, date }, setState] = useState<Pick<State, "open" | "date">>({
    open: false,
  });
  const value = useMemo<State>(
    () => ({
      open,
      date,
      // The day stays while the dialog closes.
      setOpen: (open) =>
        setState((state) => (open ? { open } : { ...state, open })),
      openFor: (date) => setState({ open: true, date }),
    }),
    [open, date],
  );

  useShortcut("n", () => value.setOpen(true));

  return <Context value={value}>{children}</Context>;
}

export type NewTaskProps = {
  today: string;
  lists: List[];
  projects: ProjectSummary[];
};

export function NewTask(props: NewTaskProps) {
  const { open, setOpen } = useNewTask();
  return <NewTaskDialog {...props} open={open} onOpenChange={setOpen} />;
}

/** Next to the title of a view. On a phone, the bar at the bottom has it. */
export function NewTaskButton() {
  const { setOpen } = useNewTask();
  return (
    <Button
      size="sm"
      aria-haspopup="dialog"
      aria-keyshortcuts="n"
      className="max-md:hidden"
      onClick={() => setOpen(true)}
    >
      <PlusIcon />
      New task
    </Button>
  );
}
