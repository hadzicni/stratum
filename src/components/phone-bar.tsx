"use client";

import { useRef, type ReactNode, type Ref } from "react";
import {
  CalendarRangeIcon,
  MenuIcon,
  PlusIcon,
  SearchIcon,
  SquareKanbanIcon,
} from "lucide-react";

import { useOpenOnClick } from "@/components/command-menu";
import { Glide } from "@/components/glide";
import { useNewTask } from "@/components/new-task";
import { ViewLink } from "@/components/view-link";
import { useCurrentPath } from "@/lib/current-path";

const itemClass =
  "relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs text-muted-foreground transition-[color,scale] active:scale-94 aria-[current=page]:font-medium aria-[current=page]:text-foreground [&_svg]:size-5";

type PhoneBarProps = {
  menuOpen: boolean;
  onMenu: () => void;
  menuRef: Ref<HTMLButtonElement>;
};

/** What a phone needs within reach of the thumb. It leaves while the user types. */
export function PhoneBar(props: PhoneBarProps) {
  return <PhoneBarLinks {...props} pathname={useCurrentPath()} />;
}

/** The bar without a current view, for while the path is not known yet. */
export function PhoneBarLinks({
  pathname,
  menuOpen,
  onMenu,
  menuRef,
}: PhoneBarProps & { pathname?: string }) {
  const bar = useRef<HTMLElement>(null);
  const newTask = useNewTask();
  const openSearch = useOpenOnClick();

  const mark = (current: boolean): ReactNode =>
    current && (
      <span
        aria-hidden="true"
        data-glide="tab"
        className="absolute inset-0 -z-10 rounded-xl bg-accent"
      />
    );

  return (
    <nav
      ref={bar}
      aria-label="Quick access"
      className="phone-bar fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] isolate z-20 mx-auto grid max-w-md grid-cols-5 items-center gap-0.5 rounded-[1.25rem] bg-popover p-1.5 shadow-raised ring-1 ring-foreground/8 transition-[translate,opacity,visibility] duration-calm ease-settle [view-transition-name:bar] md:hidden"
    >
      <ViewLink
        href="/board"
        className={itemClass}
        aria-current={pathname === "/board" ? "page" : undefined}
      >
        {mark(pathname === "/board")}
        <SquareKanbanIcon aria-hidden="true" />
        Board
      </ViewLink>
      <ViewLink
        href="/week"
        className={itemClass}
        aria-current={
          (pathname?.startsWith("/week") ?? false) ? "page" : undefined
        }
      >
        {mark(pathname?.startsWith("/week") ?? false)}
        <CalendarRangeIcon aria-hidden="true" />
        Week
      </ViewLink>
      <button
        type="button"
        aria-label="New task"
        aria-haspopup="dialog"
        className="mx-auto grid size-11 place-items-center rounded-full bg-primary text-primary-foreground transition-[scale] active:scale-92 [&_svg]:size-5"
        onClick={() => newTask.setOpen(true)}
      >
        <PlusIcon aria-hidden="true" />
      </button>
      <ViewLink
        href="/search"
        className={itemClass}
        aria-current={pathname === "/search" ? "page" : undefined}
        {...openSearch}
      >
        {mark(pathname === "/search")}
        <SearchIcon aria-hidden="true" />
        Search
      </ViewLink>
      <button
        ref={menuRef}
        type="button"
        aria-expanded={menuOpen}
        className={itemClass}
        onClick={onMenu}
      >
        <MenuIcon aria-hidden="true" />
        Menu
      </button>
      <Glide within={bar} on={pathname} />
    </nav>
  );
}
