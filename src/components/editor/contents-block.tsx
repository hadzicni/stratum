"use client";

import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditorState,
  type ReactNodeViewProps,
} from "@tiptap/react";

import {
  HeadingStrip,
  scrollToHeading,
} from "@/components/editor/page-outline";
import { ContentsBlock } from "@/lib/editor/extensions";
import { getOutline, type OutlineEntry } from "@/lib/editor/outline";

/** The headings of the page as a block of it. */
export function ContentsList({ entries }: { entries: OutlineEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="text-muted-foreground">
        The headings of this page appear here.
      </p>
    );
  }
  return (
    <ul>
      {entries.map(({ level, text }, index) => (
        <li key={index}>
          <button
            type="button"
            className="group/entry flex w-full items-start gap-3 rounded-sm py-0.5 text-left"
            onClick={(event) =>
              scrollToHeading(
                event.currentTarget.closest(".page-content")!,
                index,
              )
            }
          >
            <HeadingStrip level={level} />
            <span className="min-w-0 decoration-foreground/40 underline-offset-3 group-hover/entry:underline">
              {text || "Heading"}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function ContentsBlockView({ editor }: ReactNodeViewProps) {
  const entries = useEditorState({
    editor,
    selector: ({ editor }) => getOutline(editor.state.doc),
  });
  return (
    <NodeViewWrapper as="nav" aria-label="Contents" data-contents="">
      <ContentsList entries={entries} />
    </NodeViewWrapper>
  );
}

export const ContentsBlockWithView = ContentsBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(ContentsBlockView);
  },
});
