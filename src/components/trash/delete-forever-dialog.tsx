"use client";

import { useRouter } from "next/navigation";

import { deletePageForeverAction } from "@/app/page-actions";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

export function DeleteForeverDialog({
  id,
  isFolder,
  open,
  onOpenChange,
  leavePage,
}: {
  id: string;
  isFolder: boolean;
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
      title={`Delete this ${isFolder ? "folder" : "page"} for good?`}
      description={
        isFolder
          ? "The folder and the pages that were deleted together with it, with their tasks, cannot be restored afterwards."
          : "The page, its tasks and the pages that were deleted together with it cannot be restored afterwards."
      }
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
