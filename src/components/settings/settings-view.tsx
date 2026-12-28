import type { ReactNode } from "react";

import { About } from "@/components/settings/about";
import {
  DeviceSettings,
  ThemeSetting,
} from "@/components/settings/device-settings";
import { getSettings } from "@/lib/request-settings";

/** What belongs to this device. What belongs to the user is in the profile. */
export async function SettingsView(): Promise<ReactNode> {
  const settings = await getSettings();

  return (
    <div className="divide-y *:py-8 *:first:pt-0">
      <ThemeSetting />
      <DeviceSettings settings={settings} />
      <About />
    </div>
  );
}
