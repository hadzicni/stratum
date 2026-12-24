import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/loading-tasks";
import { UpcomingView } from "@/components/upcoming-view";
import { ViewTitle } from "@/components/view-title";

export const metadata: Metadata = { title: "Upcoming · Stratum" };

export default function UpcomingPage() {
  return (
    <>
      <ViewTitle>Upcoming</ViewTitle>
      <Suspense fallback={<LoadingTasks />}>
        <UpcomingView />
      </Suspense>
    </>
  );
}
