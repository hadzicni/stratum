"use client";

import type { Editor } from "@tiptap/core";

import {
  SuggestionMenu,
  type Suggestion,
} from "@/components/editor/menus/suggestion-menu";
import {
  findBlockTypes,
  type BlockType,
} from "@/lib/editor/blocks/block-types";
import { slashQuery } from "@/lib/editor/menus/slash-menu";

/** Offers blocks while the user types a "/" and the start of a name. */
export function SlashMenu({ editor }: { editor: Editor }) {
  const toSuggestion = (type: BlockType): Suggestion => ({
    id: type.id,
    icon: <type.icon />,
    name: type.name,
    detail: type.shortcut && (
      <kbd className="font-sans pointer-coarse:hidden">{type.shortcut}</kbd>
    ),
    pick: (range) =>
      type.apply(editor.chain().focus().deleteRange(range)).run(),
  });

  return (
    <SuggestionMenu
      editor={editor}
      query={slashQuery}
      label="Blocks"
      width={256}
      empty="No block found."
      getGroups={(text) => {
        const types = findBlockTypes(text);
        // A search shows few blocks, the best match first.
        return text
          ? [
              {
                title: "Found",
                titleHidden: true,
                suggestions: types.map(toSuggestion),
              },
            ]
          : [...Map.groupBy(types, ({ group }) => group)].map(
              ([title, types]) => ({
                title,
                suggestions: types.map(toSuggestion),
              }),
            );
      }}
    />
  );
}
