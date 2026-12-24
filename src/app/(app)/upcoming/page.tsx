import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/loading";
import { NewTaskButton } from "@/components/new-task";
import { UpcomingView } from "@/components/upcoming-view";
import { ViewTitle } from "@/components/view-title";

export const metadata: Metadata = { title: "Upcoming · Stratum" };

export default function UpcomingPage() {
  return (
    <>
      <ViewTitle action={<NewTaskButton />}>Upcoming</ViewTitle>
      <Suspense fallback={<LoadingTasks />}>
        <UpcomingView />
      </Suspense>
    </>
  );
}
