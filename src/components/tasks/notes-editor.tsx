"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { ListItem } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";

import { FormatToolbar } from "@/components/editor/menus/format-toolbar";
import { TEXT_BLOCK_TYPES } from "@/lib/editor/blocks/block-types";
import { NumberedList, SafeLink } from "@/lib/editor/lists-and-links";
import { Typography } from "@/lib/editor/typography";
import type { Notes } from "@/lib/tasks/notes";
import { cn } from "@/lib/utils";

// Whatever is here is also in `parseNotes()`.
const extensions = [
  StarterKit.configure({
    blockquote: false,
    codeBlock: false,
    dropcursor: false,
    gapcursor: false,
    hardBreak: false,
    heading: false,
    horizontalRule: false,
    link: false,
    listItem: false,
    orderedList: false,
    trailingNode: false,
    underline: false,
  }),
  // Lists have no other lists inside.
  ListItem.extend({ content: "paragraph" }),
  NumberedList,
  SafeLink,
  Typography,
  Placeholder.configure({ placeholder: "Notes" }),
];

const BLOCK_TYPES = TEXT_BLOCK_TYPES.filter(({ id }) =>
  ["text", "bulletList", "orderedList"].includes(id),
);

/** The editor for the notes of a task. */
export default function NotesEditor({
  notes,
  onChange,
  className,
  takesFocus,
}: {
  notes: Notes | null;
  onChange: (notes: Notes | null) => void;
  className: string;
  /** Whether what was there before it had the focus. */
  takesFocus: () => boolean;
}) {
  /** What it has now, to know when it was changed from outside. */
  const latest = useRef(notes);

  const editor = useEditor({
    extensions,
    content: notes,
    // A dialog never comes from the server.
    immediatelyRender: true,
    editorProps: {
      attributes: {
        class: cn("task-notes", className),
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Notes",
      },
      handleKeyDown(view, event) {
        if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) {
          return false;
        }
        view.dom.closest("form")?.requestSubmit();
        return true;
      },
    },
    onCreate: ({ editor }) => {
      if (takesFocus()) {
        editor.commands.focus("end");
      }
    },
    onUpdate: ({ editor }) => {
      // Its attributes have no prototype, which a Server Action does not take.
      latest.current = editor.isEmpty
        ? null
        : JSON.parse(JSON.stringify(editor.getJSON()));
      onChange(latest.current);
    },
  });

  const show = useEffectEvent((notes: Notes | null) => {
    if (notes !== latest.current && !editor.isDestroyed) {
      latest.current = notes;
      editor.commands.setContent(notes, { emitUpdate: false });
    }
  });
  useEffect(() => show(notes), [notes]);

  return (
    <div data-editor-frame="" className="relative">
      <EditorContent editor={editor} />
      <FormatToolbar editor={editor} blockTypes={BLOCK_TYPES} />
    </div>
  );
}
