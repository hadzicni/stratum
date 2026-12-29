/**
 * The two halves of the app icon, large and pale behind the forms. They make room
 * for it, as those in the icon above it do (`LogoInHalves`), and are a circle again while the
 * user waits. Where there is no room next to the form, they go into the corners.
 */
export const Halves = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 -z-10 overflow-hidden [--r:min(22rem,44dvh,45vw)] [--x:50vw] [--y:37dvh] md:[--x:max(50vw,var(--r)+13rem)] md:[--y:calc(var(--r)*0.12)]"
  >
    <span className="half half-behind absolute top-1/2 left-1/2 -mt-(--r) -ml-(--r) h-(--r) w-[calc(2*var(--r))] origin-bottom rounded-t-full bg-half [--apart:calc(-1*var(--x))_calc(-1*var(--y))] [--mark:calc(var(--r)*-0.12)_calc(var(--r)*-0.04)]" />
    <span className="half half-behind absolute top-1/2 left-1/2 -ml-(--r) h-(--r) w-[calc(2*var(--r))] origin-top rounded-b-full bg-half [--apart:var(--x)_var(--y)] [--mark:calc(var(--r)*0.12)_calc(var(--r)*0.04)]" />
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
