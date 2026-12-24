import { Suspense } from "react";

import { AppShell } from "@/components/app-shell";
import { AppSidebar } from "@/components/app-sidebar";
import { CommandMenuProvider } from "@/components/command-menu";
import { NewTaskProvider } from "@/components/new-task";
import { ShortcutsProvider } from "@/components/shortcuts";
import { UndoProvider } from "@/components/undo";
import { UserDialogs } from "@/components/user-dialogs";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <UndoProvider>
      <CommandMenuProvider>
        <NewTaskProvider>
          <ShortcutsProvider>
            <AppShell sidebar={<AppSidebar />}>
              <main
                id="content"
                tabIndex={-1}
                className="mx-auto w-full max-w-3xl px-4 pt-[max(1.75rem,env(safe-area-inset-top))] pb-32 outline-none sm:px-8 md:pt-18 wide:max-w-none wide:px-3 wide:pt-[max(1rem,env(safe-area-inset-top))] md:wide:px-1 md:wide:pt-2 lg:wide:h-[calc(100dvh-1rem)] lg:wide:min-h-120 lg:wide:pb-1"
              >
                {children}
              </main>
            </AppShell>
            <Suspense>
              <UserDialogs />
            </Suspense>
          </ShortcutsProvider>
        </NewTaskProvider>
      </CommandMenuProvider>
    </UndoProvider>
  );
}
