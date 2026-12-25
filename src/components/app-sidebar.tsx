import { Suspense } from "react";

import { LoadingNav } from "@/components/loading";
import { Wordmark } from "@/components/logo";
import { SidebarContent } from "@/components/sidebar-content";
import { UserLists } from "@/components/user-lists";
import { UserMenu } from "@/components/user-menu";
import { UserLinks } from "@/components/user-nav";
import { UserProjects } from "@/components/user-projects";
import { UserPages } from "@/components/user-pages";
import { ViewLink } from "@/components/view-link";
import { ViewLinks, ViewNav } from "@/components/view-nav";

export function AppSidebar() {
  return (
    <>
      <div className="flex h-13 shrink-0 items-center px-4 md:h-16">
        <ViewLink href="/board" className="rounded-sm text-foreground">
          <Wordmark />
        </ViewLink>
      </div>
      <SidebarContent>
        <Suspense fallback={<ViewLinks />}>
          <ViewNav>
            <Suspense>
              <UserProjects />
            </Suspense>
          </ViewNav>
        </Suspense>
        <Suspense fallback={<LoadingNav title="Pages" />}>
          <UserPages />
        </Suspense>
        <Suspense fallback={<LoadingNav title="Lists" />}>
          <UserLists />
        </Suspense>
      </SidebarContent>
      <footer className="isolate mx-2 shrink-0 space-y-px border-t border-sidebar-border pt-2 pb-2.5 max-md:pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        <Suspense fallback={<UserLinks />}>
          <UserMenu />
        </Suspense>
      </footer>
    </>
  );
}
