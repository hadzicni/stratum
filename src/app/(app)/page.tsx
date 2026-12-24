import { Suspense } from "react";

import { LoadingTasks } from "@/components/loading";
import { NewTaskButton } from "@/components/new-task";
import { TodayDate } from "@/components/today-date";
import { TodayView } from "@/components/today-view";
import { ViewTitle } from "@/components/view-title";

export default function TodayPage() {
  return (
    <>
      <ViewTitle
        action={<NewTaskButton />}
        detail={
          <p className="min-h-[1.35em] text-lg font-bold text-muted-foreground/80 sm:min-h-[1.1em] sm:text-title">
            <Suspense>
              <TodayDate />
            </Suspense>
          </p>
        }
      >
        Today
      </ViewTitle>
      <Suspense fallback={<LoadingTasks />}>
        <TodayView />
      </Suspense>
    </>
  );
}
