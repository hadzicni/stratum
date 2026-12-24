import { flushSync } from "react-dom";
import { useTheme } from "next-themes";

/** Returns a function that sets the theme and fades from one to the other. */
export function useSetTheme(): (theme: string) => void {
  const { setTheme } = useTheme();
  return (theme) => {
    const root = document.documentElement;
    if (!document.startViewTransition) {
      setTheme(theme);
      return;
    }
    root.dataset.themeChange = "";
    const change = document.startViewTransition(() =>
      flushSync(() => setTheme(theme)),
    );
    change.finished.finally(() => delete root.dataset.themeChange);
  };
}
