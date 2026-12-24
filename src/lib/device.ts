export type DeviceKind = "phone" | "tablet" | "computer" | "unknown";

export type Device = { name: string; kind: DeviceKind };

// Most browsers also name the ones they are based on, so the order matters.
const BROWSERS: [RegExp, string][] = [
  [/\bEdg(e|A|iOS)?\//, "Edge"],
  [/\b(OPR|OPT|Opera)\//, "Opera"],
  [/\bSamsungBrowser\//, "Samsung Internet"],
  [/\b(Firefox|FxiOS)\//, "Firefox"],
  [/\b(Chrome|CriOS|Chromium)\//, "Chrome"],
  [/\bSafari\//, "Safari"],
];

const SYSTEMS: [RegExp, string, DeviceKind][] = [
  [/\biPhone\b/, "iPhone", "phone"],
  [/\biPad\b/, "iPad", "tablet"],
  [/\bAndroid\b.*\bMobile\b/, "Android", "phone"],
  [/\bAndroid\b/, "Android", "tablet"],
  [/\bCrOS\b/, "ChromeOS", "computer"],
  [/\bWindows\b/, "Windows", "computer"],
  [/\bMac(intosh| OS X)\b/, "Mac", "computer"],
  [/\bLinux\b/, "Linux", "computer"],
];

/** Names a device after what its browser says about itself. */
export function describeDevice(userAgent: string | null): Device {
  const text = userAgent ?? "";
  const browser = BROWSERS.find(([pattern]) => pattern.test(text))?.[1];
  const [, system, kind = "unknown"] =
    SYSTEMS.find(([pattern]) => pattern.test(text)) ?? [];
  return {
    name:
      browser && system
        ? `${browser} on ${system}`
        : (browser ?? system ?? "Unknown device"),
    kind,
  };
}
