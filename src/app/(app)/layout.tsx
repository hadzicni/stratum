import { AppShell } from "@/components/app-shell";
import { AppSidebar } from "@/components/app-sidebar";
import { UndoDelete } from "@/components/undo-delete";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell sidebar={<AppSidebar />}>
      <UndoDelete>
        <main className="w-full max-w-3xl px-4 pt-7 pb-28 sm:px-8 md:pt-14 lg:ml-[clamp(0rem,5vw,6rem)]">
          {children}
        </main>
      </UndoDelete>
    </AppShell>
  );
}
