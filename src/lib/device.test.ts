import { describe, expect, it } from "vitest";

import { describeDevice } from "./device";

const WEBKIT = "AppleWebKit/605.1.15 (KHTML, like Gecko)";
const CHROME =
  "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

describe("describeDevice", () => {
  it.each([
    [
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${CHROME}`,
      { name: "Chrome on Mac", kind: "computer" },
    ],
    [
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT} Version/26.0 Safari/605.1.15`,
      { name: "Safari on Mac", kind: "computer" },
    ],
    [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} Edg/140.0.0.0`,
      { name: "Edge on Windows", kind: "computer" },
    ],
    [
      `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) ${WEBKIT} CriOS/140.0 Mobile/15E148 Safari/604.1`,
      { name: "Chrome on iPhone", kind: "phone" },
    ],
    [
      `Mozilla/5.0 (Linux; Android 10; K) ${CHROME.replace("Safari", "Mobile Safari")}`,
      { name: "Chrome on Android", kind: "phone" },
    ],
    [
      `Mozilla/5.0 (Linux; Android 10; K) ${CHROME}`,
      { name: "Chrome on Android", kind: "tablet" },
    ],
    [
      "Mozilla/5.0 (X11; Linux x86_64; rv:143.0) Gecko/20100101 Firefox/143.0",
      { name: "Firefox on Linux", kind: "computer" },
    ],
    ["curl/8.7.1", { name: "Unknown device", kind: "unknown" }],
    [null, { name: "Unknown device", kind: "unknown" }],
  ])("names %s", (userAgent, device) => {
    expect(describeDevice(userAgent)).toEqual(device);
  });
});
