import { Suspense } from "react";

import { AppShell } from "@/components/app-shell";
import { AppSidebar } from "@/components/app-sidebar";
import { CommandMenuProvider } from "@/components/command-menu";
import { UndoProvider } from "@/components/undo";
import { UserCommandMenu } from "@/components/user-command-menu";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <UndoProvider>
      <CommandMenuProvider>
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
          <UserCommandMenu />
        </Suspense>
      </CommandMenuProvider>
    </UndoProvider>
  );
}
