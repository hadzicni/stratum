"use client";

import {
  useOptimistic,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";

import { addListAction, moveListAction } from "@/app/actions";
import { Glide } from "@/components/glide";
import { ListIcon } from "@/components/list-icon";
import { NameDialog } from "@/components/name-dialog";
import { SidebarLink } from "@/components/sidebar-link";
import { SidebarSection } from "@/components/sidebar-section";
import { Button } from "@/components/ui/button";
import { VIEW_CHANGE } from "@/components/view-link";
import type { List } from "@/db/schema";
import { moveBefore } from "@/lib/board";
import { useCurrentPath } from "@/lib/current-path";
import { getDropIndex, startDrag } from "@/lib/drag";
import { MAX_LIST_NAME_LENGTH } from "@/lib/task-input";
import { useServerChange } from "@/lib/use-server-change";
import { cn } from "@/lib/utils";

type Move = { id: string; beforeId: string | null };

const move = (lists: List[], { id, beforeId }: Move) =>
  moveBefore(lists, id, beforeId);

export function ListNav({ lists: savedLists }: { lists: List[] }) {
  const pathname = useCurrentPath();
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
    const index = lists.findIndex((list) => list.id === id);
    const place = index + step;
    if (lists[place]) {
      handleMove(id, lists[step < 0 ? place : place + 1]?.id ?? null);
      setMoved(`Moved to ${place + 1} of ${lists.length}`);
    }
  }

  return (
    <SidebarSection
      title="Lists"
      action={
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="New list"
          title="New list"
          aria-haspopup="dialog"
          onClick={() => setAdding(true)}
        >
          <PlusIcon />
        </Button>
      }
    >
      <p role="status" className="sr-only">
        {moved}
      </p>
      <Glide within={root} selector="[data-glide^=list-]">
        <ul ref={root} className="space-y-px">
          {shown.map(({ id, name, icon }) => (
            <li
              key={id}
              data-list-id={id}
              data-glide={`list-${id}`}
              // The copy that is dragged is outside of the list.
              className="list-none rounded-lg"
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
            </li>
          ))}
        </ul>
      </Glide>
      {lists.length === 0 && (
        <p className="px-2 text-sm text-muted-foreground">
          Lists keep related tasks together.
        </p>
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
    </SidebarSection>
  );
}
