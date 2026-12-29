"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { ShortcutsDialog } from "@/components/shared/dialogs";
import { Button } from "@/components/ui/button";
import { useShortcut } from "@/hooks/use-shortcut";

type State = { open: boolean; setOpen: (open: boolean) => void };

const Context = createContext<State>({ open: false, setOpen: () => {} });

export const useShortcuts = () => useContext(Context);

/** Lets the whole app open the list of shortcuts, also with "?". */
export function ShortcutsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useShortcut("?", () => setOpen(true));

  return (
    <Context value={useMemo(() => ({ open, setOpen }), [open])}>
      {children}
    </Context>
  );
}

/** Opens the list with a click. Without a keyboard, nobody needs it. */
export function ShortcutsButton() {
  const { setOpen } = useShortcuts();
  return (
    <Button
      variant="outline"
      className="pointer-coarse:hidden"
      onClick={() => setOpen(true)}
    >
      Keyboard shortcuts
    </Button>
  );
}

/** All shortcuts, for every view. */
export function Shortcuts() {
  const { open, setOpen } = useShortcuts();
  return <ShortcutsDialog open={open} onOpenChange={setOpen} />;
}
