"use client";

import {
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
} from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CopyPlusIcon,
  CornerUpRightIcon,
  FileDownIcon,
  FoldHorizontalIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  HistoryIcon,
  LayoutTemplateIcon,
  LinkIcon,
  LockIcon,
  LockOpenIcon,
  PencilIcon,
  PlusIcon,
  StarIcon,
  StarOffIcon,
  TextSearchIcon,
  Trash2Icon,
  UnfoldHorizontalIcon,
} from "lucide-react";

import { setPageFavoriteAction, setPageWideAction } from "@/actions/pages";
import { MovePageDialog } from "@/components/pages/move-page-dialog";
import { useNewFolder } from "@/components/pages/new-folder";
import { useCreatePage } from "@/components/pages/new-page";
import { PageCoverItems } from "@/components/pages/page-cover";
import { RenamePageDialog } from "@/components/pages/rename-page-dialog";
import {
  PageHistoryLines,
  PageLengthLine,
} from "@/components/shared/history-lines";
import { NewTabItem } from "@/components/shared/new-tab-item";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import type { PageSummary } from "@/db/pages/page-queries";
import type { Page } from "@/db/schema";
import type { useContextMenu } from "@/hooks/use-context-menu";
import { useCopyLink } from "@/hooks/use-copy-link";
import { useDuplicatePage } from "@/hooks/use-duplicate-page";
import { usePageLock } from "@/hooks/use-page-lock";
import { useSaveTemplate } from "@/hooks/use-save-template";
import { useServerChange } from "@/hooks/use-server-change";
import { useTrashPage } from "@/hooks/use-trash-page";
import { downloadPage } from "@/lib/files/download";
import { openFind } from "@/lib/pages/open-find";
import { getStepTarget, type MoveTarget } from "@/lib/pages/page-tree";
import { getVersionsHref } from "@/lib/pages/page-versions";

