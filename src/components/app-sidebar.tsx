import { Suspense } from "react";

import { AppVersion } from "@/components/app-version";
import { LoadingNav } from "@/components/loading";
import { Logo } from "@/components/logo";
import { SidebarContent } from "@/components/sidebar-content";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserLists } from "@/components/user-lists";
import { UserMenu } from "@/components/user-menu";
import { UserLinks } from "@/components/user-nav";
import { UserPages } from "@/components/user-pages";
import { ViewLink } from "@/components/view-link";
import { ViewLinks, ViewNav } from "@/components/view-nav";

export function AppSidebar() {
  return (
    <>
      <div className="flex h-13 shrink-0 items-center px-4 md:h-16">
        <ViewLink
          href="/board"
          className="flex items-center gap-2.5 rounded-sm text-lg font-bold tracking-tight text-foreground"
        >
          <Logo className="size-5.5" />
          Stratum
        </ViewLink>
      </div>
      <SidebarContent>
        <Suspense fallback={<ViewLinks />}>
          <ViewNav />
        </Suspense>
        <Suspense fallback={<LoadingNav title="Pages" />}>
          <UserPages />
        </Suspense>
        <Suspense fallback={<LoadingNav title="Lists" />}>
          <UserLists />
        </Suspense>
      </SidebarContent>
      <footer className="flex shrink-0 items-center gap-1 px-2 pt-2 pb-1">
        <Suspense fallback={<UserLinks />}>
          <UserMenu />
        </Suspense>
        <ThemeToggle />
      </footer>
      <div className="px-4 pb-2.5 max-md:pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        <AppVersion />
      </div>
    </>
  );
}
