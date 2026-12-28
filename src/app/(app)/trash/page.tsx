import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/shared/loading";
import { ViewTitle } from "@/components/shared/view-title";
import { TrashView } from "@/components/trash/trash-view";

export const metadata: Metadata = { title: "Trash · Stratum" };

export default function TrashPage() {
  return (
    <>
      <ViewTitle>Trash</ViewTitle>
      <Suspense fallback={<LoadingTasks />}>
        <TrashView />
      </Suspense>
    </>
  );
}
