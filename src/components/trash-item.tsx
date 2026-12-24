"use client";

import { useState } from "react";

import { restorePageAction } from "@/app/page-actions";
import { DeleteForeverDialog } from "@/components/delete-forever-dialog";
import { PageIcon } from "@/components/page-icon";
import { TrashRow } from "@/components/trash-row";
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
    <TrashRow
      icon={<PageIcon icon={icon} isFolder={isFolder} className="mt-px" />}
      title={
        <ViewLink
          href={`/pages/${id}`}
          className="block truncate rounded-sm font-medium"
        >
          {title}
        </ViewLink>
      }
      name={title}
      deletedOn={deletedOn}
      deletedDay={deletedDay}
      detail={
        pagesInside > 0 &&
        ` with ${pagesInside} ${pagesInside === 1 ? "page" : "pages"} inside`
      }
      onRestore={() => startRestore(() => restorePageAction(id))}
      onDelete={() => setDeleting(true)}
      disabled={restoring}
    >
      <DeleteForeverDialog
        id={id}
        isFolder={isFolder}
        open={deleting}
        onOpenChange={setDeleting}
      />
    </TrashRow>
  );
}
