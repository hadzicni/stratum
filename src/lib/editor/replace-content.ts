import type { JSONContent } from "@tiptap/core";
import { Node } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { ReplaceStep } from "@tiptap/pm/transform";

/**
 * Shows other content without saving it. Only what differs is replaced, so that
 * the cursor stays where it is. Returns null if nothing differs.
 */
export function replaceContent(
  { doc, schema, tr }: EditorState,
  content: JSONContent | null,
): Transaction | null {
  const next = content
    ? Node.fromJSON(schema, content)
    : schema.topNodeType.createAndFill()!;
  const start = doc.content.findDiffStart(next.content);
  const end = doc.content.findDiffEnd(next.content);
  if (start === null || !end) {
    return null;
  }
  // Repeated text can make both ends overlap.
  const overlap = Math.max(0, start - Math.min(end.a, end.b));
  // Exactly there. "tr.replace()" may look for a place that fits better, which adds
  // cells to a table.
  return tr
    .step(
      new ReplaceStep(
        start,
        end.a + overlap,
        next.slice(start, end.b + overlap),
      ),
    )
    .setMeta("addToHistory", false)
    .setMeta("preventUpdate", true);
}
