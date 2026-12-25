import { useCallback, useSyncExternalStore } from "react";

import { saveSidebarAction } from "@/app/settings-actions";
import { useServerChange } from "@/hooks/use-server-change";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// `SETTINGS_SCRIPT` sets it before the first paint.
const isOpen = () => document.documentElement.dataset.sidebar !== "collapsed";

function show(open: boolean) {
  document.documentElement.dataset.sidebar = open ? "open" : "collapsed";
  listeners.forEach((listener) => listener());
}

/** Whether the sidebar has its full width on this device. */
export function useSidebarOpen() {
  const open = useSyncExternalStore(subscribe, isOpen, () => true);
  const [, startSave] = useServerChange();
  const setOpen = useCallback(
    (open: boolean) => {
      show(open);
      startSave(
        () => saveSidebarAction(open ? "open" : "collapsed"),
        () => show(!open),
      );
    },
    // It is a new function each time, and does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return [open, setOpen] as const;
}
