import { notFound } from "next/navigation";
import { connection } from "next/server";

import { PageContent } from "@/components/editor/page-content";
import { getLegalText } from "@/db/admin/legal-texts";
import { formatShortDate } from "@/lib/dates/due-date";
import { getToday } from "@/lib/dates/request-date";
import { toDateString } from "@/lib/dates/today";
import { LEGAL_TEXTS, type LegalKind } from "@/lib/legal/legal";

/** A text that an admin has published. */
export async function LegalText({ kind }: { kind: LegalKind }) {
  await connection();
  const [found, { today, timeZone }] = await Promise.all([
    getLegalText(kind),
    getToday(),
  ]);
  if (!found) {
    notFound();
  }
  return (
    <>
      <h1 className="font-title text-title">{LEGAL_TEXTS[kind].title}</h1>
      <p className="mt-2 mb-8 text-sm text-muted-foreground">
        Last changed on{" "}
        {formatShortDate(toDateString(found.publishedAt, timeZone), today)}
      </p>
      <PageContent
        content={found.content}
        tasks={[]}
        lists={[]}
        projects={[]}
        columns={[]}
        today={today}
      />
    </>
  );
}
