"use client";

import {
  Suspense,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  ViewTransition,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

import { PhoneBar, PhoneBarLinks } from "@/components/layout/phone-bar";
import { ViewChange } from "@/components/layout/view-change";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import { SidebarInset, useSidebar } from "@/components/ui/sidebar";
import { getFrame } from "@/lib/view-frame";

/** Shows the sidebar next to the sheet with the content. */
export function AppShell({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh md:bg-sidebar">
      <a
        href="#content"
        className="fixed top-2 left-2 z-50 rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground not-focus:sr-only"
      >
        Skip to content
      </a>
      <Suspense>
        <NavigationListener />
        <ViewChange />
      </Suspense>
      {sidebar}
      <SidebarInset>
        {/* The sidebar and the sheet stay, and only what lies on it changes. */}
        <ViewTransition
          default="none"
          update={{ [VIEW_CHANGE]: "view", default: "none" }}
        >
          <div className="flex-1">{children}</div>
        </ViewTransition>
        <Suspense fallback={<PhoneBarLinks />}>
          <PhoneBar />
        </Suspense>
      </SidebarInset>
    </div>
  );
}

/**
 * Closes the sidebar of a phone when the user goes somewhere, and gives the view its
 * frame. It reads the path apart
 * from the shell, which is prerendered without one.
 */
function NavigationListener() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const handleNavigate = useEffectEvent(() => setOpenMobile(false));
  useEffect(() => handleNavigate(), [pathname]);
  // The first one is there before the first paint, see `SETTINGS_SCRIPT`.
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    const frame = getFrame(pathname);
    if (frame) {
      dataset.frame = frame;
    }
    return () => void delete dataset.frame;
  }, [pathname]);
  return null;
}
