import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/loading-tasks";
import { UpcomingView } from "@/components/upcoming-view";

export const metadata: Metadata = { title: "Upcoming · Stratum" };

export default function UpcomingPage() {
  return (
    <>
      <h1 className="sr-only">Upcoming</h1>
      <Suspense fallback={<LoadingTasks />}>
        <UpcomingView />
      </Suspense>
    </>
  );
}
