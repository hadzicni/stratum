"use client";

import { useRef, useState } from "react";
import {
  BanIcon,
  CircleCheckIcon,
  EllipsisIcon,
  KeyRoundIcon,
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
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { useOfferUndo } from "@/components/undo";
import { useServerChange } from "@/lib/use-server-change";
import { getInitial } from "@/lib/user-name";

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

/** Everyone who has an account, and what an admin can do with it. */
export function Accounts({ accounts }: { accounts: ListedAccount[] }) {
  const newButton = useRef<HTMLButtonElement>(null);
  const offerUndo = useOfferUndo();
  const [open, setOpen] = useState(false);
  // It stays while the dialog closes.
  const [dialog, setDialog] = useState<AccountDialogKind>({ kind: "new" });

  function openDialog(next: AccountDialogKind) {
    // On a phone, the last message would lie on the dialog.
    offerUndo(null);
    setDialog(next);
    setOpen(true);
  }

  return (
    <div>
      <ul aria-label="Accounts" className="-my-2">
        {accounts.map((account) => (
          <AccountRow key={account.id} account={account} onOpen={openDialog} />
        ))}
      </ul>
      <Button
        ref={newButton}
        variant="outline"
        className="mt-5"
        onClick={() => openDialog({ kind: "new" })}
      >
        New account
      </Button>
      <AccountDialog
        dialog={dialog}
        open={open}
        onOpenChange={setOpen}
        fallbackFocus={newButton}
      />
    </div>
  );
}

function AccountRow({
  account,
  onOpen,
}: {
  account: ListedAccount;
  onOpen: (dialog: AccountDialogKind) => void;
}) {
  const { name, email, current, admin, blocked, registered, used } = account;
  const [pending, startChange] = useServerChange();
  const offerUndo = useOfferUndo();
  const states = [current && "You", admin && "Admin", blocked && "Blocked"];

  const change = (action: () => Promise<void>, message: string) =>
    startChange(async () => {
      await action();
      offerUndo({ message });
    });

  return (
    <li className="flex items-start gap-3.5 py-2.5">
      <Avatar pictureId={null} className="mt-0.5 size-8 text-sm">
        {getInitial(name)}
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2.5">
          <span className="font-medium wrap-anywhere">{name}</span>
          <span className="text-sm text-muted-foreground">
            {states.filter(Boolean).join(", ")}
          </span>
        </p>
        <p className="text-sm wrap-anywhere text-muted-foreground">{email}</p>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>
            Registered <DayTag date={registered.date}>{registered.name}</DayTag>
          </span>
          <span>
            {used ? (
              <>
                Last used <DayTag date={used.date}>{used.name}</DayTag>
              </>
            ) : (
              "Not signed in"
            )}
          </span>
          <span>{account.contents}</span>
        </p>
      </div>
      {!current && (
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
