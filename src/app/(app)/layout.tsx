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
              className="mx-auto w-full max-w-3xl px-4 pt-7 pb-28 outline-none sm:px-8 md:pt-18"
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
