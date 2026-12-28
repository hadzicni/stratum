import { Suspense } from "react";

import { CommandMenuProvider } from "@/components/commands/command-menu";
import { ShortcutsProvider } from "@/components/commands/shortcuts";
import { AppShell } from "@/components/layout/app-shell";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppSidebarProvider } from "@/components/layout/app-sidebar-provider";
import { UserDialogs } from "@/components/layout/user-dialogs";
import { ImportReportProvider } from "@/components/layout/import-report";
import { WhatsNewProvider } from "@/components/layout/whats-new";
import { NewFolderProvider } from "@/components/pages/new-folder";
import { NewProjectProvider } from "@/components/projects/new-project";
import { DatePreferencesProvider } from "@/components/shared/date-preferences";
import { UndoProvider } from "@/components/shared/undo";
import { NewTaskProvider } from "@/components/tasks/new-task";
import { getDatePreferences } from "@/lib/request-settings";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    // Not awaited, so that this layout stays the same for everyone.
    <DatePreferencesProvider preferences={getDatePreferences()}>
      <UndoProvider>
        <CommandMenuProvider>
          <NewTaskProvider>
            <NewProjectProvider>
              <NewFolderProvider>
                <ShortcutsProvider>
                  <ImportReportProvider>
                    <WhatsNewProvider>
                      <AppSidebarProvider>
                        <AppShell sidebar={<AppSidebar />}>
                          <main
                            id="content"
                            tabIndex={-1}
                            className="mx-auto w-full max-w-3xl px-4 pt-[max(1.75rem,env(safe-area-inset-top))] pb-32 outline-none sm:px-8 md:pt-18 wide:max-w-none wide:px-3 wide:pt-[max(1rem,env(safe-area-inset-top))] md:wide:px-5 md:wide:pt-5 lg:wide:h-[calc(100dvh-1rem)] lg:wide:min-h-120 lg:wide:px-7 lg:wide:pb-5 xl:with-info:max-w-[61rem] 2xl:with-info:max-w-[65rem] md:wide-text:max-w-none md:wide-text:px-14 xl:wide-text:max-w-none 2xl:wide-text:max-w-none"
                          >
                            {children}
                          </main>
                        </AppShell>
                        <Suspense>
                          <UserDialogs />
                        </Suspense>
                      </AppSidebarProvider>
                    </WhatsNewProvider>
                  </ImportReportProvider>
                </ShortcutsProvider>
              </NewFolderProvider>
            </NewProjectProvider>
          </NewTaskProvider>
        </CommandMenuProvider>
      </UndoProvider>
    </DatePreferencesProvider>
  );
}
