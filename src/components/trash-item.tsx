"use client";

import { useState } from "react";

import { restorePageAction } from "@/app/page-actions";
import { DeleteForeverDialog } from "@/components/delete-forever-dialog";
import { DayTag } from "@/components/day-tag";
import { PageIcon } from "@/components/page-icon";
import { Button } from "@/components/ui/button";
import { ViewLink } from "@/components/view-link";
import type { TrashedPage } from "@/db/pages";
import { getPageTitle } from "@/lib/page-tree";
import { useServerChange } from "@/lib/use-server-change";

export function TrashItem({
  page,
  deletedDay,
}: {
  page: TrashedPage;
  /** The name of the day the page was deleted on. */
  deletedDay: string;
}) {
  const { id, isFolder, icon, deletedOn, pagesInside } = page;
  const title = getPageTitle(page);
  const [restoring, startRestore] = useServerChange();
  const [deleting, setDeleting] = useState(false);

  return (
    <li className="flex items-center gap-x-2 gap-y-2.5 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted max-sm:flex-col max-sm:items-stretch">
      <div className="flex min-w-0 flex-1 items-start gap-3 [&_svg]:size-4 [&_svg]:text-muted-foreground">
        <PageIcon icon={icon} isFolder={isFolder} className="mt-px" />
        <div className="min-w-0">
          <ViewLink
            href={`/pages/${id}`}
            className="block truncate rounded-sm font-medium"
          >
            {title}
          </ViewLink>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Deleted <DayTag date={deletedOn}>{deletedDay}</DayTag>
            {pagesInside > 0 &&
              ` with ${pagesInside} ${pagesInside === 1 ? "page" : "pages"} inside`}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-1 max-sm:flex-row-reverse max-sm:justify-end max-sm:pl-8">
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Delete for good: "${title}"`}
          onClick={() => setDeleting(true)}
          disabled={restoring}
        >
          Delete for good
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label={`Restore "${title}"`}
          onClick={() => startRestore(() => restorePageAction(id))}
          disabled={restoring}
        >
          Restore
        </Button>
      </div>
      <DeleteForeverDialog
        id={id}
        isFolder={isFolder}
        open={deleting}
        onOpenChange={setDeleting}
      />
    </li>
  );
}
