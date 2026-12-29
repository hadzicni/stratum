"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";

import { saveLegalTextAction } from "@/actions/admin";
import { useOfferUndo } from "@/components/shared/undo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useServerChange } from "@/hooks/use-server-change";
import { LEGAL_TEXTS, type LegalKind } from "@/lib/legal/legal";

/** Writes a legal text as Markdown, starting from what is published or from a draft. */
export function LegalEditor({
  kind,
  published,
  draft,
}: {
  kind: LegalKind;
  /** Undefined if there is none yet. */
  published: string | undefined;
  draft: string;
}) {
  const id = useId();
  const offerUndo = useOfferUndo();
  const [text, setText] = useState(published ?? "");
  const [error, setError] = useState<string>();
  const [pending, startChange] = useServerChange();
  const { title, href } = LEGAL_TEXTS[kind];

  const save = (json: () => Promise<string | null>, message: string) =>
    startChange(async () => {
      setError(undefined);
      const { error } = await saveLegalTextAction(kind, await json());
      if (error) {
        setError(error);
      } else {
        offerUndo({ message });
      }
    });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    save(async () => {
      // Only needed now, and large.
      const { legalFromMarkdown } = await import("@/lib/legal/legal-markdown");
      return JSON.stringify(
        // The server says what is missing.
        legalFromMarkdown(kind, text) ?? {
          type: "doc",
          content: [{ type: "paragraph" }],
        },
      );
    }, `Published the ${title.toLowerCase()}`);
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="font-medium">
          Text, in Markdown
        </label>
        {!text && (
          <Button
            variant="ghost"
            size="sm"
            className="-mr-2.5"
            onClick={() => setText(draft)}
          >
            Start with a draft
          </Button>
        )}
      </div>
      <Textarea
        id={id}
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-describedby={`${id}-hint`}
        className="min-h-80"
      />
      <p id={`${id}-hint`} className="mt-2 text-sm text-muted-foreground">
        The draft says what Stratum stores. Replace what is marked with TODO,
        and have it checked by someone who knows the law: it is not legal
        advice.
      </p>
      <p role="alert" className="mt-3 text-sm text-destructive empty:hidden">
        {error}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          Publish
        </Button>
        {published !== undefined && (
          <>
            <Link
              href={href}
              className={buttonVariants({ variant: "secondary" })}
            >
              View
            </Link>
            <Button
              variant="ghost"
              disabled={pending}
              onClick={() =>
                save(async () => null, `Removed the ${title.toLowerCase()}`)
              }
            >
              Remove
            </Button>
          </>
        )}
      </div>
    </form>
  );
}
