"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useShortcut } from "@/lib/use-shortcut";

type State = { open: boolean; setOpen: (open: boolean) => void };

const Context = createContext<State>({ open: false, setOpen: () => {} });

export const useNewTask = () => useContext(Context);

/** Lets the whole app open the dialog for a new task, also with N. */
export function NewTaskProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useShortcut("n", () => setOpen(true));

  return (
    <Context value={useMemo(() => ({ open, setOpen }), [open])}>
      {children}
    </Context>
  );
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
