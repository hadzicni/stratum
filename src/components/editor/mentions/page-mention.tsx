"use client";

import type { ReactNode } from "react";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";

import {
  useLinkedPage,
  useLinks,
} from "@/components/editor/mentions/links-context";
import { PageIcon } from "@/components/pages/page-icon";
import { WithPagePreview } from "@/components/pages/page-preview";
import { ProjectIcon } from "@/components/projects/project-icon";
import { ViewLink } from "@/components/shared/view-link";
import { PageMention } from "@/lib/editor/extensions";
import { getPageTitle } from "@/lib/pages/page-tree";

/** The icon lies in the space before the title, so that no line ends between them. */
const MentionTitle = ({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) => (
  <span className="relative pl-[1.45em]">
    <span className="absolute top-[0.05em] left-0 grid size-[1.2em] place-items-center [&_svg]:size-[0.95em] [&_svg]:text-muted-foreground">
      {icon}
    </span>
    {children}
  </span>
);

/** A link to another page of the user, with its icon and title. */
export function PageMentionLink({
  id,
  title,
  selected,
}: {
  id: string;
  title: string;
  /** Whether it is selected in the editor. */
  selected?: boolean;
}) {
  const page = useLinkedPage(id);
  const isProject = useLinks().projects.some(({ pageId }) => pageId === id);
  if (!page) {
    return (
      <s className="page-mention" title="This page was deleted">
        <MentionTitle icon={<PageIcon icon={null} />}>
          {getPageTitle({ title })}
        </MentionTitle>
      </s>
    );
  }
  return (
    <WithPagePreview id={id} selected={selected}>
      <ViewLink
        href={`/pages/${id}`}
        draggable={false}
        className="page-mention"
        data-trashed={page.trashed ? "" : undefined}
      >
        <MentionTitle
          icon={
            isProject ? (
              <ProjectIcon icon={page.icon} />
            ) : (
              <PageIcon icon={page.icon} isFolder={page.isFolder} />
            )
          }
        >
          {getPageTitle(page)}
        </MentionTitle>
        {page.trashed && <small> (in the trash)</small>}
      </ViewLink>
    </WithPagePreview>
  );
}

const PageMentionView = ({ node, editor, selected }: ReactNodeViewProps) => (
  <NodeViewWrapper as="span">
    <PageMentionLink
      id={node.attrs.id}
      title={node.attrs.title}
      // Not while it is only a part of the selected text.
      selected={selected && editor.isActive(node.type.name)}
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
