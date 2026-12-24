"use client";

import { useState } from "react";

import { deleteListAction, renameListAction } from "@/app/actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ListNameForm } from "@/components/list-name-form";
import { Button } from "@/components/ui/button";

export function ListHeader({ id, name }: { id: string; name: string }) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (renaming) {
    return (
      <ListNameForm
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
    <div className="flex items-start gap-1">
      <h1 className="mr-auto min-w-0 text-title font-bold wrap-anywhere">
        {name}
      </h1>
      <Button variant="ghost" size="sm" onClick={() => setRenaming(true)}>
        Rename
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setDeleting(true)}>
        Delete
      </Button>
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
