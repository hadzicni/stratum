import { Editor, getExtensionField } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { contentExtensions } from "./editor/extensions";
import {
  getKeyLabel,
  getShortcutGroups,
  getSpokenKeys,
  splitKeys,
  TEXT_SHORTCUTS,
} from "./shortcuts";

/** All keys that the blocks and marks of a page react to. */
function getEditorKeys(): Set<string> {
  const editor = new Editor({
    element: null,
    extensions: contentExtensions,
    content: { type: "doc", content: [{ type: "paragraph" }] },
  });
  const keys = editor.extensionManager.extensions.flatMap((extension) => {
    const { name, options, storage } = extension;
    const getKeys = getExtensionField<(() => object) | undefined>(
      extension,
      "addKeyboardShortcuts",
      {
        name,
        options,
        storage,
        editor,
        type: editor.schema.nodes[name] ?? editor.schema.marks[name],
      } as never,
    );
    return Object.keys(getKeys?.() ?? {});
  });
  return new Set(keys.map(normalize));
}

const normalize = (key: string) =>
  key.toLowerCase().split(/[-+]/).toSorted().join("+");

describe("getShortcutGroups", () => {
  it("shows the current view first, and always all of them", () => {
    const titles = (path: string) =>
      getShortcutGroups(path).map(({ title }) => title);

    expect(titles("/settings")[0]).toBe("Everywhere");
    expect(titles("/month")[0]).toBe("Month");
    expect(titles("/lists/1")[0]).toBe("Board");
    expect(titles("/pages/1").toSorted()).toEqual(titles("/week").toSorted());
  });

  it("only has keys for text that the editor knows", () => {
    const known = getEditorKeys();
    const listed = TEXT_SHORTCUTS.shortcuts.flatMap(({ keys: [first] }) =>
      normalize(first),
    );

    expect(listed.filter((key) => !known.has(key))).toEqual([]);
  });
});

describe("keys", () => {
  it("splits a combination into steps", () => {
    expect(splitKeys("Alt+Shift+↑")).toEqual([["Alt", "Shift", "↑"]]);
    expect(splitKeys("g b")).toEqual([["g"], ["b"]]);
  });

  it("names them as on the keyboard", () => {
    expect(getKeyLabel("Mod", true)).toBe("⌘");
    expect(getKeyLabel("Mod", false)).toBe("Ctrl");
    expect(getKeyLabel("n", true)).toBe("N");
    expect(getKeyLabel("Tab", true)).toBe("Tab");
  });

  it("says them for screen readers", () => {
    expect(getSpokenKeys("Mod+Shift+S", true)).toBe("Command Shift S");
    expect(getSpokenKeys("g b", false)).toBe("g, then b");
  });
});
