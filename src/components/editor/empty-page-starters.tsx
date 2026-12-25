import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { LayoutTemplateIcon } from "lucide-react";

import { listTemplatesAction } from "@/actions/pages";
import { focusEditor } from "@/components/editor/position";
import { TemplateDialog } from "@/components/editor/template-dialog";
import { Button } from "@/components/ui/button";
import { BLOCK_TYPES } from "@/lib/editor/blocks/block-types";
import type { Template } from "@/lib/pages/templates";

const STARTERS = ["task", "checklist", "heading1"].map((id) =>
  BLOCK_TYPES.find((type) => type.id === id)!,
);

/** Offers templates and a few blocks to start with, until something is on the page. */
export function EmptyPageStarters({
  editor,
  pageId,
}: {
  editor: Editor;
  pageId: string;
}) {
  const empty = useEditorState({
    editor,
    selector: ({ editor: { state } }) =>
      state.doc.childCount === 1 &&
      state.doc.firstChild?.type.name === "paragraph" &&
      state.doc.firstChild.content.size === 0,
  });
  const [open, setOpen] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);

  const load = async () => setTemplates(await listTemplatesAction());

  // Before the user asks for them, so that they do not appear late.
  useEffect(() => {
    if (!empty) {
      return;
    }
    let ignore = false;
    listTemplatesAction().then(
      (found) => !ignore && setTemplates(found),
      // Without a connection, there are still the others.
      () => {},
    );
    return () => {
      ignore = true;
    };
  }, [empty]);

  return (
    <>
      {empty && (
        <div
          role="group"
          aria-label="Start with"
          className="absolute inset-x-0 top-10 flex flex-wrap gap-2"
        >
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            <LayoutTemplateIcon />
            Template
          </Button>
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
      )}
      <TemplateDialog
        pageId={pageId}
        templates={templates}
        open={open}
        onOpenChange={setOpen}
        onChange={load}
      />
    </>
  );
}
