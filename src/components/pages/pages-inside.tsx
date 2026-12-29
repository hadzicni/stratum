"use client";

import { FolderPlusIcon, PlusIcon } from "lucide-react";

import { useNewFolder } from "@/components/pages/new-folder";
import { useCreatePage } from "@/components/pages/new-page";
import { PageIcon } from "@/components/pages/page-icon";
import { WithPagePreview } from "@/components/pages/page-preview";
import { EmptyState } from "@/components/shared/empty-state";
import { ViewLink } from "@/components/shared/view-link";
import { Button } from "@/components/ui/button";
import type { PageSummary } from "@/db/pages/page-queries";
import { formatShortDate } from "@/lib/dates/due-date";
import { toDateString } from "@/lib/dates/today";
import { useLastEdit } from "@/lib/pages/page-changes";
import { getPageTitle } from "@/lib/pages/page-tree";
import { cn } from "@/lib/utils";

// In the column next to a page, everything is smaller than below its text.
const sectionClass =
  "mt-4 border-t pt-4 aside:mt-0 aside:border-t-0 aside:pt-0";
const headingClass =
  "text-lg font-semibold tracking-tight aside:text-sm aside:font-medium aside:tracking-normal";

/** The pages that are inside another one. Without any, there is only room for it in the column. */
export function PagesInside({
  id,
  pages,
}: {
  id: string;
  pages: PageSummary[];
}) {
  const { createPage, creating } = useCreatePage();

  return (
    <nav
      aria-label="Pages inside"
      className={cn(sectionClass, pages.length === 0 && "max-aside:hidden")}
    >
      <div className="mb-1.5 flex items-center justify-between gap-3 aside:mb-0.5">
        <h2 className={headingClass}>Pages inside</h2>
        <Button
          variant="ghost"
          size="sm"
          className="-mr-2.5 aside:-mr-1.5 aside:size-6 aside:rounded-sm aside:p-0"
          title="Add page"
          disabled={creating}
          onClick={() => createPage(id)}
        >
          <PlusIcon />
          <span className="aside:sr-only">Add page</span>
        </Button>
      </div>
      {pages.length > 0 ? (
        <PageLinks pages={pages} beside />
      ) : (
        <p className="text-sm text-muted-foreground">None yet</p>
      )}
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
      <div className="mb-2 -ml-2.5 flex flex-wrap gap-1">
        <Button
          variant="ghost"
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
  <nav aria-label="Linked from" className={sectionClass}>
    <h2 className={cn(headingClass, "mb-1.5 aside:mb-1")}>Linked from</h2>
    <PageLinks pages={pages} beside />
  </nav>
);

/** When pages were last edited, by their IDs. */
type Edits = { byId: Map<string, Date>; today: string; timeZone: string };

const PageLinks = ({
  pages,
  edits,
  beside,
}: {
  pages: PageSummary[];
  edits?: Edits;
  /** Whether they are in the column next to a page, if there is one. */
  beside?: boolean;
}) => (
  <ul className="-mx-2">
    {pages.map((page) => (
      <li key={page.id}>
        <WithPagePreview id={page.id}>
          <ViewLink
            href={`/pages/${page.id}`}
            className={cn(
              "flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground",
              beside &&
                "aside:gap-2 aside:rounded-md aside:py-1 aside:text-sm aside:[&_svg]:size-3.5",
            )}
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
  const edit = useLastEdit(id, byId.get(id)!);
  const date = toDateString(edit, timeZone);
  return (
    <span className="ml-auto shrink-0 text-sm text-muted-foreground">
      <span className="sr-only">edited </span>
      {date === today ? "Today" : formatShortDate(date, today)}
    </span>
  );
}
