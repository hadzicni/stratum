"use client";

import { useState, useTransition } from "react";

import { deleteListAction, renameListAction } from "@/app/actions";
import { ListNameForm } from "@/components/list-name-form";
import { Button } from "@/components/ui/button";

export function ListHeader({ id, name }: { id: string; name: string }) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, startDelete] = useTransition();

  function handleDelete() {
    if (window.confirm(`Delete the list "${name}"? Its tasks are kept.`)) {
      startDelete(() => deleteListAction(id));
    }
  }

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
    <div className="flex items-center gap-1">
      <h1 className="mr-auto min-w-0 text-lg font-semibold tracking-tight wrap-anywhere">
        {name}
      </h1>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setRenaming(true)}
        disabled={deleting}
      >
        Rename
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleDelete}
        disabled={deleting}
      >
        Delete
      </Button>
    </div>
  );
}
