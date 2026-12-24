"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { getToggledTheme } from "@/lib/theme";
import { useSetTheme } from "@/lib/use-set-theme";

export function ThemeToggle() {
  const { resolvedTheme, systemTheme } = useTheme();
  const setTheme = useSetTheme();

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Switch between light and dark"
      title="Switch between light and dark"
      onClick={() => setTheme(getToggledTheme(resolvedTheme, systemTheme))}
    >
      {/* CSS picks the icon, because the server does not know the theme. */}
      <MoonIcon className="dark:hidden" />
      <SunIcon className="hidden dark:block" />
    </Button>
  );
}
