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
              className="mx-auto w-full max-w-3xl px-4 pt-7 pb-28 outline-none has-data-wide:max-w-none has-data-wide:px-3 has-data-wide:pt-3 sm:px-8 md:pt-18 md:has-data-wide:px-1 md:has-data-wide:pt-2 lg:has-data-wide:h-[calc(100dvh-1rem)] lg:has-data-wide:min-h-120 lg:has-data-wide:pb-1"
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
