"use client";

import {
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type RefObject,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownUpIcon,
  BanIcon,
  CircleCheckIcon,
  EllipsisIcon,
  KeyRoundIcon,
  ListFilterIcon,
  LogOutIcon,
  ShieldIcon,
  ShieldOffIcon,
  Trash2Icon,
} from "lucide-react";

import {
  removeAdminAction,
  setBlockedAction,
  signOutAccountAction,
} from "@/app/admin-actions";
import {
  AccountDialog,
  type AccountDialogKind,
} from "@/components/account-dialog";
import { Avatar } from "@/components/avatar";
import { DayTag } from "@/components/day-tag";
import { EmptyState } from "@/components/empty-state";
import { SearchField } from "@/components/search-field";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { useOfferUndo } from "@/components/undo";
import {
  ACCOUNT_FILTERS,
  ACCOUNT_ORDERS,
  ACCOUNTS_PER_PAGE,
  getAccountsHref,
  type AccountQuery,
} from "@/lib/account-query";
import { formatCount } from "@/lib/format-count";
import { useServerChange } from "@/lib/use-server-change";
import { getInitial } from "@/lib/user-name";
import { cn } from "@/lib/utils";

type Day = { date: string; name: string };

export type ListedAccount = {
  id: string;
  name: string;
  email: string;
  /** Whether it is the one of the admin who looks at it. */
  current: boolean;
  admin: boolean;
  blocked: boolean;
  registered: Day;
  /** Null if it is not signed in anywhere. */
  used: Day | null;
  /** How much is in it, such as "3 pages, 12 tasks". */
  contents: string;
};

const toItems = <T extends string>(labels: Record<T, string>) =>
  Object.entries(labels).map(([value, label]) => ({
    value: value as T,
    label: label as string,
  }));
const filterItems = toItems(ACCOUNT_FILTERS);
const orderItems = toItems(ACCOUNT_ORDERS);

/** From `lg` on, the parts of a row are below each other as in a table. */
const columnsClass =
  "lg:grid lg:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_8.5rem] lg:gap-x-4";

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
      {total > ACCOUNTS_PER_PAGE && <Pager query={query} total={total} />}
      <AccountDialog
        dialog={dialog}
        open={open}
        onOpenChange={setOpen}
        fallbackFocus={newButton}
      />
    </div>
  );
}

/** Leads to the accounts before and after those that are shown. */
function Pager({ query, total }: { query: AccountQuery; total: number }) {
  const { page } = query;
  const first = (page - 1) * ACCOUNTS_PER_PAGE + 1;
  const last = Math.min(page * ACCOUNTS_PER_PAGE, total);
  const link = (label: string, to: number, possible: boolean) =>
    possible ? (
      <Button
        variant="outline"
        size="sm"
        nativeButton={false}
        render={<Link href={getAccountsHref({ ...query, page: to })} />}
      >
        {label}
      </Button>
    ) : (
      <Button variant="outline" size="sm" disabled>
        {label}
      </Button>
    );
  return (
    <nav
      aria-label="More accounts"
      className="flex flex-wrap items-center gap-2 border-t pt-5"
    >
      <p className="mr-auto text-sm text-muted-foreground">
        {first.toLocaleString("en-US")}–{last.toLocaleString("en-US")} of{" "}
        {total.toLocaleString("en-US")}
      </p>
      {link("Previous", page - 1, page > 1)}
      {link("Next", page + 1, last < total)}
    </nav>
  );
}

