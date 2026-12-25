import { useLayoutEffect, useRef, type RefObject } from "react";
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
} from "@/actions/admin";
import { Avatar } from "@/components/account/avatar";
import type { AccountDialogKind } from "@/components/admin/account-dialog";
import { DayTag } from "@/components/shared/day-tag";
import { useOfferUndo } from "@/components/shared/undo";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { useServerChange } from "@/hooks/use-server-change";
import { getInitial } from "@/lib/account/user-name";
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

/** From `lg` on, the parts of a row are below each other as in a table. */
export const columnsClass =
  "lg:grid lg:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_8.5rem] lg:gap-x-4";

export function AccountRow({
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
