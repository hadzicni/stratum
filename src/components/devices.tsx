"use client";

import { useOptimistic, useRef } from "react";
import {
  LaptopIcon,
  MonitorSmartphoneIcon,
  SmartphoneIcon,
  TabletIcon,
} from "lucide-react";

import { signOutDeviceAction } from "@/app/account-actions";
import { DayTag } from "@/components/day-tag";
import { Glide } from "@/components/glide";
import { SignOutButton } from "@/components/sign-out-button";
import { Button } from "@/components/ui/button";
import { useOfferUndo } from "@/components/undo";
import type { DeviceKind } from "@/lib/device";
import { useServerChange } from "@/lib/use-server-change";

const ICONS = {
  phone: SmartphoneIcon,
  tablet: TabletIcon,
  computer: LaptopIcon,
  unknown: MonitorSmartphoneIcon,
} satisfies Record<DeviceKind, unknown>;

export type ListedDevice = {
  id: string;
  name: string;
  kind: DeviceKind;
  /** Whether it is the one in front of the user. */
  current: boolean;
  usedOn: string;
  /** The name of that day. */
  usedDay: string;
};

/** Where the user is signed in, and a way to end it. */
export function Devices({ devices }: { devices: ListedDevice[] }) {
  const listRef = useRef<HTMLUListElement>(null);
  const offerUndo = useOfferUndo();
  const [shown, hide] = useOptimistic(
    devices,
    (current, hidden: ListedDevice[]) =>
      current.filter((device) => !hidden.includes(device)),
  );
  const [, startSignOut] = useServerChange();
  const others = shown.filter(({ current }) => !current);

  function signOut(device?: ListedDevice) {
    startSignOut(async () => {
      hide(device ? [device] : others);
      await signOutDeviceAction(device?.id);
      offerUndo({
        message: device
          ? `Signed out ${device.name}`
          : "Signed out all other devices",
      });
    });
  }

  return (
    <div>
      <Glide within={listRef} on={shown.length}>
        <ul ref={listRef} className="-my-2">
          {shown.map((device) => {
            const { id, name, kind, current, usedOn, usedDay } = device;
            const Icon = ICONS[kind];
            return (
              <li
                key={id}
                data-glide={id}
                className="flex min-h-14 items-center gap-3.5 py-2"
              >
                <Icon
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="size-6 shrink-0 text-muted-foreground"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{name}</p>
                  <p className="text-sm text-muted-foreground">
                    {current ? (
                      "This device"
                    ) : (
                      <>
                        Last used <DayTag date={usedOn}>{usedDay}</DayTag>
                      </>
                    )}
                  </p>
                </div>
                {!current && (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Sign out ${name}`}
                    onClick={() => signOut(device)}
                  >
                    Sign out
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </Glide>
      <div className="mt-5 flex flex-wrap gap-2">
        {others.length > 1 && (
          <Button variant="outline" onClick={() => signOut(undefined)}>
            Sign out all others
          </Button>
        )}
        <SignOutButton everywhere />
      </div>
    </div>
  );
}
