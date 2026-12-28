import type { ReactNode } from "react";

import type { NoteLine, Notes, NoteText } from "@/lib/tasks/notes";
import { cn } from "@/lib/utils";

const FORMATS = {
  bold: "strong",
  italic: "em",
  strike: "s",
  code: "code",
} as const;

function Text({ text, marks = [] }: NoteText) {
  return marks.reduceRight<ReactNode>((children, mark) => {
    if (mark.type === "link") {
      return (
        <a href={mark.attrs.href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      );
    }
    const Element = FORMATS[mark.type];
    return <Element>{children}</Element>;
  }, text);
}

const Line = ({ content = [] }: NoteLine) => (
  <p>
    {content.map((text, index) => (
      <Text key={index} {...text} />
    ))}
  </p>
);

/** The notes of a task as they are read, which look the same in the editor. */
export const TaskNotes = ({
  notes,
  className,
}: {
  notes: Notes;
  className?: string;
}) => (
  <div className={cn("task-notes", className)}>
    {notes.content.map((block, index) => {
      if (block.type === "paragraph") {
        return <Line key={index} {...block} />;
      }
      const items = block.content.map(({ content: [line] }, index) => (
        <li key={index}>
          <Line {...line} />
        </li>
      ));
      return block.type === "bulletList" ? (
        <ul key={index}>{items}</ul>
      ) : (
        <ol key={index} start={block.attrs.start}>
          {items}
        </ol>
      );
    })}
  </div>
);
