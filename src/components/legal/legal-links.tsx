import { Fragment } from "react";
import Link from "next/link";
import { connection } from "next/server";

import { listLegalTexts } from "@/db/admin/legal-texts";
import { LEGAL_KINDS, LEGAL_TEXTS } from "@/lib/legal/legal";
import { cn } from "@/lib/utils";

/** Leads to the texts that an admin has published. Shows nothing without any. */
export async function LegalLinks({
  registering,
  className,
}: {
  /** Says that they apply to who creates an account. */
  registering?: boolean;
  className?: string;
}) {
  // Reads them when the page is requested, not when it is built.
  await connection();
  const texts = await listLegalTexts();
  const kinds = LEGAL_KINDS.filter((kind) => texts.has(kind));
  if (kinds.length === 0) {
    return null;
  }
  return (
    <p className={cn("text-sm text-muted-foreground", className)}>
      {registering && "By creating an account, you accept what is in the "}
      {kinds.map((kind, index) => (
        <Fragment key={kind}>
          {index > 0 && (registering ? " and the " : " · ")}
          <Link
            href={LEGAL_TEXTS[kind].href}
            className="rounded-sm underline underline-offset-4 hover:text-foreground"
          >
            {registering
              ? LEGAL_TEXTS[kind].title.toLowerCase()
              : LEGAL_TEXTS[kind].title}
          </Link>
        </Fragment>
      ))}
      {registering && "."}
    </p>
  );
}
