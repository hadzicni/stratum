import type { ReactNode } from "react";
import { cookies } from "next/headers";

import { ChangePasswordForm } from "@/components/change-password-form";
import { DataSettings } from "@/components/data-settings";
import { DeviceSettings, ThemeSetting } from "@/components/device-settings";
import { SettingsSection } from "@/components/settings-section";
import { countExported } from "@/db/export";
import { requireUser } from "@/lib/session";
import { DENSITY_COOKIE, parseSettings, START_COOKIE } from "@/lib/settings";

export async function SettingsView(): Promise<ReactNode> {
  const user = await requireUser();
  const [cookieStore, counts] = await Promise.all([
    cookies(),
    countExported(user.id),
  ]);
  const settings = parseSettings({
    density: cookieStore.get(DENSITY_COOKIE)?.value,
    start: cookieStore.get(START_COOKIE)?.value,
  });

  return (
    <div className="divide-y *:py-8 *:first:pt-0">
      <ThemeSetting />
      <DeviceSettings settings={settings} />
      <DataSettings {...counts} />
      <SettingsSection title="Account">
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-foreground text-xl font-semibold text-background"
          >
            {[...user.name][0]?.toUpperCase()}
          </span>
          <dl className="min-w-0">
            <dt className="sr-only">Name</dt>
            <dd className="font-semibold wrap-anywhere">{user.name}</dd>
            <dt className="sr-only">Email</dt>
            <dd className="wrap-anywhere text-muted-foreground">
              {user.email}
            </dd>
          </dl>
        </div>
      </SettingsSection>
      <SettingsSection
        title="Password"
        description="Changing it signs out all your other devices."
      >
        <ChangePasswordForm email={user.email} />
      </SettingsSection>
    </div>
  );
}
