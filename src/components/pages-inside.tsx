"use client";

import { PlusIcon } from "lucide-react";

import { useCreatePage } from "@/components/new-page";
import { PageIcon } from "@/components/page-icon";
import { Button } from "@/components/ui/button";
import { ViewLink } from "@/components/view-link";
import type { PageSummary } from "@/db/pages";
import { getPageTitle } from "@/lib/page-tree";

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
      <ul className="-mx-2">
        {pages.map((page) => (
          <li key={page.id}>
            <ViewLink
              href={`/pages/${page.id}`}
              className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"
            >
              <PageIcon icon={page.icon} />
              <span className="truncate">{getPageTitle(page)}</span>
            </ViewLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
