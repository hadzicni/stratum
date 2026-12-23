import { Suspense } from "react";

import { LoadingTasks } from "@/components/loading-tasks";
import { TodayView } from "@/components/today-view";

export default function TodayPage() {
  return (
    <>
      <h1 className="sr-only">Today</h1>
      <Suspense fallback={<LoadingTasks />}>
        <TodayView />
      </Suspense>
    </>
  );
}
