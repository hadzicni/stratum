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

/** The headings of the page as a block of it. Without `onOpen`, they lead nowhere. */
export function ContentsList({
  entries,
  onOpen,
}: {
  entries: OutlineEntry[];
  onOpen?: (index: number) => void;
}) {
  if (entries.length === 0) {
    return (
      <p className="text-muted-foreground">
        The headings of this page appear here.
      </p>
    );
  }
  const className =
    "group/entry flex w-full items-start gap-3 rounded-sm py-0.5 text-left";
  return (
    <ul>
      {entries.map(({ level, text }, index) => {
        const entry = (
          <>
            <HeadingStrip level={level} />
            <span className="min-w-0 decoration-foreground/40 underline-offset-3 group-[button]/entry:group-hover/entry:underline">
              {text || "Heading"}
            </span>
          </>
        );
        return (
          <li key={index}>
            {onOpen ? (
              <button
                type="button"
                className={className}
                onClick={() => onOpen(index)}
              >
                {entry}
              </button>
            ) : (
              <span className={className}>{entry}</span>
            )}
          </li>
        );
      })}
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
      <ContentsList
        entries={entries}
        onOpen={(index) => scrollToHeading(editor, index)}
      />
    </NodeViewWrapper>
  );
}

export const ContentsBlockWithView = ContentsBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(ContentsBlockView);
  },
});
