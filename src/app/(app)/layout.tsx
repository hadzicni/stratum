import { Suspense } from "react";

import { AppShell } from "@/components/app-shell";
import { AppSidebar } from "@/components/app-sidebar";
import { CommandMenuProvider } from "@/components/command-menu";
import { NewTaskProvider } from "@/components/new-task";
import { UndoProvider } from "@/components/undo";
import { UserDialogs } from "@/components/user-dialogs";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <UndoProvider>
      <CommandMenuProvider>
        <NewTaskProvider>
          <AppShell sidebar={<AppSidebar />}>
            <main
              id="content"
              tabIndex={-1}
              className="mx-auto w-full max-w-3xl px-4 pt-7 pb-28 outline-none has-data-week:max-w-none has-data-week:px-3 has-data-week:pt-3 sm:px-8 md:pt-18 md:has-data-week:px-1 md:has-data-week:pt-2 lg:has-data-week:h-[calc(100dvh-1rem)] lg:has-data-week:min-h-120 lg:has-data-week:pb-1"
            >
              {children}
            </main>
          </AppShell>
          <Suspense>
            <UserDialogs />
          </Suspense>
        </NewTaskProvider>
      </CommandMenuProvider>
    </UndoProvider>
  );
}
