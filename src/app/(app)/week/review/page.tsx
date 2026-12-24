import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/loading";
import { ReviewView } from "@/components/review-view";

export const metadata: Metadata = { title: "Review · Stratum" };

export default function ReviewPage({
  searchParams,
}: PageProps<"/week/review">) {
  return (
    <Suspense fallback={<LoadingTasks />}>
      {searchParams.then(({ day }) => (
        <ReviewView day={day} />
      ))}
    </Suspense>
  );
}
