"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

/** Colors the bar of the browser like the page, also if the user switched. */
export function ThemeColor({ light, dark }: { light: string; dark: string }) {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (resolvedTheme) {
      document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((meta) => {
          meta.content = resolvedTheme === "dark" ? dark : light;
        });
    }
  }, [resolvedTheme, light, dark]);

  return null;
}
