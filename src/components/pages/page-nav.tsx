"use client";

import {
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Collapsible } from "@base-ui/react/collapsible";
import {
  ChevronRightIcon,
  EllipsisIcon,
  FolderPlusIcon,
  PlusIcon,
} from "lucide-react";

import { movePageAction } from "@/actions/pages";
import { SidebarFolder, SidebarLink } from "@/components/layout/sidebar-link";
import { SidebarSection } from "@/components/layout/sidebar-section";
import { useNewFolder } from "@/components/pages/new-folder";
import { useCreatePage } from "@/components/pages/new-page";
import { PageIcon } from "@/components/pages/page-icon";
import { PageMenu } from "@/components/pages/page-menu";
import { usePageDrag } from "@/components/pages/use-page-drag";
import { Glide } from "@/components/shared/glide";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import {
  SidebarGroupAction,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import type { PageSummary } from "@/db/pages/page-queries";
import { useContextMenu } from "@/hooks/use-context-menu";
import { useExpandedPages } from "@/hooks/use-expanded-pages";
import { useServerChange } from "@/hooks/use-server-change";
import {
  buildPageTree,
  getAncestors,
  getPageTitle,
  movePageInList,
  type MoveTarget,
  type PageTree,
} from "@/lib/pages/page-tree";
import { cn } from "@/lib/utils";

const MAX_INDENT_LEVEL = 7;

/** What the places of the pages depend on, so that nothing else makes them look for it. */
const getPlaces = (pages: PageSummary[]) =>
  pages
    .map(({ id, parentId, favoritedAt }) =>
      [id, parentId, favoritedAt?.getTime()].join(),
    )
    .join("\n");

export function PageNav({ pages: savedPages }: { pages: PageSummary[] }) {
  const pathname = usePathname();
  const router = useRouter();
  // Also while its versions are shown.
  const currentId = pathname.match(/^\/pages\/([^/]+)/)?.[1];
  const [, startMove] = useServerChange();
  const [pages, movePage] = useOptimistic(
    savedPages,
    (current, { id, target }: { id: string; target: MoveTarget }) =>
      movePageInList(current, id, target),
  );
  const tree = useMemo(() => buildPageTree(pages), [pages]);
  const places = useMemo(() => getPlaces(pages), [pages]);
  // Everything below a page makes room for it, also the lists.
  const sidebar = useRef<HTMLElement>(null);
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

  // One for all of them, since there can be very many.
  const contextMenu = useContextMenu();
  const [menuId, setMenuId] = useState<string>();
  const menuPage = pages.find(({ id }) => id === menuId);
  const isInMenu = (id: string) => contextMenu.menu.open && id === menuId;
  const openFolder = (id: string) =>
    router.push(`/pages/${id}`, { transitionTypes: [VIEW_CHANGE] });

  function handleContextMenu(event: MouseEvent<HTMLElement>, id: string) {
    setMenuId(id);
    contextMenu.onContextMenu(event);
  }

  const drag = usePageDrag({
    pages,
    onMove: handleMove,
    onHold: (id) => unfold([id], true),
  });

  const renderPages = (nodes: PageTree<PageSummary>[], level: number) => (
    <SidebarMenu data-unfolds={level === 0 && unfolds ? "" : undefined}>
      {nodes.map((page) => {
        const title = getPageTitle(page);
        // A folder also opens when it is empty.
        const folds = page.isFolder || page.children.length > 0;
        const open = expanded.has(page.id) && folds;
        const itemClass = cn(
          // The ring is inside, since what unfolds cuts off what is around it.
          "gap-2 pl-[calc(var(--indent)+0.5rem)] focus-visible:-outline-offset-2",
          // Room for the arrow and the actions next to it.
          folds
            ? "pr-7 group-hover/page:pr-20 group-has-focus-visible/page:pr-20 group-has-data-popup-open/page:pr-20 pointer-coarse:pr-18!"
            : "group-hover/page:pr-14 group-has-focus-visible/page:pr-14 group-has-data-popup-open/page:pr-14 pointer-coarse:pr-10!",
        );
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
        // Its favorite has the mark already.
        const marked = page.id === currentId && !page.favoritedAt;
        const drop = drag.drop?.id === page.id ? drag.drop.place : undefined;
        return (
          <Collapsible.Root
            key={page.id}
            open={open}
            onOpenChange={(open) => unfold([page.id], open)}
            render={<SidebarMenuItem data-glide={`page-${page.id}`} />}
          >
            <div
              className={cn(
                "group/page relative flex items-center rounded-md",
                drag.draggedId === page.id && "opacity-40",
                (drop === "inside" || isInMenu(page.id)) && "bg-accent",
              )}
              style={indent(level)}
              onContextMenu={(event) => handleContextMenu(event, page.id)}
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
                  className="pointer-events-none absolute right-1 z-10 grid size-6 place-items-center text-muted-foreground pointer-coarse:size-8"
                >
                  {chevron}
                </span>
              ) : (
                folds && (
                  <SidebarMenuAction
                    aria-label={
                      open ? `Collapse "${title}"` : `Expand "${title}"`
                    }
                    aria-expanded={open}
                    className="absolute right-1 z-10 aria-expanded:not-hover:bg-transparent aria-expanded:not-hover:text-muted-foreground"
                    onClick={() => unfold([page.id], !open)}
                  >
                    {chevron}
                  </SidebarMenuAction>
                )
              )}
              {page.isFolder ? (
                <SidebarFolder
                  current={page.id === currentId}
                  marked={marked}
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
                </SidebarFolder>
              ) : (
                <SidebarLink
                  href={`/pages/${page.id}`}
                  current={page.id === currentId}
                  marked={marked}
                  icon={<PageIcon icon={page.icon} className="-ml-0.5" />}
                  draggable={false}
                  className={itemClass}
                >
                  {title}
                </SidebarLink>
              )}
              <div
                className={cn(
                  "absolute flex opacity-0 group-hover/page:opacity-100 group-has-focus-visible/page:opacity-100 group-has-data-popup-open/page:opacity-100 pointer-coarse:opacity-100",
                  folds ? "right-7 pointer-coarse:right-9" : "right-1",
                )}
              >
                <PageMenu
                  page={page}
                  pages={pages}
                  onMove={handleMove}
                  onAddInside={() => unfold([page.id], true)}
                  onOpen={page.isFolder ? () => openFolder(page.id) : undefined}
                  trigger={
                    <SidebarMenuAction aria-label={`Actions for "${title}"`}>
                      <EllipsisIcon />
                    </SidebarMenuAction>
                  }
                />
                <SidebarMenuAction
                  aria-label={`Add page inside "${title}"`}
                  title="Add page inside"
                  className="pointer-coarse:hidden"
                  disabled={creating}
                  onClick={() => {
                    unfold([page.id], true);
                    createPage(page.id);
                  }}
                >
                  <PlusIcon />
                </SidebarMenuAction>
              </div>
            </div>
            <Collapsible.Panel className="unfold" data-glide-clip="">
              {page.children.length > 0 ? (
                renderPages(page.children, level + 1)
              ) : (
                <p
                  style={indent(level + 1)}
                  className="py-1 pl-[calc(var(--indent)+2.125rem)] text-sm text-muted-foreground"
                >
                  Nothing inside yet
                </p>
              )}
            </Collapsible.Panel>
          </Collapsible.Root>
        );
      })}
    </SidebarMenu>
  );

  return (
    <Glide
      within={sidebar}
      on={places}
      selector="[data-glide^=group-], [data-glide^=favorite-], [data-glide^=page-]"
    >
      {favorites.length > 0 && (
        <SidebarSection title="Favorites">
          <SidebarMenu>
            {favorites.map((page) => (
              <SidebarMenuItem
                key={page.id}
                data-glide={`favorite-${page.id}`}
                className={cn("rounded-md", isInMenu(page.id) && "bg-accent")}
                onContextMenu={(event) => handleContextMenu(event, page.id)}
              >
                <SidebarLink
                  href={`/pages/${page.id}`}
                  current={page.id === currentId}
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
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarSection>
      )}
      <SidebarSection
        ref={(section) => {
          sidebar.current =
            section?.closest<HTMLElement>("[data-slot=sidebar-content]") ??
            null;
        }}
        title="Pages"
        action={
          <div className="flex">
            <SidebarGroupAction
              aria-label="New folder"
              onClick={() => newFolder(null)}
            >
              <FolderPlusIcon />
            </SidebarGroupAction>
            <SidebarGroupAction
              aria-label="New page"
              disabled={creating}
              onClick={() => createPage(null)}
            >
              <PlusIcon />
            </SidebarGroupAction>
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
      </SidebarSection>
      {menuPage && (
        <PageMenu
          page={menuPage}
          pages={pages}
          contextMenu={contextMenu}
          onMove={handleMove}
          onAddInside={() => unfold([menuPage.id], true)}
          onOpen={menuPage.isFolder ? () => openFolder(menuPage.id) : undefined}
        />
      )}
    </Glide>
  );
}
