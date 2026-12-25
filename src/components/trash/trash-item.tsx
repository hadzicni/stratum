"use client";

import { useState } from "react";

import { restorePageAction } from "@/actions/pages";
import { PageIcon } from "@/components/pages/page-icon";
import { ViewLink } from "@/components/shared/view-link";
import { DeleteForeverDialog } from "@/components/trash/delete-forever-dialog";
import { TrashRow } from "@/components/trash/trash-row";
import type { TrashedPage } from "@/db/pages/page-trash";
import { useServerChange } from "@/hooks/use-server-change";
import { getPageTitle } from "@/lib/pages/page-tree";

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
      id={id}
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
