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
import { XIcon } from "lucide-react";

import { PhoneBar, PhoneBarLinks } from "@/components/phone-bar";
import { Button } from "@/components/ui/button";
import { ViewChange } from "@/components/view-change";
import { VIEW_CHANGE } from "@/components/view-link";
import { endNavigation } from "@/lib/current-path";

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
  const bar = {
    menuOpen: open,
    onMenu: () => setOpen(true),
    menuRef: menuButton,
  };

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

  useEffect(() => {
    // The sidebar is next to the content then, for example on a turned tablet.
    const wide = window.matchMedia("(width >= 48rem)");
    const close = () => setOpen(false);
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <div data-shell="" className="flex min-h-dvh md:bg-sidebar">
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
        className="fixed inset-0 z-30 bg-shade opacity-0 transition-opacity duration-calm data-[open=false]:pointer-events-none data-[open=true]:opacity-100 md:hidden"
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
        className="relative isolate flex min-w-0 flex-1 flex-col bg-background md:my-2 md:mr-2 md:rounded-sheet"
        inert={open}
      >
        {/* The sidebar and the sheet stay, and only what lies on it changes. */}
        <ViewTransition
          default="none"
          update={{ [VIEW_CHANGE]: "view", default: "none" }}
        >
          <div className="flex-1">{children}</div>
        </ViewTransition>
        <Suspense fallback={<PhoneBarLinks {...bar} />}>
          <PhoneBar {...bar} />
        </Suspense>
      </div>
    </div>
  );
}

/** Reads the path apart from the shell, which is prerendered without one. */
function NavigationListener({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const handleNavigate = useEffectEvent(onNavigate);
  useEffect(() => {
    endNavigation(pathname);
    handleNavigate();
  }, [pathname]);
  useEffect(() => {
    const handleBack = () => endNavigation();
    window.addEventListener("popstate", handleBack);
    return () => window.removeEventListener("popstate", handleBack);
  }, []);
  return null;
}