/** Everything that can be done with a page or folder. */
export function PageMenu({
  page,
  pages,
  trigger,
  contextMenu,
  onMove,
  onAddInside,
  onOpen,
  cover,
  open,
  history,
}: {
  page: PageSummary;
  pages: PageSummary[];
  /** Missing if it only opens at the pointer. */
  trigger?: ReactElement;
  contextMenu?: ReturnType<typeof useContextMenu>;
  onMove: (id: string, target: MoveTarget) => void;
  /** Called when a page is created inside this one. */
  onAddInside?: () => void;
  /** Opens a folder, where a click on it only unfolds it. */
  onOpen?: () => void;
  /** Where the cover is shown, what can be done with it. */
  cover?: ComponentProps<typeof PageCoverItems>["cover"];
  /** The page itself, if it is the one that is open. */
  open?: { page: Page; words: number };
  /** Says when the page was created and last edited. */
  history?: Omit<ComponentProps<typeof PageHistoryLines>, "id">;
}) {
  const historyId = useId();
  const router = useRouter();
  const [dialog, setDialog] = useState<"move" | "rename">();
  const { createPage } = useCreatePage();
  const newFolder = useNewFolder();
  const copyLink = useCopyLink();
  const duplicatePage = useDuplicatePage();
  const saveTemplate = useSaveTemplate();
  const trashPage = useTrashPage();
  const [, startChange] = useServerChange();
  const favorite = page.favoritedAt !== null;
  const finding = useRef(false);

  return (
    <>
      <Menu {...contextMenu?.menu}>
        {trigger && <MenuTrigger render={trigger} />}
        <MenuContent
          anchor={contextMenu?.anchor}
          finalFocus={() => {
            // The search in the page has the focus by then.
            const isFinding = finding.current;
            finding.current = false;
            return !isFinding;
          }}
          aria-describedby={history && historyId}
        >
          {onOpen && (
            <MenuItem onClick={onOpen}>
              <FolderOpenIcon />
              Open
            </MenuItem>
          )}
          {contextMenu && !page.isFolder && (
            <NewTabItem href={`/pages/${page.id}`} />
          )}
          <MenuItem
            onClick={() => {
              onAddInside?.();
              createPage(page.id);
            }}
          >
            <PlusIcon />
            Add page inside
          </MenuItem>
          {page.isFolder && (
            <MenuItem onClick={() => newFolder(page.id)}>
              <FolderPlusIcon />
              Add folder inside
            </MenuItem>
          )}
          <MenuItem onClick={() => setDialog("rename")}>
            <PencilIcon />
            Rename
          </MenuItem>
          {cover && <PageCoverItems cover={cover} />}
          {open && !page.isFolder && (
            <OpenPageItems
              page={open.page}
              onFind={() => {
                finding.current = true;
                openFind();
              }}
            />
          )}
          <MenuItem
            onClick={() =>
              startChange(() => setPageFavoriteAction(page.id, !favorite))
            }
          >
            {favorite ? <StarOffIcon /> : <StarIcon />}
            {favorite ? "Remove from favorites" : "Add to favorites"}
          </MenuItem>
          <MenuItem onClick={() => copyLink(page.id)}>
            <LinkIcon />
            Copy link
          </MenuItem>
          <MenuItem onClick={() => startChange(() => duplicatePage(page))}>
            <CopyPlusIcon />
            Duplicate
          </MenuItem>
          {!page.isFolder && (
            <>
              <MenuItem onClick={() => startChange(() => saveTemplate(page))}>
                <LayoutTemplateIcon />
                Save as template
              </MenuItem>
              <MenuItem onClick={() => downloadPage(page.id)}>
                <FileDownIcon />
                Download as Markdown
              </MenuItem>
              <MenuItem
                onClick={() =>
                  router.push(getVersionsHref(page.id), {
                    transitionTypes: [VIEW_CHANGE],
                  })
                }
              >
                <HistoryIcon />
                Earlier versions
              </MenuItem>
            </>
          )}
          <MenuSeparator />
          {/* The note of a day stays with its day. */}
          {!page.day && (
            <>
              <StepItems page={page} pages={pages} onMove={onMove} />
              <MenuItem onClick={() => setDialog("move")}>
                <CornerUpRightIcon />
                Move to…
              </MenuItem>
              <MenuSeparator />
            </>
          )}
          <MenuItem onClick={() => startChange(() => trashPage(page))}>
            <Trash2Icon />
            Move to trash
          </MenuItem>
          {history && (
            <>
              <MenuSeparator />
              <p
                id={historyId}
                className="grid px-2 py-1.5 text-sm text-muted-foreground"
              >
                <PageHistoryLines id={page.id} {...history} />
                {open && <PageLengthLine id={page.id} words={open.words} />}
              </p>
            </>
          )}
        </MenuContent>
      </Menu>
      <MovePageDialog
        page={page}
        pages={pages}
        open={dialog === "move"}
        onOpenChange={() => setDialog(undefined)}
        onMove={(parentId) => onMove(page.id, { parentId, beforeId: null })}
      />
      <RenamePageDialog
        page={page}
        open={dialog === "rename"}
        onOpenChange={() => setDialog(undefined)}
      />
    </>
  );
}

/** What only makes sense for the page in front of the user. */
function OpenPageItems({ page, onFind }: { page: Page; onFind: () => void }) {
  const toggleLock = usePageLock(page);
  const [, startChange] = useServerChange();
  const { id, isWide, isLocked } = page;
  return (
    <>
      {!isLocked && (
        <MenuItem onClick={onFind}>
          <TextSearchIcon />
          Find and replace
        </MenuItem>
      )}
      <MenuItem
        className="max-md:hidden"
        onClick={() => startChange(() => setPageWideAction(id, !isWide))}
      >
        {isWide ? <FoldHorizontalIcon /> : <UnfoldHorizontalIcon />}
        {isWide ? "Narrow text" : "Full width"}
      </MenuItem>
      <MenuItem onClick={toggleLock}>
        {isLocked ? <LockOpenIcon /> : <LockIcon />}
        {isLocked ? "Unlock" : "Lock"}
      </MenuItem>
    </>
  );
}

/** Moves a page by one place. The places are only looked up while the menu is open. */
function StepItems({
  page,
  pages,
  onMove,
}: Pick<ComponentProps<typeof PageMenu>, "page" | "pages" | "onMove">) {
  const up = getStepTarget(pages, page.id, "up");
  const down = getStepTarget(pages, page.id, "down");
  return (
    <>
      <MenuItem disabled={!up} onClick={() => up && onMove(page.id, up)}>
        <ArrowUpIcon />
        Move up
      </MenuItem>
      <MenuItem disabled={!down} onClick={() => down && onMove(page.id, down)}>
        <ArrowDownIcon />
        Move down
      </MenuItem>
    </>
  );
}
