"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import type { Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CodeIcon,
  CopyPlusIcon,
  GripVerticalIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react";

import {
  liftBlock,
  returnCopy,
  setDroppedAt,
} from "@/components/editor/block-motion";
import {
  findBlockNear,
  getDropPlaces,
  pickDropPlace,
  type DropPlace,
} from "@/components/editor/drag";
import {
  getFrame,
  toFrame,
  focusEditor,
  getNewTaskField,
} from "@/components/editor/position";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  Submenu,
} from "@/components/ui/menu";
import { getTaskIds } from "@/lib/editor/block-ids";
import { TEXT_BLOCK_TYPES, type BlockType } from "@/lib/editor/block-types";
import {
  deleteBlock,
  getBlockAt,
  moveBlock,
  moveBlockByStep,
} from "@/lib/editor/move-block";
import { LanguageItems } from "@/components/editor/language-items";
import { cn, isTouch } from "@/lib/utils";

/** Where the handle is, and the block it belongs to. */
type Handle = { pos: number; middle: number };

type Drag = {
  pos: number;
  startX: number;
  startY: number;
  /** Set once the pointer has moved far enough to not be a click. */
  places?: DropPlace[];
  left: number;
  /** Follows the pointer. */
  copy?: HTMLElement;
};

const DRAG_AFTER_PX = 4;
const SCROLL_ZONE_PX = 56;

/**
 * The handle next to the block under the pointer, or at the cursor on touch
 * screens. Dragging it moves the block, and a click opens a menu.
 */
