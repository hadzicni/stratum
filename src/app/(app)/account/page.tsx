import { Suspense } from "react";
import type { Metadata } from "next";

import { AccountView } from "@/components/account-view";

export const metadata: Metadata = { title: "Account · Stratum" };

export default function AccountPage() {
  return (
    <div className="space-y-1">
      <h1 className="text-lg font-semibold tracking-tight">Account</h1>
      <Suspense>
        <AccountView />
      </Suspense>
    </div>
  );
}
