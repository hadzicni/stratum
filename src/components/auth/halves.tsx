/**
 * The two halves of the app icon, large and pale behind the forms. They start as a circle
 * and make room for the form, as those in the icon above it do (`LogoInHalves`). Where there
 * is none next to the form, they go into the corners.
 */
export const Halves = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 -z-10 overflow-hidden [--r:min(22rem,44dvh,45vw)] [--x:50vw] [--y:33dvh] md:[--x:max(50vw,var(--r)+13rem)] md:[--y:calc(var(--r)*0.12)]"
  >
    <span className="half absolute top-1/2 left-1/2 -mt-(--r) -ml-(--r) h-(--r) w-[calc(2*var(--r))] rounded-t-full bg-half [--apart:calc(-1*var(--x))_calc(-1*var(--y))]" />
    <span className="half absolute top-1/2 left-1/2 -ml-(--r) h-(--r) w-[calc(2*var(--r))] rounded-b-full bg-half [--apart:var(--x)_var(--y)]" />
  </div>
);

/** The app icon as in `Logo`, whose halves can move. */
export const LogoInHalves = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
    <rect width="64" height="64" rx="14" fill="#17191c" />
    <g fill="#fff">
      <path d="M15 32a17 17 0 0 1 34 0Z" className="half [--apart:-6px_-2px]" />
      <path d="M15 32a17 17 0 0 0 34 0Z" className="half [--apart:6px_2px]" />
    </g>
  </svg>
);
