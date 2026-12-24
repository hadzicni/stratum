import { Suspense } from "react";
import type { Metadata } from "next";

import { AccountView } from "@/components/account-view";
import { LoadingAccount } from "@/components/loading";
import { ViewTitle } from "@/components/view-title";

export const metadata: Metadata = { title: "Account · Stratum" };

export default function AccountPage() {
  return (
    <>
      <ViewTitle>Account</ViewTitle>
      <Suspense fallback={<LoadingAccount />}>
        <AccountView />
      </Suspense>
    </>
  );
}
