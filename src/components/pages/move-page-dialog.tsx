"use client";

import { useState } from "react";
import { CornerLeftUpIcon } from "lucide-react";

import { PageIcon } from "@/components/pages/page-icon";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  getAncestors,
  getPageTitle,
  getSubtreeIds,
  listInTreeOrder,
  type PageNode,
} from "@/lib/pages/page-tree";

const optionClass =
  "flex w-full min-w-0 items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent focus-visible:-outline-offset-2 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

/** Lets the user pick the page or folder that a page moves into. */
export function MovePageDialog({
  page,
  pages,
  open,
  onOpenChange,
  onMove,
}: {
  page: PageNode;
  pages: PageNode[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMove: (parentId: string | null) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Move "${getPageTitle(page)}"`}>
        <Targets
          page={page}
          pages={pages}
          onMove={(parentId) => {
            onMove(parentId);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Only rendered while the dialog is open, since every page in the sidebar has one. */
function Targets({
  page,
  pages,
  onMove,
}: {
  page: PageNode;
  pages: PageNode[];
  onMove: (parentId: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const excluded = getSubtreeIds(pages, page.id);
  const word = query.trim().toLowerCase();
  const targets = listInTreeOrder(pages).filter(
    (target) =>
      !excluded.has(target.id) &&
      target.id !== page.parentId &&
      getPageTitle(target).toLowerCase().includes(word),
  );

  return (
    <>
      <Input
        aria-label="Search pages and folders"
        placeholder="Move into page or folder"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <ul className="-mx-2 min-h-0 overflow-y-auto overscroll-contain">
        {page.parentId && !word && (
          <li>
            <button
              type="button"
              className={optionClass}
              onClick={() => onMove(null)}
            >
              <span className="grid size-5 place-items-center">
                <CornerLeftUpIcon />
              </span>
              Top level
            </button>
          </li>
        )}
        {targets.map((target) => {
          const path = getAncestors(pages, target.id).map(getPageTitle);
          return (
            <li key={target.id}>
              <button
                type="button"
                className={optionClass}
                onClick={() => onMove(target.id)}
              >
                <PageIcon icon={target.icon} isFolder={target.isFolder} />
                <span className="truncate">{getPageTitle(target)}</span>
                {path.length > 0 && (
                  <span className="ml-auto max-w-1/2 shrink-0 truncate text-sm text-muted-foreground">
                    {path.join(" / ")}
                  </span>
                )}
              </button>
            </li>
          );
        })}
        {targets.length === 0 && (
          <li className="px-2 py-1.5 text-muted-foreground">
            {word ? "Nothing found." : "There is nothing else to move into."}
          </li>
        )}
      </ul>
    </>
  );
}
