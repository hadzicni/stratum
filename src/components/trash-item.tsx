"use client";

import { useState, useTransition } from "react";
import Link from "next/link";

import { restorePageAction } from "@/app/page-actions";
import { DeleteForeverDialog } from "@/components/delete-forever-dialog";
import { PageIcon } from "@/components/page-icon";
import { Button } from "@/components/ui/button";
import type { TrashedPage } from "@/db/pages";
import { getPageTitle } from "@/lib/page-tree";

export function TrashItem({
  page,
  deletedOn,
}: {
  page: TrashedPage;
  deletedOn: string;
}) {
  const { id, icon, pagesInside } = page;
  const title = getPageTitle(page);
  const [restoring, startRestore] = useTransition();
  const [deleting, setDeleting] = useState(false);

  return (
    <li className="flex flex-wrap items-center gap-x-2 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/60">
      <div className="flex min-w-48 flex-1 items-center gap-2.5 [&_svg]:size-4 [&_svg]:text-muted-foreground">
        <PageIcon icon={icon} />
        <div className="min-w-0">
          <Link
            href={`/pages/${id}`}
            className="block truncate rounded-sm font-medium"
          >
            {title}
          </Link>
          <p className="text-sm text-muted-foreground">
            Deleted {deletedOn}
            {pagesInside > 0 &&
              `, with ${pagesInside} ${pagesInside === 1 ? "page" : "pages"} inside`}
          </p>
        </div>
      </div>
      <div className="ml-auto flex gap-1">
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Delete "${title}" for good`}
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
      <DeleteForeverDialog id={id} open={deleting} onOpenChange={setDeleting} />
    </li>
  );
}
