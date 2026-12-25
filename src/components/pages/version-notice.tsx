"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { restoreVersionAction } from "@/app/page-actions";
import { useOfferUndo } from "@/components/shared/undo";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import { Button } from "@/components/ui/button";
import { useServerChange } from "@/hooks/use-server-change";
import { announcePageChange } from "@/lib/pages/page-changes";
import { getVersionsHref } from "@/lib/pages/page-versions";

/** Says which version of a page is shown, leads to the others and brings it back. */
export function VersionNotice({
  pageId,
  versionId,
  moment,
  olderId,
  newerId,
}: {
  pageId: string;
  versionId: string;
  /** When the page was like this, such as "yesterday at 19:16". */
  moment: string;
  olderId: string | undefined;
  newerId: string | undefined;
}) {
  const router = useRouter();
  const offerUndo = useOfferUndo();
  const [restoring, startRestore] = useServerChange();

  async function restore(id: string) {
    const { keptId } = await restoreVersionAction(pageId, id);
    announcePageChange(pageId);
    return keptId;
  }

  const handleRestore = () =>
    startRestore(async () => {
      offerUndo(null);
      const keptId = await restore(versionId);
      if (!keptId) {
        offerUndo({ message: "This version is not there anymore" });
        return;
      }
      router.push(`/pages/${pageId}`, { transitionTypes: [VIEW_CHANGE] });
      offerUndo({
        message: `Restored the text from ${moment}`,
        async undo() {
          await restore(keptId);
        },
      });
    });

  return (
    <div className="sticky top-3 z-20 mt-5 mb-6 flex flex-wrap items-center gap-x-1 gap-y-2 rounded-lg bg-muted py-2 pr-2 pl-4">
      <p className="pr-2">From {moment}</p>
      <div className="ml-auto flex items-center gap-1">
        <Step name="Older version" pageId={pageId} versionId={olderId}>
          <ChevronLeftIcon />
        </Step>
        <Step name="Newer version" pageId={pageId} versionId={newerId}>
          <ChevronRightIcon />
        </Step>
        <Button
          size="sm"
          className="ml-1"
          onClick={handleRestore}
          disabled={restoring}
        >
          Restore
        </Button>
      </div>
    </div>
  );
}

/** Leads to the version before or after the one that is shown, if there is one. */
const Step = ({
  name,
  pageId,
  versionId,
  children,
}: {
  name: string;
  pageId: string;
  versionId: string | undefined;
  children: ReactNode;
}) => (
  <Button
    variant="ghost"
    size="icon-sm"
    aria-label={name}
    title={name}
    disabled={!versionId}
    {...(versionId && {
      nativeButton: false,
      render: <Link href={getVersionsHref(pageId, versionId)} replace />,
    })}
  >
    {children}
  </Button>
);
