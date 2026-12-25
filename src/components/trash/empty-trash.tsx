"use client";

import { useState } from "react";

import { emptyTrashAction } from "@/app/page-actions";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";

export function EmptyTrash({
  /** What is in the trash, such as "2 pages and 1 task". */
  summary,
}: {
  summary: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mb-6 flex items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">{summary}</p>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Empty trash
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Empty the trash?"
        description={`This deletes ${summary} for good, together with what is inside.`}
        confirmLabel="Empty trash"
        onConfirm={emptyTrashAction}
      />
    </div>
  );
}
