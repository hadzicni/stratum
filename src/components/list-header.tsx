"use client";

import { useState, type ReactNode } from "react";
import { EllipsisIcon, PencilIcon, Trash2Icon } from "lucide-react";

import { deleteListAction, renameListAction } from "@/app/actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ListNameForm } from "@/components/list-name-form";
import { NewTaskButton } from "@/components/new-task";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";

/** The name of a list and what one can do with it, above its board. */
export function ListHeader({
  id,
  name,
  action,
  children,
}: {
  id: string;
  name: string;
  /** Next to "New task". */
  action: ReactNode;
  /** A line below the name. */
  children: ReactNode;
}) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (renaming) {
    return (
      <div className="mb-3 md:mb-2.5">
        <ListNameForm
          asTitle
          name={name}
          submitLabel="Save"
          save={async (newName) => {
            const result = await renameListAction(id, newName);
            if (!result.error) {
              setRenaming(false);
            }
            return result;
          }}
          onClose={() => setRenaming(false)}
        />
      </div>
    );
  }

  return (
    <header className="mb-3 flex items-center gap-3 md:mb-2.5">
      <div className="mr-auto ml-1 min-w-0">
        <div className="flex h-7 items-center gap-1">
          <h1 className="truncate text-lg font-semibold tracking-tight">
            {name}
          </h1>
          <Menu>
            <MenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0"
                  aria-label={`Actions for the list "${name}"`}
                >
                  <EllipsisIcon />
                </Button>
              }
            />
            <MenuContent>
              <MenuItem onClick={() => setRenaming(true)}>
                <PencilIcon />
                Rename
              </MenuItem>
              <MenuItem onClick={() => setDeleting(true)}>
                <Trash2Icon />
                Delete
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
        {children}
      </div>
      {action}
      <NewTaskButton />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete the list "${name}"?`}
        description="Its tasks are kept, without a list."
        confirmLabel="Delete list"
        onConfirm={() => deleteListAction(id)}
      />
    </header>
  );
}
