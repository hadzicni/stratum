import { Suspense } from "react";

import { AppShell } from "@/components/app-shell";
import { AppSidebar } from "@/components/app-sidebar";
import { AppSidebarProvider } from "@/components/app-sidebar-provider";
import { CommandMenuProvider } from "@/components/command-menu";
import { NewFolderProvider } from "@/components/new-folder";
import { NewProjectProvider } from "@/components/new-project";
import { NewTaskProvider } from "@/components/new-task";
import { ShortcutsProvider } from "@/components/shortcuts";
import { UndoProvider } from "@/components/undo";
import { UserDialogs } from "@/components/user-dialogs";
import { WhatsNewProvider } from "@/components/whats-new";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <UndoProvider>
      <CommandMenuProvider>
        <NewTaskProvider>
          <NewProjectProvider>
            <NewFolderProvider>
              <ShortcutsProvider>
                <WhatsNewProvider>
                  <AppSidebarProvider>
                    <AppShell sidebar={<AppSidebar />}>
                      <main
                        id="content"
                        tabIndex={-1}
                        className="mx-auto w-full max-w-3xl px-4 pt-[max(1.75rem,env(safe-area-inset-top))] pb-32 outline-none sm:px-8 md:pt-18 wide:max-w-none wide:px-3 wide:pt-[max(1rem,env(safe-area-inset-top))] md:wide:px-5 md:wide:pt-5 lg:wide:h-[calc(100dvh-1rem)] lg:wide:min-h-120 lg:wide:px-7 lg:wide:pb-5 xl:with-info:max-w-[61rem] 2xl:with-info:max-w-[65rem]"
                      >
                        {children}
                      </main>
                    </AppShell>
                    <Suspense>
                      <UserDialogs />
                    </Suspense>
                  </AppSidebarProvider>
                </WhatsNewProvider>
              </ShortcutsProvider>
            </NewFolderProvider>
          </NewProjectProvider>
        </NewTaskProvider>
      </CommandMenuProvider>
    </UndoProvider>
  );
}
