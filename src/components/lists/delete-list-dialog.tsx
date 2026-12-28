import { usePathname } from "next/navigation";

import { deleteListAction } from "@/actions/lists";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import type { List } from "@/db/schema";

/** Asks before a list is deleted, on its board or in the sidebar. */
export function DeleteListDialog({
  list: { id, name },
  open,
  onOpenChange,
}: {
  list: List;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete the list "${name}"?`}
      description="Its tasks are kept, without a list."
      confirmLabel="Delete list"
      onConfirm={() => deleteListAction(id, pathname === `/lists/${id}`)}
    />
  );
}
