import type { JSONContent } from "@tiptap/core";
import { renderToReactElement } from "@tiptap/static-renderer/pm/react";

import { contentExtensions } from "@/lib/editor/extensions";
import { cn } from "@/lib/utils";

/**
 * The content of a page without the editor. It is shown for pages in the trash
 * and until the editor has loaded, and has the same elements as the editor.
 */
export function PageContent({
  content,
  className,
}: {
  content: JSONContent | null;
  className?: string;
}) {
  return (
    <div className={cn("page-content", className)}>
      {content &&
        renderToReactElement({
          content,
          extensions: contentExtensions,
          options: {
            nodeMapping: {
              taskItem: ({ node, children }) => (
                <li data-type="taskItem" data-checked={node.attrs.checked}>
                  <label>
                    <input
                      type="checkbox"
                      checked={node.attrs.checked}
                      aria-label={node.firstChild?.textContent || "Empty item"}
                      disabled
                    />
                  </label>
                  <div>{children}</div>
                </li>
              ),
              callout: ({ node, children }) => (
                <div data-callout="">
                  <span data-callout-icon="">{node.attrs.icon}</span>
                  <div data-callout-content="">{children}</div>
                </div>
              ),
            },
          },
        })}
    </div>
  );
}