function AccountRow({
  account,
  onOpen,
  fallbackFocus,
}: {
  account: ListedAccount;
  onOpen: (dialog: AccountDialogKind) => void;
  /** Gets the focus when the row has it and leaves, such as after a change. */
  fallbackFocus: RefObject<HTMLElement | null>;
}) {
  const { name, email, current, admin, blocked, registered, used } = account;
  const [pending, startChange] = useServerChange();
  const offerUndo = useOfferUndo();
  const row = useRef<HTMLLIElement>(null);
  /** Whether the menu is about to give the focus back, which it cannot if the row leaves. */
  const changing = useRef(false);
  const states = [current && "You", admin && "Admin", blocked && "Blocked"];

  const change = (action: () => Promise<void>, message: string) =>
    startChange(async () => {
      changing.current = true;
      await action();
      offerUndo({ message });
    });

  useLayoutEffect(() => {
    const element = row.current!;
    const fallback = fallbackFocus.current;
    const handleFocus = () => {
      changing.current = false;
    };
    element.addEventListener("focusin", handleFocus);
    return () => {
      element.removeEventListener("focusin", handleFocus);
      if (changing.current || element.contains(document.activeElement)) {
        fallback?.focus();
      }
    };
  }, [fallbackFocus]);

  return (
    <li ref={row} className="flex items-start gap-3.5 py-3">
      <Avatar pictureId={null} className="mt-0.5 size-8 text-sm">
        {getInitial(name)}
      </Avatar>
      <div className={cn("min-w-0 flex-1", columnsClass)}>
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="font-medium wrap-anywhere">{name}</span>
            <span className="text-sm text-muted-foreground">
              {states.filter(Boolean).join(", ")}
            </span>
          </p>
          <p className="text-sm wrap-anywhere text-muted-foreground">{email}</p>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground max-lg:mt-1 lg:contents lg:*:pt-0.5">
          <span>
            <span className="lg:sr-only">Registered </span>
            <DayTag date={registered.date}>{registered.name}</DayTag>
          </span>
          <span>
            {used ? (
              <>
                <span className="lg:sr-only">Last used </span>
                <DayTag date={used.date}>{used.name}</DayTag>
              </>
            ) : (
              "Not signed in"
            )}
          </span>
          <span>{account.contents}</span>
        </div>
      </div>
      {current ? (
        <span className="w-8 max-lg:hidden" />
      ) : (
        <Menu>
          <MenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="shrink-0"
                aria-label={`Actions for ${name}`}
              >
                <EllipsisIcon />
              </Button>
            }
          />
          <MenuContent align="end">
            <AccountActions
              account={account}
              disabled={pending}
              onOpen={onOpen}
              onChange={change}
            />
          </MenuContent>
        </Menu>
      )}
    </li>
  );
}

function AccountActions({
  account,
  disabled,
  onOpen,
  onChange,
}: {
  account: ListedAccount;
  disabled: boolean;
  onOpen: (dialog: AccountDialogKind) => void;
  onChange: (action: () => Promise<void>, message: string) => void;
}) {
  const { id, name, admin, blocked, used } = account;
  return (
    <>
      <MenuItem
        disabled={disabled}
        onClick={() => onOpen({ kind: "password", account })}
      >
        <KeyRoundIcon />
        Set new password
      </MenuItem>
      {used && (
        <MenuItem
          disabled={disabled}
          onClick={() =>
            onChange(
              () => signOutAccountAction(id),
              `Signed out ${name} everywhere`,
            )
          }
        >
          <LogOutIcon />
          Sign out everywhere
        </MenuItem>
      )}
      {admin ? (
        <MenuItem
          disabled={disabled}
          onClick={() =>
            onChange(
              () => removeAdminAction(id),
              `${name} is no longer an admin`,
            )
          }
        >
          <ShieldOffIcon />
          Remove as admin
        </MenuItem>
      ) : (
        !blocked && (
          <MenuItem
            disabled={disabled}
            onClick={() => onOpen({ kind: "admin", account })}
          >
            <ShieldIcon />
            Make admin
          </MenuItem>
        )
      )}
      <MenuItem
        disabled={disabled}
        onClick={() =>
          onChange(
            () => setBlockedAction(id, !blocked),
            blocked
              ? `${name} can sign in again`
              : `Blocked ${name} and signed them out everywhere`,
          )
        }
      >
        {blocked ? <CircleCheckIcon /> : <BanIcon />}
        {blocked ? "Unblock" : "Block"}
      </MenuItem>
      <MenuSeparator />
      <MenuItem
        disabled={disabled}
        onClick={() => onOpen({ kind: "delete", account })}
      >
        <Trash2Icon />
        Delete account
      </MenuItem>
    </>
  );
}
