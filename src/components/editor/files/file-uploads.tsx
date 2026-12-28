"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Editor, JSONContent } from "@tiptap/core";

import {
  getDropPlaces,
  pickDropPlace,
  type DropPlace,
} from "@/components/editor/blocks/drag";
import { DropLine } from "@/components/editor/blocks/drop-line";
import {
  endUpload,
  startUploads,
} from "@/components/editor/files/upload-places";
import { getFrame } from "@/components/editor/position";
import { useOfferUndo } from "@/components/shared/undo";
import { useFileDrop } from "@/hooks/use-file-drop";
import {
  CHOOSE_FILES,
  findBlockPlace,
  type FileKind,
} from "@/lib/editor/blocks/file-blocks";
import { IMAGE_TYPES } from "@/lib/files/files";
import { getFiles } from "@/lib/files/transferred-files";
import { toFileBlock, uploadFile, UploadError } from "@/lib/files/upload-file";

/** Brings files into the text that are chosen, dropped or pasted. */
export function FileUploads({
  editor,
  onUploaded,
}: {
  editor: Editor;
  /** Puts the block of a file into the text, which may be shown by another editor by now. */
  onUploaded: (id: string, block: JSONContent, from: Editor) => void;
}) {
  const offerUndo = useOfferUndo();
  const [drop, setDrop] = useState<DropPlace>();
  /** Where files can be dropped, as long as they are held above the page. */
  const places = useRef<DropPlace[]>(undefined);

  async function add(files: File[], pos: number, asFile = false) {
    if (files.length === 0) {
      return;
    }
    const place = findBlockPlace(
      editor.state.doc,
      pos,
      editor.schema.nodes.file,
    );
    const uploads = files.map((file) => ({ id: crypto.randomUUID(), file }));
    editor.view.dispatch(
      startUploads(
        editor.state.tr,
        uploads.map(({ id, file }) => ({ id, name: file.name, pos: place })),
      ),
    );
    const problems: string[] = [];
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    // One after the other, so that they come in their order.
    for (const { id, file } of uploads) {
      try {
        const stored = await uploadFile(file.name, file);
        onUploaded(id, await toFileBlock(stored, file, { asFile }), editor);
      } catch (error) {
        if (!(error instanceof UploadError)) {
          console.error(error);
        }
        problems.push(
          error instanceof UploadError
            ? error.message
            : `"${file.name}" was not added. Try again.`,
        );
        if (!editor.isDestroyed) {
          editor.view.dispatch(endUpload(editor.state.tr, id));
        }
      }
    }
    window.removeEventListener("beforeunload", warn);
    if (problems.length > 0) {
      offerUndo({
        message:
          problems.length === 1
            ? problems[0]
            : `${problems.length} files were not added. ${problems[0]}`,
      });
    }
  }

  function findPlace({ clientX, clientY }: DragEvent) {
    places.current ??= getDropPlaces(editor, editor.schema.nodes.file);
    const { top, left } = getFrame(editor).getBoundingClientRect();
    const x = clientX - left;
    return pickDropPlace(places.current, clientY - top, x, x);
  }

  const held = useFileDrop({
    onOver: (event) => setDrop(findPlace(event)),
    onDrop(event) {
      const { doc } = editor.state;
      add(
        getFiles(event.dataTransfer!),
        findPlace(event)?.pos ?? doc.content.size,
      );
      places.current = undefined;
    },
  });

  const handleChoose = useEffectEvent((kind: FileKind) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    if (kind === "image") {
      input.accept = IMAGE_TYPES.join(",");
    }
    input.onchange = () => {
      if (!editor.isDestroyed) {
        add(
          [...(input.files ?? [])],
          editor.state.selection.to,
          kind === "file",
        );
        editor.view.focus();
      }
    };
    input.click();
  });

  const handlePaste = useEffectEvent((event: ClipboardEvent) => {
    const isField = (event.target as Element).closest("input, textarea");
    const files =
      isField || !event.clipboardData ? [] : getFiles(event.clipboardData);
    if (files.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      add(files, editor.state.selection.to);
    }
  });

  useEffect(() => {
    if (editor.isDestroyed) {
      return;
    }
    const { dom } = editor.view;
    const frame = getFrame(editor);
    const onChoose = (event: Event) =>
      handleChoose((event as CustomEvent<FileKind>).detail);
    const onPaste = (event: ClipboardEvent) => handlePaste(event);
    dom.addEventListener(CHOOSE_FILES, onChoose);
    // Before the editor, which only takes the text.
    frame.addEventListener("paste", onPaste, { capture: true });
    return () => {
      dom.removeEventListener(CHOOSE_FILES, onChoose);
      frame.removeEventListener("paste", onPaste, { capture: true });
    };
  }, [editor]);

  useEffect(() => {
    if (!held) {
      places.current = undefined;
    }
  }, [held]);

  return held && drop && <DropLine place={drop} />;
}
