import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { getTaskIds } from "@/lib/editor/blocks/block-ids";
import { parsePageContent } from "@/lib/editor/content";
import { findPageIcon } from "./page-icons";
import {
  BUILT_IN_TEMPLATES,
  fromTemplateContent,
  isEmptyContent,
  toTemplateContent,
} from "./templates";

const ID = "00000000-0000-4000-8000-000000000001";
const task = (id: string | null, text = "") => ({
  type: "task",
  attrs: { id, text },
});
const item = (checked: boolean) => ({
  type: "taskItem",
  attrs: { checked },
  content: [{ type: "paragraph" }],
});
const doc = (...content: JSONContent[]) => ({ type: "doc", content });

describe("BUILT_IN_TEMPLATES", () => {
  it.each(BUILT_IN_TEMPLATES)("can be saved as a page: $title", (template) => {
    const { content, icon } = template;
    expect(parsePageContent(JSON.stringify(content))).toMatchObject({
      content,
    });
    expect(findPageIcon(icon)).toBeDefined();
  });
});

describe("isEmptyContent", () => {
  it("knows an empty page", () => {
    expect(isEmptyContent(null)).toBe(true);
    expect(isEmptyContent(doc({ type: "paragraph" }))).toBe(true);
    expect(isEmptyContent(doc({ type: "horizontalRule" }))).toBe(false);
    expect(
      isEmptyContent(
        doc({ type: "paragraph", content: [{ type: "text", text: "a" }] }),
      ),
    ).toBe(false);
  });
});

describe("toTemplateContent", () => {
  it("keeps the titles of tasks and starts checklists again", () => {
    const content = doc(
      task(ID),
      task("deleted"),
      task(null, "typed"),
      task(null),
      { type: "taskList", content: [item(true), item(false)] },
    );
    expect(toTemplateContent(content, new Map([[ID, "pack"]]))).toEqual(
      doc(task(null, "pack"), task(null, "typed"), {
        type: "taskList",
        content: [item(false), item(false)],
      }),
    );
  });
});

describe("fromTemplateContent", () => {
  it("gives each task a block of its own", () => {
    const template = doc(task(null, "a"), task(null, "b"));
    const { content, tasks } = fromTemplateContent(template);
    expect(tasks.map(({ title }) => title)).toEqual(["a", "b"]);
    expect(getTaskIds(content)).toEqual(tasks.map(({ blockId }) => blockId));
    expect(new Set(getTaskIds(content)).size).toBe(2);
  });
});
