import { Suspense } from "react";

import { LegalLinks } from "@/components/legal-links";
import { Logo } from "@/components/logo";
import { ShortcutsButton } from "@/components/shortcuts";
import { buttonVariants } from "@/components/ui/button";
import { ViewSection } from "@/components/view-section";
import { WhatsNewButton } from "@/components/whats-new";
import { REPOSITORY_HREF, version } from "@/lib/repository";
import { cn } from "@/lib/utils";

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
        <div className="mt-5 flex flex-wrap gap-2">
          <WhatsNewButton />
          <a
            href={REPOSITORY_HREF}
            target="_blank"
            rel="noreferrer"
            // Merges the border of all buttons with the one of this kind.
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Source code
          </a>
          <ShortcutsButton />
        </div>
        <Suspense>
          <LegalLinks className="mt-5" />
        </Suspense>
      </div>
    </ViewSection>
  );
}
