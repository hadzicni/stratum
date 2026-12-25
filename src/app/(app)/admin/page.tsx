import { Suspense } from "react";
import type { Metadata } from "next";

import { AdminView } from "@/components/admin/admin-view";
import { LoadingAdmin } from "@/components/shared/loading";

export const metadata: Metadata = { title: "Admin · Stratum" };

export default function AdminPage() {
  return (
    <Suspense fallback={<LoadingAdmin />}>
      <AdminView />
    </Suspense>
  );
}
