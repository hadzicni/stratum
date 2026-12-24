/**
 * Returns the theme setting that switches between light and dark. If the result
 * looks like the system theme, the app follows the system again.
 */
export function getToggledTheme(
  current: string | undefined,
  system: string | undefined,
): string {
  const next = current === "dark" ? "light" : "dark";
  return next === system ? "system" : next;
}
