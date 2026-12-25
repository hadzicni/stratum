import type { ReactNode } from "react";
import { cookies } from "next/headers";

import { About } from "@/components/settings/about";
import {
  DeviceSettings,
  ThemeSetting,
} from "@/components/settings/device-settings";
import { DENSITY_COOKIE, parseSettings, START_COOKIE } from "@/lib/settings";

/** What belongs to this device. What belongs to the user is in the profile. */
export async function SettingsView(): Promise<ReactNode> {
  const cookieStore = await cookies();
  const settings = parseSettings({
    density: cookieStore.get(DENSITY_COOKIE)?.value,
    start: cookieStore.get(START_COOKIE)?.value,
  });

  return (
    <div className="divide-y *:py-8 *:first:pt-0">
      <ThemeSetting />
      <DeviceSettings settings={settings} />
      <About />
    </div>
  );
}
