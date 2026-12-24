"use client";

import { useRouter } from "next/navigation";

import { deletePageForeverAction } from "@/app/page-actions";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function DeleteForeverDialog({
  id,
  open,
  onOpenChange,
  leavePage,
}: {
  id: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Whether the deleted page is the one on the screen. */
  leavePage?: boolean;
}) {
  const router = useRouter();

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Delete this page for good?"
      description="The page, its tasks and the pages that were deleted together with it cannot be restored afterwards."
      confirmLabel="Delete for good"
      onConfirm={async () => {
        if (leavePage) {
          router.replace("/trash");
        }
        await deletePageForeverAction(id);
      }}
    />
  );
}
