import { Suspense } from "react";
import type { Metadata } from "next";

import { AccountsView } from "@/components/admin/accounts-view";
import { LoadingAccounts } from "@/components/shared/loading";
import { parseAccountQuery } from "@/lib/admin/account-query";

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
