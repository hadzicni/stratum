"use client";

import { useState } from "react";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { ExternalLinkIcon, ImageOffIcon } from "lucide-react";

import { focusEditor } from "@/components/editor/position";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuTrigger,
} from "@/components/ui/menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  IMAGE_WIDTHS,
  ImageBlock,
  MAX_ALT_LENGTH,
  toAlt,
} from "@/lib/editor/blocks/file-blocks";
import { getFileHref } from "@/lib/files/files";
import { getAddedImage } from "@/lib/files/upload-file";

type ImageAttributes = {
  id?: string;
  alt?: string;
  /** In percent of the text. It is never larger than it is. */
  width?: number;
  naturalWidth?: number;
  naturalHeight?: number;
};

/** An image in a page, which has its place before it is loaded. */
export function ImageFigure({
  id,
  alt,
  width,
  naturalWidth,
  naturalHeight,
}: ImageAttributes) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="file-block">
        <ImageOffIcon aria-hidden="true" />
        <span>{alt || "Image"}</span>
        <small>Could not be loaded</small>
      </div>
    );
  }
  return (
    // It is private, so next/image could not get it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={getAddedImage(id!) ?? getFileHref(id!)}
      alt={alt || "Image without a description"}
      width={naturalWidth}
      height={naturalHeight}
      data-width={width}
      style={{ maxWidth: `min(100%, ${naturalWidth}px)` }}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

const controlClass =
  "flex h-7 items-center rounded-sm px-2 text-xs text-muted-foreground transition-colors duration-quick hover:bg-accent hover:text-foreground data-popup-open:bg-accent data-popup-open:text-foreground pointer-coarse:h-9 pointer-coarse:px-3 [&_svg]:size-3.5";

function ImageBlockView({
  node,
  editor,
  updateAttributes,
}: ReactNodeViewProps) {
  const { id, alt, width }: ImageAttributes = node.attrs;
  const [describing, setDescribing] = useState(false);
  const backToText = () => {
    focusEditor(editor);
    return false;
  };

  return (
    <NodeViewWrapper className="group/image relative">
      <ImageFigure {...node.attrs} />
      <div
        role="toolbar"
        aria-label="Image"
        // Visible as soon as the block has the class of the selected one, without a
        // transition, so that Enter can lead here right away.
        className="invisible absolute top-2 left-2 z-10 flex rounded-md border bg-popover p-0.5 text-popover-foreground shadow-raised transition-none group-focus-within/image:visible group-hover/image:visible has-data-popup-open:visible [.ProseMirror-selectednode_&]:visible"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            focusEditor(editor);
          }
        }}
      >
        <Popover open={describing} onOpenChange={setDescribing}>
          <PopoverTrigger type="button" className={controlClass}>
            {alt ? "Change description" : "Add description"}
          </PopoverTrigger>
          <PopoverContent
            label="Description of the image"
            className="w-80 max-w-[calc(100vw-1rem)]"
            finalFocus={backToText}
          >
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const text = new FormData(event.currentTarget).get("alt");
                updateAttributes({ alt: toAlt(String(text)) });
                setDescribing(false);
              }}
            >
              <Input
                name="alt"
                aria-label="Description"
                placeholder="What can be seen?"
                autoComplete="off"
                autoFocus
                maxLength={MAX_ALT_LENGTH}
                defaultValue={alt}
                className="h-8 min-w-0 flex-1 text-sm pointer-coarse:text-base"
              />
              <Button type="submit" size="sm">
                Save
              </Button>
              <p className="w-full text-sm text-muted-foreground">
                For those who cannot see it, and for the search.
              </p>
            </form>
          </PopoverContent>
        </Popover>
        <Menu>
          <MenuTrigger
            type="button"
            aria-label={`Width: ${width}%`}
            className={controlClass}
          >
            {width}%
          </MenuTrigger>
          <MenuContent className="min-w-28" finalFocus={backToText}>
            {IMAGE_WIDTHS.toReversed().map((option) => (
              <MenuCheckboxItem
                key={option}
                closeOnClick
                checked={option === width}
                onCheckedChange={() => updateAttributes({ width: option })}
              >
                {option}%
              </MenuCheckboxItem>
            ))}
          </MenuContent>
        </Menu>
        <a
          href={getFileHref(id!)}
          target="_blank"
          rel="noopener"
          aria-label="Open image"
          title="Open image"
          className={controlClass}
        >
          <ExternalLinkIcon />
        </a>
      </div>
    </NodeViewWrapper>
  );
}

/** The image for the editor, where Enter leads to what can be changed about it. */
export const ImageBlockWithView = ImageBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(ImageBlockView);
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
        block.querySelector<HTMLElement>("[role=toolbar] button")?.focus();
        return true;
      },
    };
  },
});
