"use client";

import {
  Suspense,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  ViewTransition,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { MenuIcon, SearchIcon, XIcon } from "lucide-react";

import { useOpenOnClick } from "@/components/command-menu";
import { Logo } from "@/components/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { ViewChange } from "@/components/view-change";
import { VIEW_CHANGE, ViewLink } from "@/components/view-link";
import { cn } from "@/lib/utils";

/**
 * Shows the sidebar next to the content. On small screens it slides in over the
 * content instead, and closes when the user goes somewhere.
 */
export function AppShell({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const openSearch = useOpenOnClick();

  useEffect(() => {
    if (open) {
      closeButton.current?.focus();
    } else if (wasOpen.current) {
      menuButton.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <div className="flex min-h-dvh md:bg-sidebar">
      <a
        href="#content"
        className="fixed top-2 left-2 z-50 rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground not-focus:sr-only"
      >
        Skip to content
      </a>
      <Suspense>
        <NavigationListener onNavigate={() => setOpen(false)} />
        <ViewChange />
      </Suspense>
      <div
        aria-hidden="true"
        data-open={open}
        className="fixed inset-0 z-30 bg-[#0d141b]/45 opacity-0 transition-opacity duration-calm data-[open=false]:pointer-events-none data-[open=true]:opacity-100 md:hidden"
        onClick={() => setOpen(false)}
      />
      <aside
        aria-label="Sidebar"
        data-open={open}
        // Hidden also from the keyboard and screen readers while closed.
        className="fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-[translate,visibility] duration-calm ease-settle data-[open=true]:transition-[translate] max-md:[view-transition-name:sidebar] max-md:data-[open=false]:invisible max-md:data-[open=false]:-translate-x-full md:sticky md:top-0 md:z-auto md:h-dvh md:w-64"
        onClick={(event) => {
          // Also covers links to the page that is already open.
          if ((event.target as Element).closest("a")) {
            setOpen(false);
          }
        }}
      >
        <Button
          ref={closeButton}
          variant="ghost"
          size="icon"
          aria-label="Close sidebar"
          className="absolute top-2 right-2 z-10 md:hidden"
          onClick={() => setOpen(false)}
        >
          <XIcon />
        </Button>
        {sidebar}
      </aside>
      <div
        className="relative isolate flex min-w-0 flex-1 flex-col bg-background md:my-2 md:mr-2 md:rounded-sheet md:shadow-sheet md:transition-[background-color,box-shadow] md:duration-calm md:wide:bg-transparent md:wide:shadow-none"
        inert={open}
      >
        <header className="sticky top-0 z-20 flex h-13 items-center gap-1 border-b bg-background px-2 [view-transition-name:header] md:hidden">
          <Button
            ref={menuButton}
            variant="ghost"
            size="icon"
            aria-label="Open sidebar"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <MenuIcon />
          </Button>
          <ViewLink
            href="/"
            className="mr-auto flex items-center gap-2 rounded-sm font-semibold tracking-tight"
          >
            <Logo className="size-5" />
            Stratum
          </ViewLink>
          <ViewLink
            href="/search"
            aria-label="Search"
            {...openSearch}
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
          >
            <SearchIcon />
          </ViewLink>
        </header>
        {/* The sidebar and the sheet stay, and only what lies on it changes. */}
        <ViewTransition
          default="none"
          update={{ [VIEW_CHANGE]: "view", default: "none" }}
        >
          <div className="flex-1">{children}</div>
        </ViewTransition>
      </div>
    </div>
  );
}

/** Reads the path apart from the shell, which is prerendered without one. */
function NavigationListener({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const handleNavigate = useEffectEvent(onNavigate);
  useEffect(() => handleNavigate(), [pathname]);
  return null;
}
