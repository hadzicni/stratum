import { splitLinks } from "@/lib/links";
import { cn } from "@/lib/utils";

export function TaskNotes({
  notes,
  className,
}: {
  notes: string;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "line-clamp-4 pl-8 text-sm wrap-anywhere whitespace-pre-line text-muted-foreground",
        className,
      )}
    >
      {splitLinks(notes).map(({ text, href }, index) =>
        href ? (
          <a
            key={index}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="rounded-sm text-primary underline underline-offset-2"
          >
            {text}
          </a>
        ) : (
          text
        ),
      )}
    </p>
  );
}
