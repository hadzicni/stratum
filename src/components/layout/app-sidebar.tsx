import { Suspense } from "react";

import { UserMenu } from "@/components/layout/user-menu";
import { UserLinks } from "@/components/layout/user-nav";
import { ViewLinks, ViewNav } from "@/components/layout/view-nav";
import { UserLists } from "@/components/lists/user-lists";
import { UserPages } from "@/components/pages/user-pages";
import { UserProjects } from "@/components/projects/user-projects";
import { LoadingNav } from "@/components/shared/loading";
import { Wordmark } from "@/components/shared/logo";
import { ViewLink } from "@/components/shared/view-link";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarTrigger,
} from "@/components/ui/sidebar";

export function AppSidebar() {
  return (
    <Sidebar>
      <SidebarHeader>
        <div className="min-w-0 flex-1 transition-[opacity,visibility] duration-calm md:overflow-hidden collapsed:invisible collapsed:opacity-0">
          <ViewLink
            href="/board"
            className="block w-fit rounded-sm text-foreground focus-visible:-outline-offset-2"
          >
            <Wordmark />
          </ViewLink>
        </div>
        <SidebarTrigger />
      </SidebarHeader>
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
      <SidebarFooter>
        <Suspense fallback={<UserLinks />}>
          <UserMenu />
        </Suspense>
      </SidebarFooter>
    </Sidebar>
  );
}
