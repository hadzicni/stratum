"use client";

import {
  useOptimistic,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";

import { addListAction, moveListAction } from "@/actions/lists";
import { SidebarLink } from "@/components/layout/sidebar-link";
import { SidebarSection } from "@/components/layout/sidebar-section";
import { ListContextMenu } from "@/components/lists/list-context-menu";
import { ListIcon } from "@/components/lists/list-icon";
import { Glide } from "@/components/shared/glide";
import { NameDialog } from "@/components/shared/name-dialog";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import {
  SidebarGroupAction,
  SidebarMenu,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import type { List } from "@/db/schema";
import { useContextMenu } from "@/hooks/use-context-menu";
import { useServerChange } from "@/hooks/use-server-change";
import { getDropIndex, startDrag } from "@/lib/motion/drag";
import { moveBefore } from "@/lib/tasks/board";
import { MAX_LIST_NAME_LENGTH } from "@/lib/tasks/task-input";
import { cn } from "@/lib/utils";

type Move = { id: string; beforeId: string | null };

const move = (lists: List[], { id, beforeId }: Move) =>
  moveBefore(lists, id, beforeId);

export function ListNav({ lists: savedLists }: { lists: List[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const root = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<{ id: string; beforeId?: string | null }>();
  // What a screen reader says after a list was moved with the keyboard.
  const [moved, setMoved] = useState("");
  const [, startMove] = useServerChange();
  const [lists, showMove] = useOptimistic(savedLists, move);
  const shown =
    drag?.beforeId === undefined
      ? lists
      : move(lists, { id: drag.id, beforeId: drag.beforeId });

  function handleMove(id: string, beforeId: string | null) {
    startMove(async () => {
      showMove({ id, beforeId });
      await moveListAction(id, beforeId);
    });
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>, id: string) {
    startDrag<string | null>(event.nativeEvent, event.currentTarget, {
      name: `list-${id}`,
      root: root.current!,
      findTarget: (_pointer, box) => {
        const rows = [
          ...root.current!.querySelectorAll<HTMLElement>("[data-list-id]"),
        ].filter((row) => row.dataset.listId !== id);
        const index = getDropIndex(
          rows.map((row) => row.offsetHeight),
          1,
          box.top + box.height / 2 - root.current!.getBoundingClientRect().top,
        );
        return rows[index]?.dataset.listId ?? null;
      },
      onTarget: (beforeId) => setDrag({ id, beforeId }),
      onEnd: (beforeId) =>
        flushSync(() => {
          setDrag(undefined);
          const next = lists[lists.findIndex((list) => list.id === id) + 1];
          if (beforeId !== undefined && beforeId !== (next?.id ?? null)) {
            handleMove(id, beforeId);
          }
        }),
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>, id: string) {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step || !event.altKey || event.metaKey || event.ctrlKey) {
      return;
    }
    event.preventDefault();
    getMove(id, step)?.();
  }

  /** Moves a list by one place, or nothing at the end. */
  function getMove(id: string, step: number) {
    const place = lists.findIndex((list) => list.id === id) + step;
    return (
      lists[place] &&
      (() => {
        handleMove(id, lists[step < 0 ? place : place + 1]?.id ?? null);
        setMoved(`Moved to ${place + 1} of ${lists.length}`);
      })
    );
  }

  const contextMenu = useContextMenu();
  const [menuId, setMenuId] = useState<string>();
  const menuList = lists.find(({ id }) => id === menuId);

  return (
    <>
      <SidebarSection
        title="Lists"
        action={
          <SidebarGroupAction
            aria-label="New list"
            aria-haspopup="dialog"
            onClick={() => setAdding(true)}
          >
            <PlusIcon />
          </SidebarGroupAction>
        }
      >
        <p role="status" className="sr-only">
          {moved}
        </p>
        <Glide
          within={root}
          // With the group, since what is in something new only comes along with it.
          selector="[data-glide=group-Lists], [data-glide^=list-]"
        >
          <SidebarMenu ref={root}>
            {shown.map(({ id, name, icon }) => (
              <SidebarMenuItem
                key={id}
                data-list-id={id}
                data-glide={`list-${id}`}
                // The copy that is dragged is outside of the list.
                className={cn(
                  "list-none rounded-lg",
                  contextMenu.menu.open && id === menuId && "bg-accent",
                )}
                onContextMenu={(event) => {
                  setMenuId(id);
                  contextMenu.onContextMenu(event);
                }}
                onPointerDown={(event) => handlePointerDown(event, id)}
                onKeyDown={(event) => handleKeyDown(event, id)}
              >
                <SidebarLink
                  href={`/lists/${id}`}
                  current={pathname === `/lists/${id}`}
                  icon={<ListIcon icon={icon} />}
                  draggable={false}
                  aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                  className={cn(
                    "select-none [-webkit-touch-callout:none]",
                    drag?.id === id && "invisible",
                  )}
                >
                  {name}
                </SidebarLink>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </Glide>
        {lists.length === 0 && (
          <p className="px-2 text-sm text-muted-foreground">
            Lists keep related tasks together.
          </p>
        )}
      </SidebarSection>
      {menuList && (
        <ListContextMenu
          list={menuList}
          contextMenu={contextMenu}
          onUp={getMove(menuList.id, -1)}
          onDown={getMove(menuList.id, 1)}
        />
      )}
      <NameDialog
        open={adding}
        onOpenChange={setAdding}
        title="New list"
        placeholder="Such as Home or Groceries"
        maxLength={MAX_LIST_NAME_LENGTH}
        save={async (name) => {
          const { id, error } = await addListAction(name);
          if (id) {
            router.push(`/lists/${id}`, { transitionTypes: [VIEW_CHANGE] });
          }
          return { error };
        }}
      />
    </>
  );
}
