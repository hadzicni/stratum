"use client";

import { useOptimistic, useRef } from "react";
import {
  LaptopIcon,
  MonitorSmartphoneIcon,
  SmartphoneIcon,
  TabletIcon,
  type LucideIcon,
} from "lucide-react";

import { signOutDeviceAction } from "@/actions/account";
import { ProfileRow } from "@/components/account/profile-row";
import { SignOutEverywhere } from "@/components/account/sign-out-everywhere";
import { DayTag } from "@/components/shared/day-tag";
import { Glide } from "@/components/shared/glide";
import { useOfferUndo } from "@/components/shared/undo";
import { Button } from "@/components/ui/button";
import { useServerChange } from "@/hooks/use-server-change";
import type { DeviceKind } from "@/lib/account/device";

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
                    variant="ghost"
                    size="sm"
                    className="-mr-2.5"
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
            <Button variant="secondary" onClick={() => signOut(undefined)}>
              Sign out all others
            </Button>
          )}
          <SignOutEverywhere />
        </div>
      )}
    </div>
  );
}
