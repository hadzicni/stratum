import { cn } from "@/lib/utils";

/**
 * The app icon: a circle in two halves that have moved apart, like layers of rock. It
 * is the same in both themes, like `src/app/icon.svg`.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <rect width="64" height="64" rx="14" fill="#17191c" />
      <path d="M9 30a17 17 0 0 1 34 0ZM21 34a17 17 0 0 0 34 0Z" fill="#fff" />
    </svg>
  );
}

/** The app icon with the name next to it. */
export const Wordmark = ({ className }: { className?: string }) => (
  <span
    className={cn(
      "flex items-center gap-2.5 font-title text-[1.375rem] leading-none font-medium tracking-tight",
      className,
    )}
  >
    <Logo className="size-5.5" />
    Stratum
  </span>
);
