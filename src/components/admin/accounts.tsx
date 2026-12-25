"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownUpIcon, ListFilterIcon } from "lucide-react";

import {
  AccountDialog,
  type AccountDialogKind,
} from "@/components/admin/account-dialog";
import {
  type ListedAccount,
  columnsClass,
  AccountRow,
} from "@/components/admin/account-row";
import { SearchField } from "@/components/search/search-field";
import { EmptyState } from "@/components/shared/empty-state";
import { Pager } from "@/components/shared/pager";
import { useOfferUndo } from "@/components/shared/undo";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  ACCOUNT_FILTERS,
  ACCOUNT_ORDERS,
  ACCOUNTS_PER_PAGE,
  getAccountsHref,
  type AccountQuery,
} from "@/lib/admin/account-query";
import { formatCount } from "@/lib/format-count";
import { cn } from "@/lib/utils";

const toItems = <T extends string>(labels: Record<T, string>) =>
  Object.entries(labels).map(([value, label]) => ({
    value: value as T,
    label: label as string,
  }));
const filterItems = toItems(ACCOUNT_FILTERS);
const orderItems = toItems(ACCOUNT_ORDERS);

/** One page of the accounts, and what an admin can do with them. */
export function Accounts({
  accounts,
  query,
  total,
}: {
  accounts: ListedAccount[];
  query: AccountQuery;
  /** How many there are on all pages. */
  total: number;
}) {
  const router = useRouter();
  const newButton = useRef<HTMLButtonElement>(null);
  const offerUndo = useOfferUndo();
  const [, startChange] = useTransition();
  const [{ show, order }, setShown] = useOptimistic(query);
  const [open, setOpen] = useState(false);
  // It stays while the dialog closes.
  const [dialog, setDialog] = useState<AccountDialogKind>({ kind: "new" });

  function openDialog(next: AccountDialogKind) {
    // On a phone, the last message would lie on the dialog.
    offerUndo(null);
    setDialog(next);
    setOpen(true);
  }

  const change = (part: Partial<AccountQuery>) =>
    startChange(() => {
      const next = { ...query, ...part, page: 1 };
      setShown(next);
      router.replace(getAccountsHref(next), { scroll: false });
    });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          label="Search names and emails"
          getHref={(text) => getAccountsHref({ ...query, text, page: 1 })}
          takesFocus={false}
          className="mb-1 w-full"
        />
        <Select
          items={filterItems}
          value={show}
          onValueChange={(show) => show && change({ show })}
        >
          <SelectTrigger icon={<ListFilterIcon />} aria-label="Show" />
          <SelectContent>
            {filterItems.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={orderItems}
          value={order}
          onValueChange={(order) => order && change({ order })}
        >
          <SelectTrigger icon={<ArrowDownUpIcon />} aria-label="Order" />
          <SelectContent>
            {orderItems.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          ref={newButton}
          size="sm"
          className="sm:ml-auto"
          onClick={() => openDialog({ kind: "new" })}
        >
          New account
        </Button>
      </div>

      <p role="status" className="mt-6 mb-2 text-sm text-muted-foreground">
        {total > 0 && formatCount(total, "account")}
        <span className="sr-only">{total === 0 && "Nothing found"}</span>
      </p>
      {total === 0 ? (
        <EmptyState drawing="nothing" title="Nobody found">
          Try fewer or shorter words, or show all accounts.
        </EmptyState>
      ) : (
        <>
          <div
            aria-hidden="true"
            className="flex gap-3.5 border-b pb-2 text-sm text-muted-foreground max-lg:hidden"
          >
            <div className={cn("ml-11.5 flex-1", columnsClass)}>
              <span>Name</span>
              <span>Registered</span>
              <span>Last used</span>
              <span>Contents</span>
            </div>
            <span className="w-8" />
          </div>
          <ul aria-label="Accounts" className="divide-y">
            {accounts.map((account) => (
              <AccountRow
                key={account.id}
                account={account}
                onOpen={openDialog}
                fallbackFocus={newButton}
              />
            ))}
          </ul>
        </>
      )}
      <Pager
        label="More accounts"
        page={query.page}
        perPage={ACCOUNTS_PER_PAGE}
        total={total}
        getHref={(page) => getAccountsHref({ ...query, page })}
      />
      <AccountDialog
        dialog={dialog}
        open={open}
        onOpenChange={setOpen}
        fallbackFocus={newButton}
      />
    </div>
  );
}
