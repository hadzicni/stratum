"use client";

import { Fragment, useEffect, useState, useTransition } from "react";
import { EllipsisIcon, SmilePlusIcon, StarIcon } from "lucide-react";

import {
  movePageAction,
  setPageFavoriteAction,
  setPageIconAction,
} from "@/app/page-actions";
import { EmojiPicker } from "@/components/emoji-picker";
import { PageIcon } from "@/components/page-icon";
import { PageMenu } from "@/components/page-menu";
import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ViewLink } from "@/components/view-link";
import type { PageSummary } from "@/db/pages";
import type { Page } from "@/db/schema";
import { getAncestors, getPageTitle } from "@/lib/page-tree";
import { cn } from "@/lib/utils";

export function PageHeader({
  page,
  pages,
  readOnly,
}: {
  page: Page;
  pages: PageSummary[];
  readOnly: boolean;
}) {
  const { id, title, icon } = page;
  const ancestors = getAncestors(pages, id);
  const favorite = page.favoritedAt !== null;
  const [pickingIcon, setPickingIcon] = useState(false);
  const [, startChange] = useTransition();

  // Next.js keeps hidden pages, so close the picker when leaving.
  useEffect(() => () => setPickingIcon(false), []);

  return (
    <header className="group/header">
      <div className="mb-3 flex min-h-8 items-center gap-1 max-md:-mt-4 md:absolute md:inset-x-4 md:top-3 md:mb-0 md:pl-2">
        <nav
          aria-label="Path"
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground"
        >
          {ancestors.map((ancestor, index) => (
            <Fragment key={ancestor.id}>
              {index > 0 && <span aria-hidden="true">/</span>}
              <ViewLink
                href={`/pages/${ancestor.id}`}
                className="flex min-w-0 items-center gap-1 rounded-sm underline-offset-4 hover:text-foreground hover:underline"
              >
                {ancestor.icon && (
                  <PageIcon icon={ancestor.icon} className="text-sm" />
                )}
                <span className="max-w-40 truncate">
                  {getPageTitle(ancestor)}
                </span>
              </ViewLink>
            </Fragment>
          ))}
        </nav>
        {!readOnly && (
          <>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Favorite"
              title={favorite ? "Remove from favorites" : "Add to favorites"}
              aria-pressed={favorite}
              onClick={() =>
                startChange(() => setPageFavoriteAction(id, !favorite))
              }
            >
              <StarIcon
                className={cn(favorite && "fill-primary text-primary")}
              />
            </Button>
            <PageMenu
              page={page}
              pages={pages}
              onMove={(id, { parentId, beforeId }) =>
                startChange(async () => {
                  await movePageAction(id, parentId, beforeId);
                })
              }
              trigger={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Page actions"
                >
                  <EllipsisIcon />
                </Button>
              }
            />
          </>
        )}
      </div>
      {readOnly ? (
        icon && <PageIcon icon={icon} className="mb-4 size-14 text-[3.25rem]" />
      ) : (
        <Popover open={pickingIcon} onOpenChange={setPickingIcon}>
          <PopoverTrigger
            aria-label={icon ? `Change icon ${icon}` : "Add icon"}
            render={
              icon ? (
                <button
                  type="button"
                  className="mb-2.5 -ml-1.5 rounded-xl p-1.5 transition-colors hover:bg-muted"
                />
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mb-1 -ml-2.5 opacity-0 group-focus-within/header:opacity-100 group-hover/header:opacity-100 data-popup-open:opacity-100 pointer-coarse:opacity-100"
                />
              )
            }
          >
            {icon ? (
              <PageIcon icon={icon} className="size-14 text-[3.25rem]" />
            ) : (
              <>
                <SmilePlusIcon />
                Add icon
              </>
            )}
          </PopoverTrigger>
          <PopoverContent label="Choose an icon">
            <EmojiPicker
              current={icon}
              onSelect={(emoji) => {
                setPickingIcon(false);
                startChange(async () => {
                  await setPageIconAction(id, emoji);
                });
              }}
            />
          </PopoverContent>
        </Popover>
      )}
      {readOnly ? (
        <h1 className="text-title font-bold wrap-anywhere">
          {getPageTitle(page)}
        </h1>
      ) : (
        <PageTitle id={id} title={title} />
      )}
    </header>
  );
}
