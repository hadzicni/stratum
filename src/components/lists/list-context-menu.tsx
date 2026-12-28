import { useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";

import { renameListAction } from "@/actions/lists";
import { DeleteListDialog } from "@/components/lists/delete-list-dialog";
import { NameDialog } from "@/components/shared/name-dialog";
import { NewTabItem } from "@/components/shared/new-tab-item";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
} from "@/components/ui/menu";
import type { List } from "@/db/schema";
import type { useContextMenu } from "@/hooks/use-context-menu";
import { MAX_LIST_NAME_LENGTH } from "@/lib/tasks/task-input";

/** What can be done with a list in the sidebar, at the pointer. */
export function ListContextMenu({
  list,
  contextMenu: { menu, anchor },
  onUp,
  onDown,
}: {
  list: List;
  contextMenu: ReturnType<typeof useContextMenu>;
  /** Missing at the ends. */
  onUp?: () => void;
  onDown?: () => void;
}) {
  const [dialog, setDialog] = useState<"rename" | "delete">();
  const { id, name } = list;
  return (
    <>
      <Menu {...menu}>
        <MenuContent anchor={anchor}>
          <NewTabItem href={`/lists/${id}`} />
          <MenuItem onClick={() => setDialog("rename")}>
            <PencilIcon />
            Rename
          </MenuItem>
          <MenuSeparator />
          <MenuItem disabled={!onUp} onClick={onUp}>
            <ArrowUpIcon />
            Move up
          </MenuItem>
          <MenuItem disabled={!onDown} onClick={onDown}>
            <ArrowDownIcon />
            Move down
          </MenuItem>
          <MenuSeparator />
          <MenuItem onClick={() => setDialog("delete")}>
            <Trash2Icon />
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>
      <NameDialog
        open={dialog === "rename"}
        onOpenChange={() => setDialog(undefined)}
        title="Rename list"
        name={name}
        placeholder="Such as Home or Groceries"
        maxLength={MAX_LIST_NAME_LENGTH}
        save={(name) => renameListAction(id, name)}
      />
      <DeleteListDialog
        list={list}
        open={dialog === "delete"}
        onOpenChange={() => setDialog(undefined)}
      />
    </>
  );
}
