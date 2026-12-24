import { splitLinks } from "@/lib/links";

export function TaskNotes({ notes }: { notes: string }) {
  return (
    <p className="line-clamp-4 pl-7 text-xs wrap-anywhere whitespace-pre-line text-muted-foreground">
      {splitLinks(notes).map(({ text, href }, index) =>
        href ? (
          <a
            key={index}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="rounded-sm underline underline-offset-2 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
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
