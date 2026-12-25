import { Suspense } from "react";

import { LoadingNav } from "@/components/loading";
import { Wordmark } from "@/components/logo";
import { SidebarBody } from "@/components/sidebar-body";
import {
  Sidebar,
  SidebarFooter,
  SidebarHeader,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { UserLists } from "@/components/user-lists";
import { UserMenu } from "@/components/user-menu";
import { UserLinks } from "@/components/user-nav";
import { UserProjects } from "@/components/user-projects";
import { UserPages } from "@/components/user-pages";
import { ViewLink } from "@/components/view-link";
import { ViewLinks, ViewNav } from "@/components/view-nav";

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
      <SidebarBody>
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
      </SidebarBody>
      <SidebarFooter>
        <Suspense fallback={<UserLinks />}>
          <UserMenu />
        </Suspense>
      </SidebarFooter>
    </Sidebar>
  );
}
