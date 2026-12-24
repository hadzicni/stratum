"use client";

import type { Editor } from "@tiptap/core";
import { PlusIcon } from "lucide-react";

import { createPageAction } from "@/app/page-actions";
import { rememberPage, useLinkedPages } from "@/components/editor/page-mention";
import {
  SuggestionMenu,
  type Suggestion,
} from "@/components/editor/suggestion-menu";
import { PageIcon } from "@/components/page-icon";
import type { LinkedPage } from "@/db/pages";
import { LINK_OPENING, linkQuery } from "@/lib/editor/link-menu";
import { getPageTitle } from "@/lib/page-tree";
import { useRecentPages } from "@/lib/recent-pages";
import { findByName, getSearchWords } from "@/lib/search";

const MAX_PAGES = 7;

/** Offers pages to link to while the user types "[[" and a name. */
export function LinkMenu({
  editor,
  pageId,
}: {
  editor: Editor;
  pageId: string;
}) {
  const pages = useLinkedPages().filter(
    ({ id, trashed }) => id !== pageId && !trashed,
  );
  const recentIds = useRecentPages(pageId);

  function insert(page: LinkedPage, range: { from: number; to: number }) {
    rememberPage(page);
    editor
      .chain()
      .focus()
      .insertContentAt(range, [
        {
          type: "pageMention",
          attrs: { id: page.id, title: getPageTitle(page) },
        },
        { type: "text", text: " " },
      ])
      .run();
  }

  async function create(title: string, range: { from: number; to: number }) {
    linkQuery.close(editor);
    const { id } = await createPageAction(pageId, title);
    if (!id || editor.isDestroyed) {
      return;
    }
    // The user may have gone on writing in the meantime.
    const { doc, selection } = editor.state;
    const typed =
      range.to <= doc.content.size &&
      doc.textBetween(range.from, range.to, "\n", "\n");
    insert(
      { id, title, icon: null, trashed: false },
      typed === LINK_OPENING + title
        ? range
        : { from: selection.from, to: selection.from },
    );
  }

  const toSuggestion = (page: LinkedPage): Suggestion => ({
    id: page.id,
    icon: <PageIcon icon={page.icon} />,
    name: getPageTitle(page),
    pick: (range) => insert(page, range),
  });

  return (
    <SuggestionMenu
      editor={editor}
      query={linkQuery}
      label="Pages"
      width={288}
      empty="Type the name of a page."
      getGroups={(text) => {
        const words = getSearchWords(text);
        const recent = recentIds.flatMap(
          (id) => pages.find((page) => page.id === id) ?? [],
        );
        const found =
          words.length > 0
            ? findByName(pages, words, getPageTitle)
            : [...new Set([...recent, ...pages])];
        const title = text.trim();
        const exists = pages.some(
          (page) => page.title.toLowerCase() === title.toLowerCase(),
        );
        return [
          {
            title: "Link to a page",
            suggestions: found.slice(0, MAX_PAGES).map(toSuggestion),
          },
          {
            title: "New",
            titleHidden: true,
            suggestions:
              title && !exists
                ? [
                    {
                      id: "new",
                      icon: <PlusIcon className="mx-0.5" />,
                      name: <>New page &ldquo;{title}&rdquo;</>,
                      detail: "Inside this one",
                      pick: (range) => create(title, range),
                    },
                  ]
                : [],
          },
        ];
      }}
    />
  );
}
