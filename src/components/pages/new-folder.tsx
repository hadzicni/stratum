"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

import { createFolderAction } from "@/app/page-actions";
import { NameDialog } from "@/components/shared/name-dialog";
import { useExpandedPages } from "@/hooks/use-expanded-pages";
import { MAX_PAGE_TITLE_LENGTH } from "@/lib/pages/page-input";

const Context = createContext<(parentId: string | null) => void>(() => {});

/** Returns a function that asks for the name of a new folder and creates it. */
export const useNewFolder = () => useContext(Context);

/** Lets the whole app open the dialog for a new folder. */
export function NewFolderProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [parentId, setParentId] = useState<string | null>(null);
  const { setExpanded } = useExpandedPages();

  const openDialog = useCallback((parentId: string | null) => {
    setParentId(parentId);
    setOpen(true);
  }, []);

  return (
    <Context value={openDialog}>
      {children}
      <NameDialog
        open={open}
        onOpenChange={setOpen}
        title="New folder"
        placeholder="Such as Work or Travel"
        maxLength={MAX_PAGE_TITLE_LENGTH}
        save={async (name) => {
          const { id, error } = await createFolderAction(parentId, name);
          if (id) {
            // The sidebar shows it, open for what goes into it.
            setExpanded(parentId ? [parentId, id] : [id], true);
          }
          return { error };
        }}
      />
    </Context>
  );
}
