"use client";

import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type ReactNode,
} from "react";

import { ImportReportDialog } from "@/components/shared/dialogs";
import type { Lost } from "@/lib/markdown/lost";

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
      <ImportReportDialog lost={lost} open={open} onOpenChange={setOpen} />
    </Context>
  );
}
