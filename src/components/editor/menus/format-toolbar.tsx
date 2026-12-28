"use client";

import { useEffect, useRef, useState } from "react";
import type { ChainedCommands, Editor } from "@tiptap/core";
import { AllSelection, TextSelection } from "@tiptap/pm/state";
import { useEditorState } from "@tiptap/react";
import {
  BoldIcon,
  ChevronDownIcon,
  CodeIcon,
  ExternalLinkIcon,
  GalleryVerticalIcon,
  HighlighterIcon,
  ItalicIcon,
  LinkIcon,
  PencilIcon,
  StrikethroughIcon,
  UnderlineIcon,
  UnlinkIcon,
} from "lucide-react";

import { LinkForm } from "@/components/editor/menus/link-form";
import { clampLeft, toFrame, focusEditor } from "@/components/editor/position";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  popupClass,
} from "@/components/ui/menu";
import {
  TEXT_BLOCK_TYPES,
  type BlockType,
} from "@/lib/editor/blocks/block-types";
import { showAsCard } from "@/lib/editor/blocks/link-card";
import { isSafeLink } from "@/lib/editor/links";
import { isInTable } from "@/lib/editor/table";
import { getTextRange } from "@/lib/editor/text-range";
import { cn, isTouch } from "@/lib/utils";

const MARKS = [
  { name: "bold", label: "Bold", icon: BoldIcon, key: "B" },
  { name: "italic", label: "Italic", icon: ItalicIcon, key: "I" },
  { name: "underline", label: "Underline", icon: UnderlineIcon, key: "U" },
  { name: "strike", label: "Strikethrough", icon: StrikethroughIcon },
  {
    name: "highlight",
    label: "Highlight",
    icon: HighlighterIcon,
    key: "Shift H",
  },
  { name: "code", label: "Code", icon: CodeIcon, key: "E" },
] as const;

const LINK_WIDTH = 304;
/** What the menu for the block and the link take, and each format. */
const BLOCK_WIDTH = 208;
const MARK_WIDTH = 34;
const HEIGHT = 44;
/** The height of the header on small screens, which covers the page. */
const HEADER_HEIGHT = 56;

