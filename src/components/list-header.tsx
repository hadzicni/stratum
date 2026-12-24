"use client";

import { useState } from "react";

import { deleteListAction, renameListAction } from "@/app/actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ListNameForm } from "@/components/list-name-form";
import { NewTaskButton } from "@/components/new-task";
import { Button } from "@/components/ui/button";

export function ListHeader({ id, name }: { id: string; name: string }) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (renaming) {
    return (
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
    );
  }

  return (
    <div className="flex items-start gap-3 max-sm:flex-col">
      <h1 className="mr-auto min-w-0 text-title font-bold wrap-anywhere">
        {name}
      </h1>
      <div className="flex items-center gap-1 max-sm:w-full">
        <Button
          variant="ghost"
          size="sm"
          className="max-sm:-ml-2.5"
          onClick={() => setRenaming(true)}
        >
          Rename
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setDeleting(true)}>
          Delete
        </Button>
        <div className="ml-auto sm:ml-2">
          <NewTaskButton />
        </div>
      </div>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete the list "${name}"?`}
        description="Its tasks are kept, without a list."
        confirmLabel="Delete list"
        onConfirm={() => deleteListAction(id)}
      />
    </div>
  );
}
