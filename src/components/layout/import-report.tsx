"use client";

import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
} from "@/components/ui/dialog";
import { groupLost, type Lost } from "@/lib/markdown/lost";

/** How many names are listed of each kind. */
const MAX_NAMES = 5;

const Context = createContext<Dispatch<Lost[]>>(() => {});

/** Returns a function that shows what an import has lost. */
export const useImportReport = () => useContext(Context);

/** Lets every import say what it could not take over, wherever it was started. */
export function ImportReportProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // It stays while the dialog closes.
  const [lost, setLost] = useState<Lost[]>([]);

  return (
    <Context
      value={(lost) => {
        setLost(lost);
        setOpen(true);
      }}
    >
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title="Not everything was imported"
          description="This is missing. Your files still have it."
        >
          <ul
            // Can be scrolled by keyboard.
            tabIndex={0}
            aria-label="What is missing"
            className="-mx-1 max-h-[50dvh] space-y-4 overflow-y-auto overscroll-contain px-1 outline-none"
          >
            {groupLost(lost).map(({ title, count, names }) => (
              <li key={title}>
                <p className="flex justify-between gap-4 font-medium">
                  {title}
                  <span className="font-normal text-muted-foreground tabular-nums">
                    {count}
                  </span>
                </p>
                <ul className="text-sm text-muted-foreground">
                  {names.slice(0, MAX_NAMES).map((name, index) => (
                    <li key={index} className="line-clamp-2 break-words">
                      {name}
                    </li>
                  ))}
                  {names.length > MAX_NAMES && (
                    <li>and {names.length - MAX_NAMES} more</li>
                  )}
                </ul>
              </li>
            ))}
          </ul>
          <DialogActions>
            <DialogClose render={<Button />}>Done</DialogClose>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </Context>
  );
}
