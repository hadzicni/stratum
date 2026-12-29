"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import type { Editor } from "@tiptap/core";
import { Selection } from "@tiptap/pm/state";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { ImageOffIcon, Maximize2Icon } from "lucide-react";

import { focusEditor } from "@/components/editor/position";
import { ImageViewer } from "@/components/shared/image-viewer";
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
  MAX_ALT_LENGTH,
  toAlt,
} from "@/lib/editor/blocks/file-attributes";
import { ImageBlock } from "@/lib/editor/blocks/file-blocks";
import { getFileHref } from "@/lib/files/files";
import { getAddedImage } from "@/lib/files/upload-file";

/** Sent to the block of an image to enlarge it. */
const ENLARGE = "enlarge";

type ImageAttributes = {
  id?: string;
  alt?: string;
  caption?: string;
  /** In percent of the text. It is never larger than it is. */
  width?: number;
  naturalWidth?: number;
  naturalHeight?: number;
};

const getSource = (id: string) => getAddedImage(id) ?? getFileHref(id);

/** An image in a page, which has its place before it is loaded. */
function ImageFigure({
  id,
  alt,
  width,
  naturalWidth,
  naturalHeight,
  onEnlarge,
  children,
}: ImageAttributes & {
  /** What a click does. In the editor, that selects the image instead. */
  onEnlarge?: () => void;
  /** What is below it. */
  children: ReactNode;
}) {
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
  const image = (
    // It is private, so next/image could not get it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={getSource(id!)}
      alt={alt || "Image without a description"}
      width={naturalWidth}
      height={naturalHeight}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
  return (
    <figure
      data-width={width}
      style={{ maxWidth: `min(100%, ${naturalWidth}px)` }}
    >
      {onEnlarge ? (
        <button
          type="button"
          aria-label={`Enlarge ${alt ? `"${alt}"` : "image"}`}
          className="block w-full cursor-zoom-in rounded-lg"
          onClick={onEnlarge}
        >
          {image}
        </button>
      ) : (
        image
      )}
      {children}
    </figure>
  );
}

/** The image as it is read. A click enlarges it. */
export function StaticImage(attributes: ImageAttributes) {
  const [enlarged, setEnlarged] = useState(false);
  const { id, alt, caption } = attributes;
  return (
    <>
      <ImageFigure {...attributes} onEnlarge={() => setEnlarged(true)}>
        {caption && <figcaption>{caption}</figcaption>}
      </ImageFigure>
      <ImageViewer
        open={enlarged}
        onOpenChange={setEnlarged}
        src={getSource(id!)}
        href={getFileHref(id!)}
        name={alt || "Image"}
        caption={caption}
      />
    </>
  );
}

/** Writes what is below an image. It grows with the text. */
function CaptionField({
  value,
  onChange,
  onLeave,
  onEnd,
}: {
  value: string;
  onChange: (value: string) => void;
  onLeave: () => void;
  /** Goes on in the text. */
  onEnd: () => void;
}) {
  // The document only has it with tidy spaces.
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== toAlt(text)) {
      setText(value);
    }
  }
  return (
    <figcaption>
      <textarea
        aria-label="Caption"
        placeholder="Caption"
        rows={1}
        maxLength={MAX_ALT_LENGTH}
        value={text}
        className="block field-sizing-content w-full resize-none outline-none placeholder:text-muted-foreground"
        onChange={(event) => {
          setText(event.target.value);
          onChange(toAlt(event.target.value));
        }}
        onBlur={() => {
          setText(toAlt(text));
          onLeave();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onEnd();
          }
        }}
      />
    </figcaption>
  );
}

const controlClass =
  "flex h-7 items-center rounded-sm px-2 text-xs text-muted-foreground transition-colors duration-quick hover:bg-accent hover:text-foreground data-popup-open:bg-accent data-popup-open:text-foreground pointer-coarse:h-9 pointer-coarse:px-3 [&_svg]:size-3.5";

function ImageBlockView({
  node,
  editor,
  getPos,
  updateAttributes,
}: ReactNodeViewProps) {
  const { id, alt, caption, width }: ImageAttributes = node.attrs;
  const [describing, setDescribing] = useState(false);
  const [captioning, setCaptioning] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const block = useRef<HTMLDivElement>(null);
  const backToText = () => {
    focusEditor(editor);
    return false;
  };

  const enlarge = useEffectEvent(() => setEnlarged(true));
  useEffect(() => {
    const element = block.current;
    const onEnlarge = () => enlarge();
    element?.addEventListener(ENLARGE, onEnlarge);
    return () => element?.removeEventListener(ENLARGE, onEnlarge);
  }, []);

  /** Puts the cursor below the image, at once, so that nothing typed is lost. */
  function goOn() {
    const pos = getPos();
    if (pos !== undefined) {
      const { state, view } = editor;
      const below = state.doc.resolve(pos + node.nodeSize);
      view.dispatch(state.tr.setSelection(Selection.near(below)));
      view.focus();
    }
  }

  return (
    <NodeViewWrapper
      ref={block}
      className="group/image relative"
      onDoubleClick={(event: MouseEvent) => {
        if (event.target instanceof HTMLImageElement) {
          setEnlarged(true);
        }
      }}
    >
      <ImageFigure {...node.attrs}>
        {(caption || captioning) && (
          <CaptionField
            value={caption ?? ""}
            onChange={(caption) => updateAttributes({ caption })}
            onLeave={() => setCaptioning(false)}
            onEnd={goOn}
          />
        )}
      </ImageFigure>
      <ImageViewer
        open={enlarged}
        onOpenChange={setEnlarged}
        src={getSource(id!)}
        href={getFileHref(id!)}
        name={alt || "Image"}
        caption={caption}
        finalFocus={backToText}
      />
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
        <button
          type="button"
          className={controlClass}
          onClick={() => {
            // The field has to be there before it can have the focus.
            flushSync(() => setCaptioning(true));
            block.current?.querySelector("textarea")?.focus();
          }}
        >
          Caption
        </button>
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
        <button
          type="button"
          aria-label="Enlarge image"
          title="Enlarge image (space)"
          className={controlClass}
          onClick={() => setEnlarged(true)}
        >
          <Maximize2Icon />
        </button>
      </div>
    </NodeViewWrapper>
  );
}

/** The image for the editor. Enter leads to what can be changed about it, and space enlarges it. */
export const ImageBlockWithView = ImageBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(ImageBlockView);
  },
  addKeyboardShortcuts() {
    const { name } = this;
    /** Does something with the selected image. */
    const withImage =
      (action: (block: HTMLElement) => void) =>
      ({ editor }: { editor: Editor }) => {
        const block =
          editor.isActive(name) &&
          editor.view.nodeDOM(editor.state.selection.from);
        if (!(block instanceof HTMLElement)) {
          return false;
        }
        action(block);
        return true;
      };
    return {
      Enter: withImage((block) =>
        block.querySelector<HTMLElement>("[role=toolbar] button")?.focus(),
      ),
      Space: withImage((block) =>
        block
          .querySelector("[data-node-view-wrapper]")!
          .dispatchEvent(new Event(ENLARGE)),
      ),
    };
  },
});
