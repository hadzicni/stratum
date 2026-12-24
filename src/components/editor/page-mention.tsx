"use client";

import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";

import { PageIcon } from "@/components/page-icon";
import { ViewLink } from "@/components/view-link";
import type { LinkedPage } from "@/db/pages";
import { PageMention } from "@/lib/editor/extensions";
import { getPageTitle } from "@/lib/page-tree";

/** The pages linked to in this tab, which are new before the page is loaded again. */
const addedPages = new Map<string, LinkedPage>();

export const rememberPage = (page: LinkedPage) => addedPages.set(page.id, page);

const LinkedPagesContext = createContext<LinkedPage[]>([]);

/** Gives the links in a text the current titles and icons of their pages. */
export const LinkedPagesProvider = ({
  pages,
  children,
}: {
  pages: LinkedPage[];
  children: ReactNode;
}) => <LinkedPagesContext value={pages}>{children}</LinkedPagesContext>;

export const useLinkedPages = () => useContext(LinkedPagesContext);

/** The icon lies in the space before the title, so that no line ends between them. */
const MentionTitle = ({
  icon,
  children,
}: {
  icon: string | null;
  children: ReactNode;
}) => (
  <span className="relative pl-[1.45em]">
    <PageIcon
      icon={icon}
      className="absolute top-[0.05em] left-0 size-[1.2em] text-[0.95em] [&_svg]:size-[1em] [&_svg]:text-muted-foreground"
    />
    {children}
  </span>
);

/** A link to another page of the user, with its icon and title. */
export function PageMentionLink({ id, title }: { id: string; title: string }) {
  const page =
    useLinkedPages().find((page) => page.id === id) ?? addedPages.get(id);
  if (!page) {
    return (
      <s className="page-mention" title="This page was deleted">
        <MentionTitle icon={null}>{getPageTitle({ title })}</MentionTitle>
      </s>
    );
  }
  return (
    <ViewLink
      href={`/pages/${id}`}
      draggable={false}
      className="page-mention"
      data-trashed={page.trashed ? "" : undefined}
    >
      <MentionTitle icon={page.icon}>{getPageTitle(page)}</MentionTitle>
      {page.trashed && <small> (in the trash)</small>}
    </ViewLink>
  );
}

const PageMentionView = ({ node }: ReactNodeViewProps) => (
  <NodeViewWrapper as="span">
    <PageMentionLink
      {...(node.attrs as ComponentProps<typeof PageMentionLink>)}
    />
  </NodeViewWrapper>
);

/** The link with the current title of its page, for the editor. */
export const PageMentionWithView = PageMention.extend({
  addNodeView() {
    return ReactNodeViewRenderer(PageMentionView, { as: "span" });
  },
  addKeyboardShortcuts() {
    return {
      // Follows the selected link.
      Enter: ({ editor }) => {
        const { selection } = editor.state;
        if (!editor.isActive(this.name)) {
          return false;
        }
        const element = editor.view.nodeDOM(selection.from);
        if (element instanceof HTMLElement) {
          element.querySelector("a")?.click();
        }
        return true;
      },
    };
  },
});
