import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";

export type Box = { top: number; bottom: number; left: number; right: number };

/** The element that menus and handles of the editor are placed in. */
export const getFrame = (editor: Editor) =>
  editor.view.dom.closest<HTMLElement>("[data-editor-frame]")!;

/** Turns a box in the window into one within the frame of the editor. */
export function toFrame(editor: Editor, box: Box): Box {
  const { top, left } = getFrame(editor).getBoundingClientRect();
  return {
    top: box.top - top,
    bottom: box.bottom - top,
    left: box.left - left,
    right: box.right - left,
  };
}

/** Moves a popup to the left where it would leave the frame. */
export function clampLeft(editor: Editor, left: number, width: number) {
  return Math.max(0, Math.min(left, getFrame(editor).clientWidth - width));
}

/** The field of the selected line for a new task. */
export function getNewTaskField(editor: Editor): HTMLElement | null {
  const { selection } = editor.state;
  const block =
    selection instanceof NodeSelection && editor.view.nodeDOM(selection.from);
  return block instanceof HTMLElement
    ? block.querySelector<HTMLElement>("[data-new-task]")
    : null;
}

/** Puts the focus into the text, or into the selected line for a new task. */
export const focusEditor = (editor: Editor) =>
  (getNewTaskField(editor) ?? editor.view).focus();

/** Whether a finger is used instead of a mouse. */
export const isTouch = () => matchMedia("(pointer: coarse)").matches;