/** Formats the selected text, and shows where the link at the cursor leads. */
export function FormatToolbar({
  editor,
  blockTypes = TEXT_BLOCK_TYPES,
}: {
  editor: Editor;
  /** What the text can turn into. */
  blockTypes?: BlockType[];
}) {
  const toolbar = useRef<HTMLDivElement>(null);
  const [selecting, setSelecting] = useState(false);
  const [inside, setInside] = useState(false);
  const [linking, setLinking] = useState(false);

  const state = useEditorState({
    editor,
    selector: ({ editor }) => {
      if (editor.isDestroyed) {
        return null;
      }
      const { selection, doc } = editor.state;
      const all = selection instanceof AllSelection;
      const { from, to } = (all && getTextRange(doc)) || selection;
      const { empty } = selection;
      const href: unknown = editor.getAttributes("link").href;
      const hasLink = typeof href === "string";
      if (
        !(all || selection instanceof TextSelection) ||
        editor.isActive("codeBlock") ||
        (empty ? !hasLink : !doc.textBetween(from, to).trim())
      ) {
        return null;
      }
      const start = editor.view.coordsAtPos(from, 1);
      const end = editor.view.coordsAtPos(to, -1);
      const oneLine = Math.abs(start.top - end.top) < 4;
      // Stays in sight when the selection ends further down.
      const bottom = Math.min(end.bottom, window.innerHeight - HEIGHT - 20);
      return {
        empty,
        href: hasLink ? href : "",
        // The menu of the phone for selected text is above it.
        above: !isTouch() && start.top > HEADER_HEIGHT + HEIGHT,
        ...toFrame(editor, {
          top: start.top,
          bottom,
          left: start.left,
          right: oneLine ? end.right : start.left,
        }),
        focused: editor.isFocused,
        inTable: isInTable(selection.$from),
        canBeCard: empty && editor.can().command(showAsCard),
        block: blockTypes.findLast((type) => type.isActive!(editor))?.id,
        marks: MARKS.filter(({ name }) => editor.isActive(name)).map(
          ({ name }) => name as string,
        ),
      };
    },
  });

  // Appears only once the selection is made, not while it grows.
  useEffect(() => {
    if (editor.isDestroyed) {
      return;
    }
    const { dom } = editor.view;
    const start = () => setSelecting(true);
    const end = () => setSelecting(false);
    dom.addEventListener("pointerdown", start);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      dom.removeEventListener("pointerdown", start);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [editor]);

  const available = state !== null;
  useEffect(() => {
    if (editor.isDestroyed) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (
        available &&
        event.key.toLowerCase() === "k" &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault();
        setLinking(true);
      } else if (available && event.key === "F10" && event.altKey) {
        event.preventDefault();
        toolbar.current?.querySelector("button")?.focus();
      }
    }
    const { dom } = editor.view;
    dom.addEventListener("keydown", handleKeyDown);
    return () => dom.removeEventListener("keydown", handleKeyDown);
  }, [editor, available]);

  if (!state || selecting || !(state.focused || inside)) {
    return null;
  }

  // Everything also includes what lies around the text, which has no format.
  function selectText(chain: ChainedCommands) {
    const { selection, doc } = editor.state;
    const range = selection instanceof AllSelection && getTextRange(doc);
    return range ? chain.setTextSelection(range) : chain;
  }

  const run = (change: (chain: ChainedCommands) => ChainedCommands) =>
    change(selectText(editor.chain().focus())).run();

  function closeLink() {
    setLinking(false);
    setInside(false);
    editor.commands.focus();
  }

  /** Escape only leaves the toolbar, and not the dialog that it may be in. */
  function listen(element: HTMLDivElement | null) {
    toolbar.current = element;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeLink();
      }
    }
    // A dialog listens to the document, like React does.
    element?.addEventListener("keydown", handleKeyDown);
    return () => element?.removeEventListener("keydown", handleKeyDown);
  }

  const showsLink = linking || state.empty;
  // The notes of a task have fewer.
  const marks = MARKS.filter(({ name }) => name in editor.schema.marks);
  const width = showsLink
    ? LINK_WIDTH
    : BLOCK_WIDTH + marks.length * MARK_WIDTH;
  const current = blockTypes.find(({ id }) => id === state.block);

  return (
    <div
      ref={listen}
      role="toolbar"
      aria-label={showsLink ? "Link" : "Format"}
      className={cn(
        popupClass,
        "absolute z-30 flex max-w-full items-center gap-0.5 p-1",
        // All of it fits on the narrowest phone.
        !showsLink &&
          "max-[22.5rem]:gap-0 max-[22.5rem]:[&>button[aria-pressed]]:w-7",
        state.above && "-translate-y-full",
      )}
      style={{
        width: showsLink ? width : undefined,
        left: clampLeft(
          editor,
          (state.left + state.right) / 2 - width / 2,
          width,
        ),
        top: state.above ? state.top - 6 : state.bottom + 8,
      }}
      onMouseDown={(event) => {
        // Keeps the text selected.
        if (!(event.target instanceof HTMLInputElement)) {
          event.preventDefault();
        }
      }}
      onFocus={() => setInside(true)}
      onBlur={(event) => {
        if (
          !event.currentTarget.contains(event.relatedTarget) &&
          // The menu of this toolbar opens elsewhere in the document.
          !event.currentTarget.querySelector("[aria-expanded=true]")
        ) {
          setInside(false);
          setLinking(false);
        }
      }}
    >
      {linking ? (
        <LinkForm
          href={state.href}
          onSubmit={(href) => {
            setLinking(false);
            setInside(false);
            run((chain) => chain.extendMarkRange("link").setLink({ href }));
          }}
        />
      ) : state.empty ? (
        <>
          <a
            href={isSafeLink(state.href) ? state.href : undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-sm px-2 text-sm text-primary hover:bg-muted"
          >
            <span className="truncate">
              {state.href.replace(/^(https?:\/\/|mailto:|tel:)/, "")}
            </span>
            <ExternalLinkIcon className="size-3.5 shrink-0" />
          </a>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Edit link"
            title="Edit link"
            onClick={() => setLinking(true)}
          >
            <PencilIcon />
          </Button>
          {state.canBeCard && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Show as card"
              title="Show as card"
              onClick={() => run((chain) => chain.command(showAsCard))}
            >
              <GalleryVerticalIcon />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Remove link"
            title="Remove link"
            onClick={() =>
              run((chain) => chain.extendMarkRange("link").unsetLink())
            }
          >
            <UnlinkIcon />
          </Button>
        </>
      ) : (
        <>
          {/* A cell only has text. */}
          {!state.inTable && (
            <>
              <Menu>
                <MenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      className="max-w-36 text-foreground"
                      aria-label={`Turn into, now ${current?.name ?? "Text"}`}
                    />
                  }
                >
                  <span className="truncate">{current?.name ?? "Text"}</span>
                  <ChevronDownIcon />
                </MenuTrigger>
                <MenuContent finalFocus={false}>
                  {blockTypes.map(({ id, name, icon: Icon, apply }) => (
                    <MenuItem
                      key={id}
                      onClick={() => {
                        run(apply);
                        requestAnimationFrame(() => focusEditor(editor));
                      }}
                    >
                      <Icon />
                      {name}
                    </MenuItem>
                  ))}
                </MenuContent>
              </Menu>
              <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-border" />
            </>
          )}
          {marks.map(({ name, label, icon: Icon, ...mark }) => (
            <Button
              key={name}
              variant="ghost"
              size="icon-sm"
              aria-label={label}
              title={"key" in mark ? `${label} (⌘/Ctrl ${mark.key})` : label}
              aria-pressed={state.marks.includes(name)}
              className="aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              onClick={() => run((chain) => chain.toggleMark(name))}
            >
              <Icon />
            </Button>
          ))}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Link"
            title="Link (⌘/Ctrl K)"
            aria-pressed={state.href !== ""}
            className="aria-pressed:bg-accent aria-pressed:text-accent-foreground"
            onClick={() => setLinking(true)}
          >
            <LinkIcon />
          </Button>
        </>
      )}
    </div>
  );
}
