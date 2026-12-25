import type { DropPlace } from "@/components/editor/blocks/drag";

/** Shows where in the text something will be when the user lets go of it. */
export const DropLine = ({ place: { top, left } }: { place: DropPlace }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute right-0 z-20 h-0.5 -translate-y-1/2 rounded-full bg-primary"
    style={{ top, left }}
  />
);
