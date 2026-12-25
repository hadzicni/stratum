"use client";

import { useState } from "react";

import { restorePageAction } from "@/app/page-actions";
import { DeleteForeverDialog } from "@/components/trash/delete-forever-dialog";
import { Button } from "@/components/ui/button";
import { useServerChange } from "@/hooks/use-server-change";

export function TrashedPageNotice({
  id,
  isFolder,
}: {
  id: string;
  isFolder: boolean;
}) {
  const [restoring, startRestore] = useServerChange();
  const [deleting, setDeleting] = useState(false);

  return (
    <div className="mb-8 flex flex-wrap items-center gap-2 rounded-lg bg-muted py-2 pr-2 pl-4">
      <p className="mr-auto">
        This {isFolder ? "folder" : "page"} is in the trash.
      </p>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setDeleting(true)}
        disabled={restoring}
      >
        Delete for good
      </Button>
      <Button
        size="sm"
        onClick={() => startRestore(() => restorePageAction(id))}
        disabled={restoring}
      >
        Restore
      </Button>
      <DeleteForeverDialog
        id={id}
        isFolder={isFolder}
        open={deleting}
        onOpenChange={setDeleting}
        leavePage
      />
    </div>
  );
}
