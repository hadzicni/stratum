/** The layers of the app icon without its tile. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 60" aria-hidden="true" className={className}>
      <path d="M0 14 24 36 64 0V13L24 49 0 27Z" fill="var(--primary)" />
      <path
        d="M0 32 24 54 64 18V31L29 60H20L0 45Z"
        fill="var(--primary)"
        opacity=".45"
      />
    </svg>
  );
}
