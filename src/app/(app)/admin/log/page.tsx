import { Suspense } from "react";
import type { Metadata } from "next";

import { AdminLogView } from "@/components/admin/admin-log-view";
import { LoadingAdmin } from "@/components/shared/loading";
import { parsePageNumber } from "@/lib/page-number";

export const metadata: Metadata = { title: "Admin log · Stratum" };

export default function AdminLogPage({
  searchParams,
}: PageProps<"/admin/log">) {
  return (
    <Suspense fallback={<LoadingAdmin />}>
      {searchParams.then(({ page }) => (
        <AdminLogView page={parsePageNumber(page)} />
      ))}
    </Suspense>
  );
}
