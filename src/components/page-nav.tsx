"use client";

import {
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Collapsible } from "@base-ui/react/collapsible";
import {
  ChevronRightIcon,
  EllipsisIcon,
  FolderPlusIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";

import { movePageAction } from "@/app/page-actions";
import { useNewFolder } from "@/components/new-folder";
import { useCreatePage } from "@/components/new-page";
import { PageIcon } from "@/components/page-icon";
import { PageMenu } from "@/components/page-menu";
import { SidebarLink, SidebarTrigger } from "@/components/sidebar-link";
import { SidebarSection } from "@/components/sidebar-section";
import { Button } from "@/components/ui/button";
import { VIEW_CHANGE } from "@/components/view-link";
import type { PageSummary } from "@/db/pages";
import { useExpandedPages } from "@/lib/expanded-pages";
import {
  buildPageTree,
  getAncestors,
  getPageTitle,
  getSubtreeIds,
  movePageInList,
  type MoveTarget,
  type PageTree,
} from "@/lib/page-tree";
import { cn } from "@/lib/utils";
import { useServerChange } from "@/lib/use-server-change";

const MAX_INDENT_LEVEL = 7;
const EXPAND_AFTER_MS = 600;

type DropPlace = "before" | "inside" | "after";
type Drop = { id: string; place: DropPlace };

export function PageNav({ pages: savedPages }: { pages: PageSummary[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const currentId = pathname.startsWith("/pages/")
    ? pathname.slice("/pages/".length)
    : undefined;
  const [, startMove] = useServerChange();
  const [pages, movePage] = useOptimistic(
    savedPages,
    (current, { id, target }: { id: string; target: MoveTarget }) =>
      movePageInList(current, id, target),
  );
  const tree = useMemo(() => buildPageTree(pages), [pages]);
  const nested = tree.some((page) => page.isFolder || page.children.length > 0);
  const favorites = pages
    .filter((page) => page.favoritedAt)
    .sort((a, b) => a.favoritedAt!.getTime() - b.favoritedAt!.getTime());
  const { createPage, creating } = useCreatePage();
  const newFolder = useNewFolder();
  const { expanded, setExpanded } = useExpandedPages();
  // The tree unfolds when the user asks for it, not when it is loaded.
  const [unfolds, setUnfolds] = useState(false);

  function unfold(ids: string[], open: boolean) {
    setUnfolds(true);
    setExpanded(ids, open);
  }

  // Shows where the current page is. The user can still collapse it again.
  useEffect(() => {
    if (currentId) {
      setExpanded(
        getAncestors(savedPages, currentId).map(({ id }) => id),
        true,
      );
    }
    // Only when another page opens or the current one moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId, savedPages.find(({ id }) => id === currentId)?.parentId]);

  function handleMove(id: string, target: MoveTarget) {
    if (target.parentId) {
      unfold([target.parentId], true);
    }
    startMove(async () => {
      movePage({ id, target });
      await movePageAction(id, target.parentId, target.beforeId);
    });
  }

  const drag = usePageDrag({
    pages,
    onMove: handleMove,
    onHold: (id) => unfold([id], true),
  });

  const renderPages = (nodes: PageTree<PageSummary>[], level: number) => (
    <ul
      data-unfolds={level === 0 && unfolds ? "" : undefined}
      className={cn(
        "space-y-px",
        // Room for the arrows, only when there are any.
        level === 0 &&
          (nested
            ? "[--gutter:1.125rem] pointer-coarse:[--gutter:1.5rem]"
            : "[--gutter:0rem]"),
      )}
    >
      {nodes.map((page) => {
        const title = getPageTitle(page);
        // A folder also opens when it is empty.
        const folds = page.isFolder || page.children.length > 0;
        const open = expanded.has(page.id) && folds;
        const itemClass =
          // The ring is inside, since what unfolds cuts off what is around it.
          "gap-2 focus-visible:-outline-offset-2 pl-[calc(var(--indent)+var(--gutter)+0.5rem)] group-hover/page:pr-14 group-has-focus-visible/page:pr-14 group-has-data-popup-open/page:pr-14 pointer-coarse:pr-10!";
        const indent = (level: number) =>
          ({
            "--indent": `${Math.min(level, MAX_INDENT_LEVEL) * 0.875}rem`,
          }) as CSSProperties;
        const chevron = (
          <ChevronRightIcon
            className={cn(
              "size-3.5 transition-transform duration-calm",
              open && "rotate-90",
            )}
          />
        );
        const drop = drag.drop?.id === page.id ? drag.drop.place : undefined;
        return (
          <Collapsible.Root
            key={page.id}
            open={open}
            onOpenChange={(open) => unfold([page.id], open)}
            render={<li />}
          >
            <div
              className={cn(
                "group/page relative flex items-center rounded-md",
                drag.draggedId === page.id && "opacity-40",
                drop === "inside" && "bg-accent",
              )}
              style={indent(level)}
              {...drag.getRowProps(page.id)}
            >
              {drop && drop !== "inside" && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute right-0 left-[calc(var(--indent)+0.5rem)] z-10 h-0.5 rounded-full bg-primary",
                    drop === "before" ? "-top-px" : "-bottom-px",
                  )}
                />
              )}
              {page.isFolder ? (
                // The whole row folds it.
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[calc(var(--indent)+0.25rem)] z-10 grid h-6 w-5 place-items-center text-muted-foreground pointer-coarse:left-(--indent) pointer-coarse:h-10 pointer-coarse:w-8"
                >
                  {chevron}
                </span>
              ) : (
                folds && (
                  <button
                    type="button"
                    aria-label={
                      open ? `Collapse "${title}"` : `Expand "${title}"`
                    }
                    aria-expanded={open}
                    className="absolute left-[calc(var(--indent)+0.25rem)] z-10 grid h-6 w-5 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_10%,transparent)] hover:text-sidebar-accent-foreground pointer-coarse:left-(--indent) pointer-coarse:h-10 pointer-coarse:w-8"
                    onClick={() => unfold([page.id], !open)}
                  >
                    {chevron}
                  </button>
                )
              )}
              {page.isFolder ? (
                <SidebarTrigger
                  current={page.id === currentId}
                  icon={
                    <PageIcon
                      icon={page.icon}
                      isFolder
                      open={open}
                      className="-ml-0.5"
                    />
                  }
                  className={itemClass}
                >
                  {title}
                </SidebarTrigger>
              ) : (
                <SidebarLink
                  href={`/pages/${page.id}`}
                  current={page.id === currentId}
                  icon={<PageIcon icon={page.icon} className="-ml-0.5" />}
                  draggable={false}
                  className={itemClass}
                >
                  {title}
                </SidebarLink>
              )}
              <div className="absolute right-1 flex opacity-0 group-hover/page:opacity-100 group-has-focus-visible/page:opacity-100 group-has-data-popup-open/page:opacity-100 pointer-coarse:opacity-100">
                <PageMenu
                  page={page}
                  pages={pages}
                  onMove={handleMove}
                  onAddInside={() => unfold([page.id], true)}
                  onOpen={
                    page.isFolder
                      ? () =>
                          router.push(`/pages/${page.id}`, {
                            transitionTypes: [VIEW_CHANGE],
                          })
                      : undefined
                  }
                  trigger={
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Actions for "${title}"`}
                      className="hover:bg-[color-mix(in_oklab,var(--foreground)_10%,transparent)] pointer-coarse:size-8"
                    >
                      <EllipsisIcon />
                    </Button>
                  }
                />
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Add page inside "${title}"`}
                  title="Add page inside"
                  className="hover:bg-[color-mix(in_oklab,var(--foreground)_10%,transparent)] pointer-coarse:hidden"
                  disabled={creating}
                  onClick={() => {
                    unfold([page.id], true);
                    createPage(page.id);
                  }}
                >
                  <PlusIcon />
                </Button>
              </div>
            </div>
            <Collapsible.Panel className="unfold">
              {page.children.length > 0 ? (
                renderPages(page.children, level + 1)
              ) : (
                <p
                  style={indent(level + 1)}
                  className="py-1 pl-[calc(var(--indent)+var(--gutter)+2.125rem)] text-sm text-muted-foreground"
                >
                  Nothing inside yet
                </p>
              )}
            </Collapsible.Panel>
          </Collapsible.Root>
        );
      })}
    </ul>
  );

  return (
    <>
      {favorites.length > 0 && (
        <SidebarSection title="Favorites">
          {favorites.map((page) => (
            <SidebarLink
              key={page.id}
              href={`/pages/${page.id}`}
              current={page.id === currentId}
              mark="current-favorite"
              icon={
                <PageIcon
                  icon={page.icon}
                  isFolder={page.isFolder}
                  className="-ml-0.5"
                />
              }
              className="gap-2"
            >
              {getPageTitle(page)}
            </SidebarLink>
          ))}
        </SidebarSection>
      )}
      <SidebarSection
        title="Pages"
        action={
          <div className="flex">
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="New folder"
              title="New folder"
              onClick={() => newFolder(null)}
            >
              <FolderPlusIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="New page"
              title="New page"
              disabled={creating}
              onClick={() => createPage(null)}
            >
              <PlusIcon />
            </Button>
          </div>
        }
      >
        {tree.length > 0 ? (
          renderPages(tree, 0)
        ) : (
          <p className="px-2 text-sm text-muted-foreground">
            Pages hold your notes and can contain other pages. Folders keep them
            together.
          </p>
        )}
        <SidebarLink
          href="/trash"
          current={pathname === "/trash"}
          icon={<Trash2Icon />}
          className="mt-1 text-muted-foreground"
        >
          Trash
        </SidebarLink>
      </SidebarSection>
    </>
  );
}

/** Lets the user drag pages before, after or into other pages. */
function usePageDrag({
  pages,
  onMove,
  onHold,
}: {
  pages: PageSummary[];
  onMove: (id: string, target: MoveTarget) => void;
  /** Called while a page is held over another one. */
  onHold: (id: string) => void;
}) {
  const [draggedId, setDraggedId] = useState<string>();
  const [drop, setDrop] = useState<Drop>();
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const blocked = useMemo(
    () => (draggedId ? getSubtreeIds(pages, draggedId) : new Set<string>()),
    [pages, draggedId],
  );

  function update(next: Drop | undefined) {
    if (next?.id === drop?.id && next?.place === drop?.place) {
      return;
    }
    clearTimeout(holdTimer.current);
    if (next?.place === "inside") {
      holdTimer.current = setTimeout(() => onHold(next.id), EXPAND_AFTER_MS);
    }
    setDrop(next);
  }

  function getTarget({ id, place }: Drop): MoveTarget {
    if (place === "inside") {
      return { parentId: id, beforeId: null };
    }
    const { parentId } = pages.find((page) => page.id === id)!;
    if (place === "before") {
      return { parentId, beforeId: id };
    }
    const siblings = pages.filter(
      (page) => page.parentId === parentId && page.id !== draggedId,
    );
    const index = siblings.findIndex((page) => page.id === id);
    return { parentId, beforeId: siblings[index + 1]?.id ?? null };
  }

  const getRowProps = (id: string) => ({
    draggable: true,
    onDragStart: (event: DragEvent) => {
      event.dataTransfer.effectAllowed = "move";
      // Firefox only starts dragging with some data.
      event.dataTransfer.setData("application/x-stratum-page", id);
      setDraggedId(id);
    },
    onDragOver: (event: DragEvent) => {
      if (!draggedId) {
        return;
      }
      if (blocked.has(id)) {
        update(undefined);
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const { top, height } = event.currentTarget.getBoundingClientRect();
      const position = (event.clientY - top) / height;
      update({
        id,
        place:
          position < 0.28 ? "before" : position > 0.72 ? "after" : "inside",
      });
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      if (draggedId && drop) {
        onMove(draggedId, getTarget(drop));
      }
      setDraggedId(undefined);
      update(undefined);
    },
    onDragEnd: () => {
      setDraggedId(undefined);
      update(undefined);
    },
  });

  return { draggedId, drop, getRowProps };
}
