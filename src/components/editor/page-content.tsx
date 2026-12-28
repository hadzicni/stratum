import type { ReactNode } from "react";
import type { JSONContent } from "@tiptap/core";
import { renderToReactElement } from "@tiptap/static-renderer/pm/react";

import { CalloutIcon } from "@/components/editor/callout";
import { StaticCode } from "@/components/editor/code/static-code";
import { ContentsList } from "@/components/editor/contents-block";
import { FileCard } from "@/components/editor/files/file-block";
import { StaticImage } from "@/components/editor/files/image-block";
import { LinkCardContent } from "@/components/editor/link-card";
import { PageMentionLink } from "@/components/editor/mentions/page-mention";
import { TaskMentionLink } from "@/components/editor/mentions/task-mention";
import type { PageTasks } from "@/components/editor/page-tasks";
import { StaticToggle } from "@/components/editor/static-toggle";
import { TaskItem } from "@/components/tasks/task-item";
import { schema } from "@/lib/editor/content";
import { contentExtensions } from "@/lib/editor/extensions";
import { getOutline } from "@/lib/editor/outline";
import { cn } from "@/lib/utils";

/**
 * The content of a page without the editor. It is shown for pages in the trash
 * and until the editor has loaded, and has the same elements as the editor.
 */
export function PageContent({
  content,
  tasks,
  lists,
  projects,
  columns,
  today,
  className,
  renderTask,
  canDoTasks = false,
}: Omit<PageTasks, "pageId"> & {
  content: JSONContent | null;
  className?: string;
  /** Shows the task of a block in another way. */
  renderTask?: (blockId: string | null, text: string) => ReactNode;
  /** Whether its tasks can be changed, although the text cannot. */
  canDoTasks?: boolean;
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
              task: ({ node }) => {
                if (renderTask) {
                  return renderTask(node.attrs.id, node.attrs.text);
                }
                if (!node.attrs.id) {
                  return (
                    <div className="node-task flex gap-3 px-2 py-1.5">
                      <span className="mt-0.75 size-5 shrink-0 rounded-full border-[1.5px] border-muted-foreground/60" />
                      {node.attrs.text}
                    </div>
                  );
                }
                const task = tasks.find(
                  ({ blockId }) => blockId === node.attrs.id,
                );
                return (
                  <div className="node-task whitespace-normal">
                    {task && !task.deletedAt ? (
                      <TaskItem
                        as="div"
                        task={task}
                        lists={lists}
                        projects={projects}
                        columns={columns}
                        today={today}
                        readOnly={!canDoTasks}
                      />
                    ) : (
                      <div className="min-h-9 px-2 py-1.5 text-muted-foreground">
                        {task ? <s>{task.title}</s> : node.attrs.text}
                      </div>
                    )}
                  </div>
                );
              },
              contents: () => (
                <nav aria-label="Contents" data-contents="">
                  <ContentsList
                    entries={getOutline(schema.nodeFromJSON(content))}
                  />
                </nav>
              ),
              image: ({ node }) => <StaticImage {...node.attrs} />,
              linkCard: ({ node }) => <LinkCardContent {...node.attrs} />,
              file: ({ node }) => <FileCard {...node.attrs} />,
              pageMention: ({ node: { attrs } }) => (
                <PageMentionLink id={attrs.id} title={attrs.title} />
              ),
              taskMention: ({ node: { attrs } }) => (
                <TaskMentionLink
                  id={attrs.id}
                  title={attrs.title}
                  readOnly={!canDoTasks}
                />
              ),
              codeBlock: ({ node }) => (
                <StaticCode
                  code={node.textContent}
                  language={node.attrs.language}
                />
              ),
              toggle: ({ node, children }) => (
                <StaticToggle initiallyOpen={node.attrs.open}>
                  {children}
                </StaticToggle>
              ),
              callout: ({ node, children }) => (
                <div data-callout="">
                  <span data-callout-icon="">
                    <CalloutIcon icon={node.attrs.icon} />
                  </span>
                  <div data-callout-content="">{children}</div>
                </div>
              ),
            },
          },
        })}
    </div>
  );
}
