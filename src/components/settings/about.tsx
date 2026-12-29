import { Suspense } from "react";

import { ShortcutsButton } from "@/components/commands/shortcuts";
import { WhatsNewButton } from "@/components/layout/whats-new";
import { LegalLinks } from "@/components/legal/legal-links";
import { Logo } from "@/components/shared/logo";
import { textLinkClass } from "@/components/shared/text-link";
import { ViewSection } from "@/components/shared/view-section";
import { REPOSITORY_HREF, version } from "@/lib/repository";

/** What the app is, and where to find out more. */
export function About() {
  return (
    <ViewSection
      title="About"
      description="A calm workspace for pages and tasks."
    >
      <div>
        <div className="flex items-center gap-3.5">
          <Logo className="size-11 shrink-0" />
          <div>
            <p className="font-medium">Stratum {version}</p>
            <p className="text-sm text-muted-foreground">
              Free and open source, under the MIT license.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <WhatsNewButton />
          <a
            href={REPOSITORY_HREF}
            target="_blank"
            rel="noreferrer"
            className={textLinkClass}
          >
            Source code
          </a>
          <ShortcutsButton />
        </div>
        <Suspense>
          <LegalLinks className="mt-4" />
        </Suspense>
      </div>
    </ViewSection>
  );
}
