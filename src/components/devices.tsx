"use client";

import { useOptimistic, useRef } from "react";
import {
  LaptopIcon,
  MonitorSmartphoneIcon,
  SmartphoneIcon,
  TabletIcon,
  type LucideIcon,
} from "lucide-react";

import { signOutDeviceAction } from "@/app/account-actions";
import { DayTag } from "@/components/day-tag";
import { Glide } from "@/components/glide";
import { ProfileRow } from "@/components/profile-row";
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
} satisfies Record<DeviceKind, LucideIcon>;

type Day = { date: string; name: string };

export type ListedDevice = {
  id: string;
  name: string;
  kind: DeviceKind;
  /** Whether it is the one in front of the user. */
  current: boolean;
  used: Day;
  /** Tells apart those with the same name. */
  signedIn: Day & { time: string };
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
            const { id, name, kind, current, used, signedIn } = device;
            return (
              <ProfileRow
                key={id}
                data-glide={id}
                icon={ICONS[kind]}
                title={name}
                detail={
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    <span>
                      {current ? (
                        "This device"
                      ) : (
                        <>
                          Last used{" "}
                          <DayTag date={used.date}>{used.name}</DayTag>
                        </>
                      )}
                    </span>
                    <span>
                      Signed in{" "}
                      <DayTag date={signedIn.date}>{signedIn.name}</DayTag>{" "}
                      <span className="whitespace-nowrap">{signedIn.time}</span>
                    </span>
                  </div>
                }
              >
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
              </ProfileRow>
            );
          })}
        </ul>
      </Glide>
      {others.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {others.length > 1 && (
            <Button variant="outline" onClick={() => signOut(undefined)}>
              Sign out all others
            </Button>
          )}
          <SignOutButton everywhere />
        </div>
      )}
    </div>
  );
}
