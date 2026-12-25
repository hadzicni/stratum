import { notFound } from "next/navigation";

import { LegalEditor } from "@/components/admin/legal-editor";
import { ViewTitle } from "@/components/shared/view-title";
import { getLegalText } from "@/db/admin/legal-texts";
import { requireAdmin } from "@/lib/auth/session";
import { isLegalKind, LEGAL_TEXTS } from "@/lib/legal/legal";
import { LEGAL_DRAFTS } from "@/lib/legal/legal-drafts";
import { legalToMarkdown } from "@/lib/legal/legal-markdown";

/** Where an admin writes one of the legal texts. */
export async function LegalEditorView({ kind }: { kind: string }) {
  await requireAdmin();
  if (!isLegalKind(kind)) {
    notFound();
  }
  const { title, href } = LEGAL_TEXTS[kind];
  const found = await getLegalText(kind);
  const published = found && legalToMarkdown(kind, found.content);
  return (
    <>
      <ViewTitle
        detail={
          <p className="mt-2 text-muted-foreground">
            Everyone can read it at {href}, also without an account.
          </p>
        }
      >
        {title}
      </ViewTitle>
      <LegalEditor
        key={found?.publishedAt.getTime()}
        kind={kind}
        published={published}
        draft={LEGAL_DRAFTS[kind]}
      />
    </>
  );
}
