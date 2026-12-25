"use client";

import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { PaperclipIcon } from "lucide-react";

import { FileBlock } from "@/lib/editor/blocks/file-blocks";
import { formatSize, getFileHref } from "@/lib/files/files";

/** A file in a page, whose name saves it. */
export const FileCard = ({
  id,
  name,
  size,
}: {
  id?: string;
  name?: string;
  size?: number;
}) => (
  <div className="file-block">
    <PaperclipIcon aria-hidden="true" />
    <a href={getFileHref(id!)} download={name} draggable={false}>
      {name}
    </a>
    <small>{formatSize(size!)}</small>
  </div>
);

const FileBlockView = ({ node }: ReactNodeViewProps) => (
  <NodeViewWrapper>
    <FileCard {...node.attrs} />
  </NodeViewWrapper>
);

/** The file for the editor, where Enter saves the selected one. */
export const FileBlockWithView = FileBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(FileBlockView);
  },
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const block =
          editor.isActive(this.name) &&
          editor.view.nodeDOM(editor.state.selection.from);
        if (!(block instanceof HTMLElement)) {
          return false;
        }
        block.querySelector("a")?.click();
        return true;
      },
    };
  },
});
