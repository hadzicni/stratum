"use client";

import { FolderPlusIcon, PlusIcon } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { useNewFolder } from "@/components/new-folder";
import { useCreatePage } from "@/components/new-page";
import { PageIcon } from "@/components/page-icon";
import { WithPagePreview } from "@/components/page-preview";
import { Button } from "@/components/ui/button";
import { ViewLink } from "@/components/view-link";
import type { PageSummary } from "@/db/pages";
import { formatShortDate } from "@/lib/due-date";
import { getLastEdit } from "@/lib/page-changes";
import { getPageTitle } from "@/lib/page-tree";
import { toDateString } from "@/lib/today";

/** The pages that are inside another one, below its text. */
export function PagesInside({
  id,
  pages,
}: {
  id: string;
  pages: PageSummary[];
}) {
  const { createPage, creating } = useCreatePage();

  return (
    <nav aria-label="Pages inside" className="mt-4 border-t pt-4">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Pages inside</h2>
        <Button
          variant="ghost"
          size="sm"
          className="-mr-2.5"
          disabled={creating}
          onClick={() => createPage(id)}
        >
          <PlusIcon />
          Add page
        </Button>
      </div>
      <PageLinks pages={pages} />
    </nav>
  );
}

/** What is in a folder, which is all there is to see of it. */
export function FolderContents({
  id,
  pages,
  edits,
}: {
  id: string;
  pages: PageSummary[];
  edits: Edits;
}) {
  const { createPage, creating } = useCreatePage();
  const newFolder = useNewFolder();

  return (
    <nav aria-label="In this folder" className="mt-5">
      <div className="mb-4 flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={creating}
          onClick={() => createPage(id)}
        >
          <PlusIcon />
          New page
        </Button>
        <Button variant="ghost" size="sm" onClick={() => newFolder(id)}>
          <FolderPlusIcon />
          New folder
        </Button>
      </div>
      {pages.length > 0 ? (
        <PageLinks pages={pages} edits={edits} />
      ) : (
        <div className="pt-4">
          <EmptyState drawing="nothing" title="Nothing in here yet">
            Create a page here, or move one into this folder in the sidebar.
          </EmptyState>
        </div>
      )}
    </nav>
  );
}

/** The pages that link to this one. */
export const LinkedFrom = ({ pages }: { pages: PageSummary[] }) => (
  <nav aria-label="Linked from" className="mt-4 border-t pt-4">
    <h2 className="mb-1.5 text-lg font-semibold tracking-tight">Linked from</h2>
    <PageLinks pages={pages} />
  </nav>
);

/** When pages were last edited, by their IDs. */
type Edits = { byId: Map<string, Date>; today: string; timeZone: string };

const PageLinks = ({
  pages,
  edits,
}: {
  pages: PageSummary[];
  edits?: Edits;
}) => (
  <ul className="-mx-2">
    {pages.map((page) => (
      <li key={page.id}>
        <WithPagePreview id={page.id}>
          <ViewLink
            href={`/pages/${page.id}`}
            className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"
          >
            <PageIcon icon={page.icon} isFolder={page.isFolder} />
            <span className="truncate">{getPageTitle(page)}</span>
            {edits?.byId.has(page.id) && (
              <EditedOn id={page.id} edits={edits} />
            )}
          </ViewLink>
        </WithPagePreview>
      </li>
    ))}
  </ul>
);

function EditedOn({
  id,
  edits: { byId, today, timeZone },
}: {
  id: string;
  edits: Edits;
}) {
  const date = toDateString(getLastEdit(id, byId.get(id)!), timeZone);
  return (
    <span className="ml-auto shrink-0 text-sm text-muted-foreground">
      <span className="sr-only">edited </span>
      {date === today ? "Today" : formatShortDate(date, today)}
    </span>
  );
}
