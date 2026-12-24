import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/loading-tasks";
import { CompletedView } from "@/components/completed-view";
import { ViewTitle } from "@/components/view-title";

export const metadata: Metadata = { title: "Completed · Stratum" };

export default function CompletedPage() {
  return (
    <>
      <ViewTitle>Completed</ViewTitle>
      <Suspense fallback={<LoadingTasks />}>
        <CompletedView />
      </Suspense>
    </>
  );
}
