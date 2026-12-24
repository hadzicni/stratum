import type { ReactNode } from "react";
import { cookies } from "next/headers";

import { AccountName } from "@/components/account-name";
import { ChangePasswordForm } from "@/components/change-password-form";
import { DataSettings } from "@/components/data-settings";
import { DeleteAccount } from "@/components/delete-account";
import { DeviceSettings, ThemeSetting } from "@/components/device-settings";
import { Devices } from "@/components/devices";
import { SettingsSection } from "@/components/settings-section";
import { listDevices } from "@/db/account";
import { countExported } from "@/db/export";
import { describeDevice } from "@/lib/device";
import { formatDueDate } from "@/lib/due-date";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { DENSITY_COOKIE, parseSettings, START_COOKIE } from "@/lib/settings";
import { toDateString } from "@/lib/today";

export async function SettingsView(): Promise<ReactNode> {
  const { id, name, email, sessionId } = await requireUser();
  const [cookieStore, { today, timeZone }, counts, devices] = await Promise.all(
    [cookies(), getToday(), countExported(id), listDevices(id)],
  );
  const settings = parseSettings({
    density: cookieStore.get(DENSITY_COOKIE)?.value,
    start: cookieStore.get(START_COOKIE)?.value,
  });
  const listedDevices = devices.map((device) => {
    const usedOn = toDateString(device.usedAt, timeZone);
    return {
      id: device.id,
      ...describeDevice(device.userAgent),
      current: device.id === sessionId,
      usedOn,
      usedDay: usedOn === today ? "Today" : formatDueDate(usedOn, today),
    };
  });

  return (
    <div className="divide-y *:py-8 *:first:pt-0">
      <ThemeSetting />
      <DeviceSettings settings={settings} />
      <SettingsSection
        title="Account"
        description="Your name can be changed right here."
      >
        <AccountName name={name} email={email} />
      </SettingsSection>
      <SettingsSection
        title="Password"
        description="Changing it signs out all your other devices."
      >
        <ChangePasswordForm email={email} />
      </SettingsSection>
      <SettingsSection title="Devices" description="Where you are signed in.">
        <Devices
          devices={[
            ...listedDevices.filter(({ current }) => current),
            ...listedDevices.filter(({ current }) => !current),
          ]}
        />
      </SettingsSection>
      <DataSettings {...counts} />
      <SettingsSection
        title="Delete account"
        description="With everything in it, for good."
      >
        <DeleteAccount
          email={email}
          losses={`${countOf(counts.pages, "page")}, ${countOf(counts.tasks, "task")} and everything else`}
        />
      </SettingsSection>
    </div>
  );
}

const countOf = (value: number, name: string) =>
  `${value} ${name}${value === 1 ? "" : "s"}`;
