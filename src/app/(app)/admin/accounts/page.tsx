import { Suspense } from "react";
import type { Metadata } from "next";

import { AccountsView } from "@/components/accounts-view";
import { LoadingAccounts } from "@/components/loading";
import { parseAccountQuery } from "@/lib/account-query";

export const metadata: Metadata = { title: "Accounts · Stratum" };

export default function AccountsPage({
  searchParams,
}: PageProps<"/admin/accounts">) {
  return (
    <Suspense fallback={<LoadingAccounts />}>
      {searchParams.then((params) => (
        <AccountsView query={parseAccountQuery(params)} />
      ))}
    </Suspense>
  );
}
