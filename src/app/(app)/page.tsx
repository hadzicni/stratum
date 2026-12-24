import { Suspense } from "react";

import { LoadingTasks } from "@/components/loading-tasks";
import { TodayDate } from "@/components/today-date";
import { TodayView } from "@/components/today-view";
import { ViewTitle } from "@/components/view-title";

export default function TodayPage() {
  return (
    <>
      <ViewTitle
        detail={
          <p className="mt-1 min-h-[1.5em] text-muted-foreground">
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
