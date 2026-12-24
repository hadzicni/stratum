/**
 * The layers of the app icon as a landscape. The blue one is the layer someone
 * is working in. Decorative.
 */
export function Strata({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 800"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      className={className}
    >
      <path d="M0 210 240 400 640 90V800H0Z" fill="var(--stratum-1)" />
      <path d="M0 268 240 458 640 148V800H0Z" fill="var(--stratum-2)" />
      <path d="M0 372 240 562 640 252V800H0Z" fill="var(--primary)" />
      <path d="M0 414 240 604 640 294V800H0Z" fill="var(--stratum-3)" />
      <path d="M0 506 240 696 640 386V800H0Z" fill="var(--stratum-4)" />
      <path d="M0 640 240 830 640 520V800H0Z" fill="var(--stratum-5)" />
    </svg>
  );
}
