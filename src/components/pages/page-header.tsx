"use client";

import { Fragment, useEffect, useState } from "react";
import {
  EllipsisIcon,
  ImageIcon,
  LockIcon,
  ShapesIcon,
  StarIcon,
} from "lucide-react";

import {
  movePageAction,
  setPageFavoriteAction,
  setPageIconAction,
} from "@/actions/pages";
import { PageCover, usePageCover } from "@/components/pages/page-cover";
import { PageIcon } from "@/components/pages/page-icon";
import { PageMenu } from "@/components/pages/page-menu";
import { PageTitle } from "@/components/pages/page-title";
import { DayTag } from "@/components/shared/day-tag";
import { IconPicker } from "@/components/shared/icon-picker";
import { ViewLink } from "@/components/shared/view-link";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { PageSummary } from "@/db/pages/page-queries";
import type { Page } from "@/db/schema";
import { usePageLock } from "@/hooks/use-page-lock";
import { useServerChange } from "@/hooks/use-server-change";
import { formatDueDate } from "@/lib/dates/due-date";
import { getDayHref } from "@/lib/dates/week";
import { getAncestors, getPageTitle } from "@/lib/pages/page-tree";
import { cn } from "@/lib/utils";

// As high as a line of the title.
const iconClass =
  "size-9 md:-mt-0.5 md:size-10 [&_svg]:size-7 md:[&_svg]:size-8 [&_svg]:stroke-[1.5] [&_svg]:text-muted-foreground";

export function PageHeader({
  page,
  pages,
  today,
  words = 0,
  readOnly,
}: {
  page: Page & Pick<PageSummary, "projectId">;
  pages: PageSummary[];
  today: string;
  words?: number;
  readOnly: boolean;
}) {
  const { id, isFolder, title, icon, day } = page;
  // A folder without one of its own has the icon of all folders.
  const hasIcon = icon !== null || isFolder;
  const ancestors = getAncestors(pages, id);
  const favorite = page.favoritedAt !== null;
  const [pickingIcon, setPickingIcon] = useState(false);
  const [, startChange] = useServerChange();
  const cover = usePageCover(page);
  const toggleLock = usePageLock(page);
  /** Whether nothing in the page itself can be changed. */
  const fixed = readOnly || page.isLocked;

  // Next.js keeps hidden pages, so close the picker when leaving.
  useEffect(() => () => setPickingIcon(false), []);

  return (
    <header className="group/header">
      <div className="mb-3 flex min-h-8 items-center gap-1 max-md:-mt-4 md:absolute md:inset-x-4 md:top-3 md:mb-0 md:pl-2">
        <nav
          aria-label="Path"
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground"
        >
          {day && (
            <ViewLink href={getDayHref(day, today)} className="rounded-md">
              <DayTag date={day} className="hover:bg-day-line">
                {day === today ? "Today" : formatDueDate(day, today)}
              </DayTag>
            </ViewLink>
          )}
          {ancestors.map((ancestor, index) => (
            <Fragment key={ancestor.id}>
              {index > 0 && <span aria-hidden="true">/</span>}
              <ViewLink
                href={`/pages/${ancestor.id}`}
                className="flex min-w-0 items-center gap-1 rounded-sm underline-offset-4 hover:text-foreground hover:underline"
              >
                {(ancestor.icon || ancestor.isFolder) && (
                  <PageIcon
                    icon={ancestor.icon}
                    isFolder={ancestor.isFolder}
                    className="[&_svg]:size-3.5"
                  />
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
            {page.isLocked && (
              <Button
                variant="ghost"
                size="sm"
                aria-label="Unlock"
                title="Unlock, to change this page"
                onClick={toggleLock}
              >
                <LockIcon />
                Locked
              </Button>
            )}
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
              cover={page.isLocked ? undefined : cover}
              open={{ page, words }}
              history={{
                createdAt: page.createdAt,
                editedAt: page.editedAt,
                today,
              }}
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
      {/* What can be added to the page has its place below it. */}
      <PageCover cover={cover} className="mb-4 md:mb-10" />
      {/* One head: the icon lies in front of the title, outside of the text if there is
          room for that. */}
      <div
        className={cn(
          "relative flex items-start",
          hasIcon ? "gap-2.5 md:gap-3 min-[84rem]:-ml-13" : "flex-col",
        )}
      >
        {fixed ? (
          hasIcon && (
            <PageIcon icon={icon} isFolder={isFolder} className={iconClass} />
          )
        ) : (
          <Popover open={pickingIcon} onOpenChange={setPickingIcon}>
            <PopoverTrigger
              aria-label={hasIcon ? "Change icon" : "Add icon"}
              render={
                hasIcon ? (
                  <button
                    type="button"
                    className="shrink-0 rounded-xl transition-colors hover:bg-muted"
                  />
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-2.5 opacity-0 group-focus-within/header:opacity-100 group-hover/header:opacity-100 data-popup-open:opacity-100 md:absolute md:bottom-full md:mb-1 pointer-coarse:opacity-100"
                  />
                )
              }
            >
              {hasIcon ? (
                <PageIcon
                  icon={icon}
                  isFolder={isFolder}
                  className={iconClass}
                />
              ) : (
                <>
                  <ShapesIcon />
                  Add icon
                </>
              )}
            </PopoverTrigger>
            <PopoverContent label="Choose an icon">
              <IconPicker
                current={icon}
                onSelect={(icon) => {
                  setPickingIcon(false);
                  startChange(async () => {
                    await setPageIconAction(id, icon);
                  });
                }}
              />
            </PopoverContent>
          </Popover>
        )}
        {!fixed && !cover.src && (
          // On a touch screen, it is only in the menu.
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "absolute bottom-full mb-1 -ml-2.5 opacity-0 group-focus-within/header:opacity-100 group-hover/header:opacity-100 max-md:hidden pointer-coarse:hidden",
              !hasIcon && "left-24",
            )}
            onClick={cover.choose}
          >
            <ImageIcon />
            Add cover
          </Button>
        )}
        <div className="w-full min-w-0 grow">
          {fixed ? (
            <h1 className="font-title text-title wrap-anywhere">
              {getPageTitle(page)}
            </h1>
          ) : (
            <PageTitle id={id} title={title} />
          )}
        </div>
      </div>
    </header>
  );
}
