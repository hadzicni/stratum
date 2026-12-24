import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";

import { focusEditor } from "@/components/editor/position";
import { Button } from "@/components/ui/button";
import { BLOCK_TYPES } from "@/lib/editor/block-types";

const STARTERS = ["task", "checklist", "heading1"].map((id) =>
  BLOCK_TYPES.find((type) => type.id === id)!,
);

/** Offers a few blocks to start with, until something is on the page. */
export function EmptyPageStarters({ editor }: { editor: Editor }) {
  const empty = useEditorState({
    editor,
    selector: ({ editor: { state } }) =>
      state.doc.childCount === 1 &&
      state.doc.firstChild?.type.name === "paragraph" &&
      state.doc.firstChild.content.size === 0,
  });

  if (!empty) {
    return null;
  }
  return (
    <div
      role="group"
      aria-label="Start with"
      className="absolute inset-x-0 top-10 flex flex-wrap gap-2"
    >
      {STARTERS.map(({ id, name, icon: Icon, apply }) => (
        <Button
          key={id}
          variant="outline"
          size="sm"
          onClick={() => {
            apply(editor.chain().focus()).run();
            // A new task has a field of its own.
            requestAnimationFrame(() => focusEditor(editor));
          }}
        >
          <Icon />
          {id === "heading1" ? "Heading" : name}
        </Button>
      ))}
    </div>
  );
}
