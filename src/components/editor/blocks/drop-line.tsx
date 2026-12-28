import type { DropPlace } from "@/components/editor/blocks/drag";

/** Shows where in the text something will be when the user lets go of it. */
export const DropLine = ({
  place: { top, left, column },
}: {
  place: DropPlace;
}) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute z-20 h-0.5 -translate-y-1/2 rounded-full bg-primary"
    style={{ top, left, right: column ? `calc(100% - ${column.right}px)` : 0 }}
  />
);
