import { useState } from "react";
import {
  CopyPlusIcon,
  CornerDownRightIcon,
  CornerLeftUpIcon,
  FileDownIcon,
  FileSymlinkIcon,
  HistoryIcon,
  LinkIcon,
  StarIcon,
  StarOffIcon,
  Trash2Icon,
} from "lucide-react";

import { movePageAction, setPageFavoriteAction } from "@/actions/pages";
import {
  type ActionsProps,
  findActions,
} from "@/components/commands/command-actions";
import { CommandList } from "@/components/commands/command-list";
import { PageIcon } from "@/components/pages/page-icon";
import { HighlightedText } from "@/components/search/highlighted-text";
import { useOfferUndo } from "@/components/shared/undo";
import type { PageSummary } from "@/db/pages/page-queries";
import { useCopyLink } from "@/hooks/use-copy-link";
import { useDuplicatePage } from "@/hooks/use-duplicate-page";
import { useServerChange } from "@/hooks/use-server-change";
import { useTrashPage } from "@/hooks/use-trash-page";
import { downloadPage } from "@/lib/files/download";
import {
  getAncestors,
  getPageTitle,
  getSubtreeIds,
  listInTreeOrder,
} from "@/lib/pages/page-tree";
import { sortByRecent } from "@/lib/recent";
import { findByName, getSearchWords } from "@/lib/search";

/** Copies or marks a page that was found, or leads to where it can move. */
export function PageActions({
  page,
  open,
  onVersions,
  onMove,
  onBack,
  onClose,
}: ActionsProps & {
  page: PageSummary;
  onVersions: () => void;
  onMove: () => void;
}) {
  const [text, setText] = useState("");
  const copyLink = useCopyLink();
  const duplicatePage = useDuplicatePage();
  const trashPage = useTrashPage();
  const [, startChange] = useServerChange();
  const title = getPageTitle(page);
  const favorite = page.favoritedAt !== null;

  function run(action: () => Promise<void>) {
    onClose();
    startChange(action);
  }

  return (
    <CommandList
      label={`Actions for "${title}"`}
      placeholder="Find an action"
      subject={{
        icon: <PageIcon icon={page.icon} isFolder={page.isFolder} />,
        title,
        onBack,
      }}
      text={text}
      onText={setText}
      empty="Nothing fits."
      sections={[
        {
          title: "Page",
          titleHidden: true,
          options: findActions(
            [
              {
                id: "open",
                name: "Open",
                icon: <CornerDownRightIcon />,
                run: open,
              },
              // The note of a day stays with its day.
              ...(page.day
                ? []
                : [
                    {
                      id: "move",
                      name: "Move into a page or folder",
                      icon: <FileSymlinkIcon />,
                      run: onMove,
                      more: onMove,
                    },
                  ]),
              {
                id: "favorite",
                name: favorite ? "Remove from favorites" : "Add to favorites",
                icon: favorite ? <StarOffIcon /> : <StarIcon />,
                run: () => run(() => setPageFavoriteAction(page.id, !favorite)),
              },
              {
                id: "copy-link",
                name: "Copy link",
                icon: <LinkIcon />,
                run() {
                  onClose();
                  void copyLink(page.id);
                },
              },
              {
                id: "duplicate",
                name: "Duplicate",
                icon: <CopyPlusIcon />,
                run: () => run(() => duplicatePage(page)),
              },
              ...(page.isFolder
                ? []
                : [
                    {
                      id: "download",
                      name: "Download as Markdown",
                      icon: <FileDownIcon />,
                      run() {
                        onClose();
                        downloadPage(page.id);
                      },
                    },
                    {
                      id: "versions",
                      name: "Earlier versions",
                      icon: <HistoryIcon />,
                      run: onVersions,
                    },
                  ]),
              {
                id: "trash",
                name: "Move to trash",
                icon: <Trash2Icon />,
                run: () => run(() => trashPage(page)),
              },
            ],
            text,
          ),
        },
      ]}
      onClose={onClose}
    />
  );
}

/** Lets the user choose the page or folder that a page moves into. */
export function MovePageActions({
  page,
  pages,
  recentIds,
  onBack,
  onClose,
}: Omit<ActionsProps, "open"> & {
  page: PageSummary;
  pages: PageSummary[];
  recentIds: string[];
}) {
  const [text, setText] = useState("");
  const [, startMove] = useServerChange();
  const offerUndo = useOfferUndo();
  const title = getPageTitle(page);
  const words = getSearchWords(text);
  const excluded = getSubtreeIds(pages, page.id);
  const targets = listInTreeOrder(pages).filter(
    ({ id, day }) => !excluded.has(id) && id !== page.parentId && !day,
  );
  const found = sortByRecent(
    words.length ? findByName(targets, words, getPageTitle) : targets,
    recentIds,
    ({ id }) => id,
  );

  function moveTo(target: PageSummary | null) {
    const siblings = pages.filter(({ parentId }) => parentId === page.parentId);
    const next = siblings[siblings.indexOf(page) + 1];
    onClose();
    startMove(async () => {
      offerUndo(null);
      const { moved } = await movePageAction(page.id, target?.id ?? null, null);
      offerUndo(
        moved
          ? {
              message: target
                ? `Moved "${title}" into "${getPageTitle(target)}"`
                : `Moved "${title}" to the top level`,
              undo: async () => {
                await movePageAction(page.id, page.parentId, next?.id ?? null);
              },
            }
          : { message: "The page was not moved." },
      );
    });
  }

  return (
    <CommandList
      label={`Move "${title}" into`}
      placeholder="Move into page or folder"
      subject={{
        icon: <PageIcon icon={page.icon} isFolder={page.isFolder} />,
        title,
        onBack,
      }}
      text={text}
      onText={setText}
      empty={words.length ? "Nothing found." : "There is nothing to move into."}
      sections={[
        {
          title: "Move into",
          options: [
            ...(page.parentId && !words.length
              ? [
                  {
                    id: "top",
                    icon: <CornerLeftUpIcon />,
                    label: "Top level",
                    run: () => moveTo(null),
                  },
                ]
              : []),
            ...found.map((target) => ({
              id: target.id,
              icon: <PageIcon icon={target.icon} isFolder={target.isFolder} />,
              label: (
                <HighlightedText text={getPageTitle(target)} words={words} />
              ),
              detail: getAncestors(pages, target.id)
                .map(getPageTitle)
                .join(" / "),
              run: () => moveTo(target),
            })),
          ],
        },
      ]}
      onClose={onClose}
    />
  );
}
