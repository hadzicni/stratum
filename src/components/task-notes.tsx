import { splitLinks } from "@/lib/links";

export function TaskNotes({ notes }: { notes: string }) {
  return (
    <p className="line-clamp-4 pl-[1.875rem] text-sm wrap-anywhere whitespace-pre-line text-muted-foreground">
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
