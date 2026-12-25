"use client";

import { useEffect, useState, type ReactNode } from "react";
import { EllipsisIcon, PencilIcon, Trash2Icon } from "lucide-react";

import {
  deleteListAction,
  renameListAction,
  setListIconAction,
} from "@/actions/lists";
import { ListIcon } from "@/components/lists/list-icon";
import { ListNameForm } from "@/components/lists/list-name-form";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { IconPicker } from "@/components/shared/icon-picker";
import { viewHeadClass, ViewTools } from "@/components/shared/view-head";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { List } from "@/db/schema";
import { useServerChange } from "@/hooks/use-server-change";

/** The name of a list and what one can do with it, above its board. */
export function ListHeader({
  list: { id, name, icon },
  action,
  children,
}: {
  list: List;
  /** Next to "New task". */
  action: ReactNode;
  /** A line below the name. */
  children: ReactNode;
}) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pickingIcon, setPickingIcon] = useState(false);
  const [, startChange] = useServerChange();

  // Next.js keeps hidden pages, so close the picker when leaving.
  useEffect(() => () => setPickingIcon(false), []);

  if (renaming) {
    return (
      <div className={viewHeadClass}>
        <ListNameForm
          name={name}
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
    <header className={viewHeadClass}>
      <div className="mr-auto min-w-0">
        <div className="flex items-center gap-1.5">
          <Popover open={pickingIcon} onOpenChange={setPickingIcon}>
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="-ml-1 shrink-0 text-muted-foreground md:size-9 [&_svg]:size-5 md:[&_svg]:size-6"
                  aria-label="Change icon"
                  title="Change icon"
                >
                  <ListIcon icon={icon} />
                </Button>
              }
            />
            <PopoverContent label="Choose an icon">
              <IconPicker
                current={icon}
                onSelect={(icon) => {
                  setPickingIcon(false);
                  startChange(() => setListIconAction(id, icon));
                }}
              />
            </PopoverContent>
          </Popover>
          <h1 className="truncate font-title text-title">{name}</h1>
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
      <ViewTools>{action}</ViewTools>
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
