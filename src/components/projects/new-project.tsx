"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";

import { addProjectAction } from "@/app/project-actions";
import { ProjectDialog } from "@/components/projects/project-dialog";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import { Button } from "@/components/ui/button";

const Context = createContext<{
  open: boolean;
  setOpen: (open: boolean) => void;
}>({ open: false, setOpen: () => {} });

export const useNewProject = () => useContext(Context);

/** Lets the whole app open the dialog for a new project. */
export function NewProjectProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const value = useMemo(() => ({ open, setOpen }), [open]);
  return <Context value={value}>{children}</Context>;
}

export function NewProjectDialog({ today }: { today: string }) {
  const router = useRouter();
  const { open, setOpen } = useNewProject();
  return (
    <ProjectDialog
      open={open}
      onOpenChange={setOpen}
      today={today}
      save={async (input) => {
        const { id, error } = await addProjectAction(input);
        if (id) {
          router.push(`/projects/${id}`, { transitionTypes: [VIEW_CHANGE] });
        }
        return { error };
      }}
    />
  );
}

export function NewProjectButton() {
  const { setOpen } = useNewProject();
  return (
    <Button size="sm" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <PlusIcon />
      New project
    </Button>
  );
}
