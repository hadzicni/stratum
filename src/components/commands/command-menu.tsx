"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";

import type { MenuProps } from "@/components/commands/use-menu-sections";
import { CommandMenuDialog } from "@/components/shared/dialogs";
import { useIsApple } from "@/hooks/use-is-apple";
import { useShortcut } from "@/hooks/use-shortcut";

type State = { open: boolean; setOpen: (open: boolean) => void };

const Context = createContext<State>({ open: false, setOpen: () => {} });

export const useCommandMenu = () => useContext(Context);

/** Lets the whole app open the command menu, also with Cmd+K or Ctrl+K. */
export function CommandMenuProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() === "k" &&
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey &&
        // The editor uses it for links while text is selected.
        !event.defaultPrevented
      ) {
        event.preventDefault();
        setOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useShortcut("/", () => {
    const { pathname } = window.location;
    // These move the focus to their own field instead.
    if (pathname !== "/search" && pathname !== "/admin/accounts") {
      setOpen(true);
    }
  });

  return (
    <Context value={useMemo(() => ({ open, setOpen }), [open])}>
      {children}
    </Context>
  );
}

/** Finds pages and tasks and changes them, goes to views, and adds something new. */
export function CommandMenu(props: MenuProps) {
  const { open, setOpen } = useCommandMenu();
  return <CommandMenuDialog {...props} open={open} onOpenChange={setOpen} />;
}

/** Turns a link to the search into one that opens the command menu instead. */
export function useOpenOnClick() {
  const { setOpen } = useCommandMenu();
  return {
    "aria-haspopup": "dialog" as const,
    "aria-keyshortcuts": "Meta+K Control+K",
    onClick(event: MouseEvent) {
      // Other clicks still open the search page in a new tab.
      if (!event.metaKey && !event.ctrlKey && !event.shiftKey) {
        event.preventDefault();
        setOpen(true);
      }
    },
  };
}

export function CommandMenuHint() {
  const apple = useIsApple();
  return (
    <kbd
      aria-hidden="true"
      className="ml-auto font-sans text-xs text-muted-foreground pointer-coarse:hidden collapsed:hidden"
    >
      {apple === undefined ? "" : apple ? "⌘K" : "Ctrl K"}
    </kbd>
  );
}
