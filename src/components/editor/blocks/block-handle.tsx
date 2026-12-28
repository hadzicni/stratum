"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { GripVerticalIcon, PlusIcon } from "lucide-react";

import { BlockMenu } from "@/components/editor/blocks/block-menu";
import {
  findBlockNear,
  getColumnElement,
} from "@/components/editor/blocks/drag";
import { DropLine } from "@/components/editor/blocks/drop-line";
import { useBlockDrag } from "@/components/editor/blocks/use-block-drag";
import { getFrame, toFrame } from "@/components/editor/position";
import { Button } from "@/components/ui/button";
import { getBlockAt } from "@/lib/editor/blocks/move-block";
import { cn, isTouch } from "@/lib/utils";

/** Where the handle is, and the block it belongs to. */
type Handle = {
  pos: number;
  middle: number;
  /** Where the column of the block starts, unless that is at the start of the page. */
  left: number;
};

/**
 * The handle next to the block under the pointer, or at the cursor on touch
 * screens. Dragging it moves the block, and a click opens a menu.
 */
export function BlockHandle({ editor }: { editor: Editor }) {
  const [handle, setHandle] = useState<Handle>();
  const [menuOpen, setMenuOpen] = useState(false);
  const grip = useRef<HTMLButtonElement>(null);

  const { drop, dragged, isDragging, gripHandlers } = useBlockDrag(
    editor,
    handle?.pos,
    {
      onClick: () => setMenuOpen(true),
      onDrop: () => setHandle(undefined),
    },
  );

  function showAt(pos: number) {
    const node = editor.state.doc.nodeAt(pos);
    const element = editor.view.nodeDOM(pos);
    if (!node || !(element instanceof HTMLElement)) {
      setHandle(undefined);
      return;
    }
    const line = element.matches("li, [data-toggle]")
      ? (element.querySelector("p, [data-heading]") ?? element)
      : (element.querySelector("[data-task-row]") ?? element);
    const box = line.getBoundingClientRect();
    const { lineHeight, paddingTop } = getComputedStyle(line);
    const middle = Math.min(
      box.height / 2,
      parseFloat(paddingTop) + (parseFloat(lineHeight) || 24) / 2,
    );
    const { top } = toFrame(editor, box);
    // On a phone, the handles of the rows take the place next to a table.
    const isAbove = isTouch() && node.type.name === "table";
    const column = getColumnElement(element)?.getBoundingClientRect();
    setHandle({
      pos,
      middle: isAbove ? top - 14 : top + middle,
      left: column ? Math.round(toFrame(editor, column).left) : 0,
    });
  }

  const handlePointerMove = useEffectEvent((event: globalThis.PointerEvent) => {
    if (event.pointerType !== "touch" && !menuOpen && !isDragging()) {
      const block = findBlockNear(editor, event);
      if (block?.pos !== handle?.pos) {
        if (block) {
          showAt(block.pos);
        } else {
          setHandle(undefined);
        }
      }
    }
  });

  const handlePointerLeave = useEffectEvent(() => {
    // The menu lies outside of the frame.
    if (!isTouch() && !menuOpen && !isDragging()) {
      setHandle(undefined);
    }
  });

  const handleTransaction = useEffectEvent((docChanged: boolean) => {
    if (menuOpen || isDragging()) {
      return;
    }
    if (isTouch()) {
      const { doc, selection } = editor.state;
      const block = editor.isFocused && getBlockAt(doc, selection.from);
      if (block) {
        showAt(block.pos);
      } else {
        setHandle(undefined);
      }
    } else if (docChanged) {
      // In the way while typing, and maybe next to another block by now.
      setHandle(undefined);
    }
  });

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "/" && (event.metaKey || event.ctrlKey)) {
      const { doc, selection } = editor.state;
      const block = getBlockAt(doc, selection.from);
      // A table has a menu for its rows and columns instead.
      if (block && block.node.type.name !== "table") {
        event.preventDefault();
        showAt(block.pos);
        setMenuOpen(true);
      }
    }
  });

  useEffect(() => {
    if (editor.isDestroyed) {
      return;
    }
    const frame = getFrame(editor);
    const onPointerLeave = () => handlePointerLeave();
    const onTransaction = ({
      transaction,
    }: {
      transaction: { docChanged: boolean };
    }) => handleTransaction(transaction.docChanged);
    const onPointerMove = (event: globalThis.PointerEvent) =>
      handlePointerMove(event);
    const onKeyDown = (event: KeyboardEvent) => handleKeyDown(event);
    frame.addEventListener("pointermove", onPointerMove);
    frame.addEventListener("pointerleave", onPointerLeave);
    editor.view.dom.addEventListener("keydown", onKeyDown);
    editor.on("transaction", onTransaction);
    return () => {
      frame.removeEventListener("pointermove", onPointerMove);
      frame.removeEventListener("pointerleave", onPointerLeave);
      editor.view.dom.removeEventListener("keydown", onKeyDown);
      editor.off("transaction", onTransaction);
    };
  }, [editor]);

  function addBelow() {
    const node = handle && editor.state.doc.nodeAt(handle.pos);
    if (!node) {
      return;
    }
    const isEmpty = node.type.name === "paragraph" && node.content.size === 0;
    const end =
      node.type.name === "toggle" && node.attrs.open
        ? // The line below the title.
          handle.pos + 1 + node.firstChild!.nodeSize
        : handle.pos + node.nodeSize;
    const chain = editor.chain();
    if (isEmpty) {
      chain.setTextSelection(handle.pos + 1);
    } else {
      // Next to an item, the new line is an item as well.
      const line = ["listItem", "taskItem"].includes(node.type.name)
        ? { type: node.type.name, content: [{ type: "paragraph" }] }
        : { type: "paragraph" };
      chain
        .insertContentAt(end, line)
        .setTextSelection(end + (line.content ? 2 : 1));
    }
    chain.focus().run();
    // Opens the menu, as if it had been typed.
    editor.view.dispatch(editor.state.tr.insertText("/"));
  }

  return (
    <>
      {dragged && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 -mx-1 rounded-md bg-background/65"
          style={dragged}
        />
      )}
      {drop && !drop.stays && <DropLine place={drop} />}
      {handle && (
        <div
          className="absolute z-20 flex -translate-y-1/2 items-center pr-1.5 pointer-coarse:pr-0"
          style={{
            top: handle.middle,
            right: `calc(100% - ${handle.left}px)`,
          }}
        >
          {/* Between two columns, there is only room for the other one. */}
          {handle.left === 0 && (
            <Button
              variant="ghost"
              size="icon-xs"
              tabIndex={-1}
              aria-label="Add block below"
              title="Add block below"
              className="pointer-coarse:hidden"
              onMouseDown={(event) => event.preventDefault()}
              onClick={addBelow}
            >
              <PlusIcon />
            </Button>
          )}
          <button
            ref={grip}
            type="button"
            tabIndex={-1}
            aria-label="Move or change block"
            title="Drag to move, click for more"
            aria-expanded={menuOpen}
            className={cn(
              "relative grid h-6 w-5 cursor-grab touch-none place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground pointer-coarse:w-4 pointer-coarse:after:absolute pointer-coarse:after:-inset-y-2 pointer-coarse:after:-right-2 pointer-coarse:after:left-0",
              dragged && "cursor-grabbing",
            )}
            // Keeps the cursor in the text.
            onMouseDown={(event) => event.preventDefault()}
            {...gripHandlers}
          >
            <GripVerticalIcon className="size-4" />
          </button>
        </div>
      )}
      <BlockMenu
        editor={editor}
        pos={handle?.pos}
        open={menuOpen}
        onOpenChange={setMenuOpen}
        anchor={grip}
      />
    </>
  );
}
