import type { Editor } from "@tiptap/core";

import { COLORED } from "@/components/editor/code/code-colors";
import { MenuCheckboxItem } from "@/components/ui/menu";
import { getLanguage, LANGUAGES } from "@/lib/editor/code/languages";

/** The languages that a block of code can have, for a menu. */
export function LanguageItems({
  editor,
  pos,
}: {
  editor: Editor;
  pos: number;
}) {
  const code = editor.state.doc.nodeAt(pos);
  const current = getLanguage(code?.attrs.language)?.id;
  const setLanguage = (language: string | null) =>
    editor.view.dispatch(
      editor.state.tr
        .setNodeAttribute(pos, "language", language)
        .setMeta(COLORED, language),
    );
  return (
    <>
      <MenuCheckboxItem
        closeOnClick
        checked={!code?.attrs.language}
        onCheckedChange={() => setLanguage(null)}
      >
        Plain text
      </MenuCheckboxItem>
      {LANGUAGES.map(({ id, name }) => (
        <MenuCheckboxItem
          key={id}
          closeOnClick
          checked={id === current}
          onCheckedChange={() => setLanguage(id)}
        >
          {name}
        </MenuCheckboxItem>
      ))}
    </>
  );
}
