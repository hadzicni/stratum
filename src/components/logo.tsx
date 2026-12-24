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
