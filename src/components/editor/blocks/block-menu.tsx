import type { RefObject } from "react";
import type { Editor } from "@tiptap/core";
import { TextSelection, type Transaction } from "@tiptap/pm/state";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BetweenVerticalStartIcon,
  CodeIcon,
  CopyPlusIcon,
  LinkIcon,
  RefreshCwIcon,
  Rows2Icon,
  Trash2Icon,
} from "lucide-react";

import { LanguageItems } from "@/components/editor/code/language-items";
import { focusEditor, getNewTaskField } from "@/components/editor/position";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  Submenu,
} from "@/components/ui/menu";
import { getTaskIds } from "@/lib/editor/blocks/block-ids";
import {
  TEXT_BLOCK_TYPES,
  type BlockType,
} from "@/lib/editor/blocks/block-types";
import {
  deleteBlock,
  getBlockAt,
  moveBlockByStep,
} from "@/lib/editor/blocks/move-block";
import { showAsLink } from "@/lib/editor/blocks/link-card";
import {
  addColumn,
  getColumnsPlace,
  MAX_COLUMNS,
  removeColumns,
} from "@/lib/editor/columns";

/** What can be done with a block. */
export function BlockMenu({
  editor,
  pos,
  open,
  onOpenChange,
  anchor,
}: {
  editor: Editor;
  /** Where the block is. */
  pos?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchor: RefObject<HTMLElement | null>;
}) {
  const { doc } = editor.state;
  // The handle may still be where a block just went.
  const node =
    pos !== undefined && pos < doc.content.size ? doc.nodeAt(pos) : null;
  // A copy would show the same tasks.
  const hasTasks =
    !!node && getTaskIds({ content: [node.toJSON()] }).length > 0;
  const block = pos !== undefined && node ? { pos, node } : undefined;

  /** The columns that the block is in, or that it is itself. */
  const columns = block && getColumnsPlace(doc.resolve(block.pos + 1));
  const apply = (tr: Transaction | null) => tr && editor.view.dispatch(tr);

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
    <Menu open={open && !!block} onOpenChange={onOpenChange}>
      <MenuContent
        anchor={anchor}
        finalFocus={() => {
          focusEditor(editor);
          return false;
        }}
      >
        {node &&
          ![
            "horizontalRule",
            "table",
            "task",
            "image",
            "file",
            "contents",
            "columns",
            "linkCard",
          ].includes(node.type.name) && (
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
        {block && node?.type.name === "linkCard" && (
          <>
            <MenuItem
              onClick={() => apply(showAsLink(editor.state, block.pos))}
            >
              <LinkIcon />
              Show as link
            </MenuItem>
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
        {columns && (
          <>
            <MenuSeparator />
            <MenuItem
              disabled={columns.node.childCount >= MAX_COLUMNS}
              onClick={() => apply(addColumn(editor.state, columns))}
            >
              <BetweenVerticalStartIcon />
              Add column
            </MenuItem>
            <MenuItem
              onClick={() => apply(removeColumns(editor.state, columns))}
            >
              <Rows2Icon />
              Put below each other
            </MenuItem>
          </>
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
  );
}
