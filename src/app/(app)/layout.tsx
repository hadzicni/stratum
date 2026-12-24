import { Suspense } from "react";

import { AppVersion } from "@/components/app-version";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { UndoDelete } from "@/components/undo-delete";
import { UserLists } from "@/components/user-lists";
import { ViewLinks, ViewNav } from "@/components/view-nav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-12 px-6 py-12">
      <header className="flex min-h-7 items-center justify-between gap-4">
        <div className="flex shrink-0 items-baseline gap-2">
          <span className="text-sm font-medium text-muted-foreground">
            Stratum
          </span>
          <AppVersion />
        </div>
        <div className="flex min-w-0 items-center gap-1 text-muted-foreground">
          <Suspense>
            <UserMenu />
          </Suspense>
          <ThemeToggle />
        </div>
      </header>
      <div className="space-y-6">
        <div className="space-y-3">
          <Suspense fallback={<ViewLinks />}>
            <ViewNav />
          </Suspense>
          <Suspense fallback={<div className="h-7" />}>
            <UserLists />
          </Suspense>
        </div>
        <UndoDelete>
          <main>{children}</main>
        </UndoDelete>
      </div>
    </div>
  );
}