export function BlockHandle({ editor }: { editor: Editor }) {
  const [handle, setHandle] = useState<Handle>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drop, setDrop] = useState<DropPlace>();
  const [dragged, setDragged] = useState<{ top: number; height: number }>();
  const grip = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag>(undefined);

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
    setHandle({ pos, middle: isAbove ? top - 14 : top + middle });
  }

  const handlePointerMove = useEffectEvent((event: globalThis.PointerEvent) => {
    if (event.pointerType !== "touch" && !menuOpen && !drag.current) {
      const block = findBlockNear(editor, event.clientY);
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
    if (!isTouch() && !menuOpen && !drag.current) {
      setHandle(undefined);
    }
  });

  const handleTransaction = useEffectEvent((docChanged: boolean) => {
    if (menuOpen || drag.current) {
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

  function updateDrop({
    clientX,
    clientY,
  }: {
    clientX: number;
    clientY: number;
  }) {
    const current = drag.current;
    if (!current?.places) {
      return;
    }
    current.copy!.style.transform = `translate(${clientX - current.startX}px, ${clientY - current.startY}px)`;
    const { top } = getFrame(editor).getBoundingClientRect();
    setDrop(
      pickDropPlace(
        current.places,
        clientY - top,
        current.left + clientX - current.startX,
      ),
    );
    if (clientY < SCROLL_ZONE_PX) {
      window.scrollBy(0, -12);
    } else if (clientY > window.innerHeight - SCROLL_ZONE_PX) {
      window.scrollBy(0, 12);
    }
  }

  function endDrag() {
    const copy = drag.current?.copy;
    if (copy) {
      returnCopy(copy);
    }
    delete document.documentElement.dataset.dragging;
    drag.current = undefined;
    setDragged(undefined);
    setDrop(undefined);
  }

  const scroll = useEffectEvent(updateDrop);
  const stop = useEffectEvent(endDrag);

  // Scrolls on while the pointer rests at the edge, and stops on Escape.
  useEffect(() => {
    if (!dragged) {
      return;
    }
    let last: globalThis.PointerEvent | undefined;
    const remember = (event: globalThis.PointerEvent) => {
      last = event;
    };
    const timer = setInterval(() => last && scroll(last), 16);
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        stop();
      }
    };
    window.addEventListener("pointermove", remember);
    window.addEventListener("keydown", cancel);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointermove", remember);
      window.removeEventListener("keydown", cancel);
    };
  }, [dragged]);

  const gripHandlers = {
    onPointerDown(event: PointerEvent) {
      if (!handle || event.button !== 0) {
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = {
        pos: handle.pos,
        startX: event.clientX,
        startY: event.clientY,
        left: 0,
      };
    },
    onPointerMove(event: PointerEvent) {
      const current = drag.current;
      if (!current) {
        return;
      }
      if (!current.places) {
        const distance = Math.hypot(
          event.clientX - current.startX,
          event.clientY - current.startY,
        );
        const element = editor.view.nodeDOM(current.pos);
        if (distance < DRAG_AFTER_PX || !(element instanceof HTMLElement)) {
          return;
        }
        const { top, bottom, left } = toFrame(
          editor,
          element.getBoundingClientRect(),
        );
        current.left = left;
        current.places = getDropPlaces(editor, current.pos);
        current.copy = liftBlock(element);
        document.documentElement.dataset.dragging = "";
        setDragged({ top, height: bottom - top });
      }
      updateDrop(event);
    },
    onPointerUp() {
      const current = drag.current;
      if (!current) {
        return;
      }
      if (!current.places) {
        setMenuOpen(true);
      } else if (drop) {
        const tr = moveBlock(editor.state, current.pos, drop.pos);
        if (tr && current.copy) {
          editor.view.dispatch(setDroppedAt(tr, current.copy));
          editor.view.focus();
          current.copy.remove();
          current.copy = undefined;
        }
        setHandle(undefined);
      }
      endDrag();
    },
    onPointerCancel: endDrag,
  };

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

  const { doc } = editor.state;
  // The handle may still be where a block just went.
  const node =
    handle && handle.pos < doc.content.size ? doc.nodeAt(handle.pos) : null;
  // A copy would show the same tasks.
  const hasTasks =
    !!node && getTaskIds({ content: [node.toJSON()] }).length > 0;
  const block = handle && node ? { pos: handle.pos, node } : undefined;

  function turnInto(type: BlockType) {
    if (block) {
      const { doc, selection } = editor.state;
      const chain = editor.chain();
      if (getBlockAt(doc, selection.from)?.pos !== block.pos) {
        const { from } = TextSelection.near(doc.resolve(block.pos + 1));
        chain.setTextSelection(from);
      }
      // The menu gives the focus back.
      type.apply(chain).run();
    }
  }

  function step(direction: "up" | "down") {
    const tr = block && moveBlockByStep(editor.state, block, direction);
    if (tr) {
      editor.view.dispatch(tr);
      editor.view.focus();
    }
  }

  return (
    <>
      {dragged && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-1 z-10 rounded-md bg-background/65"
          style={dragged}
        />
      )}
      {drop && !drop.stays && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 z-20 h-0.5 -translate-y-1/2 rounded-full bg-primary"
          style={{ top: drop.top, left: drop.left }}
        />
      )}
      {handle && (
        <div
          className="absolute right-full z-20 flex -translate-y-1/2 items-center pr-1.5 pointer-coarse:pr-0"
          style={{ top: handle.middle }}
        >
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
      <Menu open={menuOpen && !!block} onOpenChange={setMenuOpen}>
        <MenuContent
          anchor={grip}
          finalFocus={() => {
            focusEditor(editor);
            return false;
          }}
        >
          {node &&
            !["horizontalRule", "table", "task"].includes(node.type.name) && (
              <>
                <Submenu
                  finalFocus={() => getNewTaskField(editor) ?? true}
                  label={
                    <>
                      <RefreshCwIcon />
                      Turn into
                    </>
                  }
                >
                  {TEXT_BLOCK_TYPES.map((type) => (
                    <MenuItem key={type.id} onClick={() => turnInto(type)}>
                      <type.icon />
                      {type.name}
                    </MenuItem>
                  ))}
                </Submenu>
                {block && node.type.name === "codeBlock" && (
                  <Submenu
                    label={
                      <>
                        <CodeIcon />
                        Language
                      </>
                    }
                  >
                    <LanguageItems editor={editor} pos={block.pos} />
                  </Submenu>
                )}
                <MenuSeparator />
              </>
            )}
          <MenuItem onClick={() => step("up")}>
            <ArrowUpIcon />
            Move up
          </MenuItem>
          <MenuItem onClick={() => step("down")}>
            <ArrowDownIcon />
            Move down
          </MenuItem>
          {node?.type.name !== "task" && !hasTasks && (
            <MenuItem
              onClick={() =>
                block &&
                editor.view.dispatch(
                  editor.state.tr.insert(
                    block.pos + block.node.nodeSize,
                    block.node,
                  ),
                )
              }
            >
              <CopyPlusIcon />
              Duplicate
            </MenuItem>
          )}
          <MenuSeparator />
          <MenuItem
            onClick={() =>
              block &&
              editor.view.dispatch(deleteBlock(editor.state.tr, block.pos))
            }
          >
            <Trash2Icon />
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>
    </>
  );
}
