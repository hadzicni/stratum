import { useId } from "react";

/**
 * The app icon: an open day with a check mark, between the days next to it. It is
 * the same in both themes, like `src/app/icon.svg`.
 */
export function Logo({ className }: { className?: string }) {
  const tileId = useId();
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <clipPath id={tileId}>
        <rect width="64" height="64" rx="14" />
      </clipPath>
      <g clipPath={`url(#${tileId})`}>
        <path d="M0 0H8V64H0Z" fill="#f0c36c" />
        <path d="M12 0H52V64H12Z" fill="#2d7546" />
        <path d="M56 0H64V64H56Z" fill="#d897dc" />
        <path d="M16 25.5 28 36.5 48 18V28L28 47 16 36Z" fill="#fff" />
      </g>
    </svg>
  );
}
