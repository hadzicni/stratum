import { Suspense } from "react";

import { AppVersion } from "@/components/app-version";
import { TaskForm } from "@/components/task-form";
import { TodayList } from "@/components/today-list";
import { UserMenu } from "@/components/user-menu";

export default function Home() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-12 px-6 py-12">
      <header className="flex min-h-7 items-center justify-between gap-4">
        <div className="flex shrink-0 items-baseline gap-2">
          <h1 className="text-sm font-medium text-muted-foreground">Stratum</h1>
          <AppVersion />
        </div>
        <Suspense>
          <UserMenu />
        </Suspense>
      </header>
      <main>
        <section aria-labelledby="today-heading" className="space-y-6">
          <h2
            id="today-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            Today
          </h2>
          <TaskForm />
          <Suspense
            fallback={
              <p className="text-sm text-muted-foreground">Loading tasks…</p>
            }
          >
            <TodayList />
          </Suspense>
        </section>
      </main>
    </div>
  );
}
