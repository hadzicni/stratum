import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const STRIP = 14;
const STEP = 19;
const LEFT = 14;
const FLOOR = 100;

/** One of seven strips, which stand on the same line. */
function Strip({
  index,
  height = 72,
  className = "fill-foreground/8",
}: {
  index: number;
  height?: number;
  className?: string;
}) {
  return (
    <rect
      x={LEFT + index * STEP}
      y={FLOOR - height}
      width={STRIP}
      height={height}
      rx={4.5}
      className={className}
    />
  );
}

const strips = (without: number[] = []) =>
  [0, 1, 2, 3, 4, 5, 6]
    .filter((index) => !without.includes(index))
    .map((index) => <Strip key={index} index={index} />);

/** A sheet of paper with its top left corner at 0, 0. */
const Sheet = ({ children }: { children?: ReactNode }) => (
  <>
    <rect
      width={56}
      height={68}
      rx={7}
      className="fill-popover stroke-foreground/20"
    />
    {children}
  </>
);

const Line = ({
  y,
  to,
  strong,
}: {
  y: number;
  to: number;
  strong?: boolean;
}) => (
  <path
    d={`M11 ${y}H${to}`}
    strokeWidth={4}
    strokeLinecap="round"
    className={strong ? "stroke-foreground/70" : "stroke-foreground/14"}
  />
);

const DASHED = "fill-none stroke-foreground/35";

const DRAWINGS = {
  /** Days that fill up, and one that is done. */
  completed: (
    <>
      {[26, 40, 32, 72, 46, 34, 22].map((height, index) => (
        <Strip
          key={index}
          index={index}
          height={height}
          className={index === 3 ? "fill-foreground/85" : undefined}
        />
      ))}
      <path
        d="m74.5 41 3 3 5.5-6"
        strokeWidth={2.25}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="fill-none stroke-background"
      />
    </>
  ),
  /** A sheet that slips behind the days. */
  trash: (
    <>
      <g transform="translate(47 14) rotate(-9 28 34)">
        <Sheet>
          <Line y={16} to={34} />
          <Line y={27} to={44} />
        </Sheet>
      </g>
      {[0, 1, 2, 3, 4, 5, 6].map((index) => (
        <g key={index}>
          <Strip index={index} height={44} className="fill-background" />
          <Strip index={index} height={44} className="fill-foreground/10" />
        </g>
      ))}
    </>
  ),
  /**
   * Sheets in a box. They come out of it a little when what is around is used, and
   * make room for another one while files are held above it (`data-files`).
   */
  archive: (
    <>
      <rect
        x={16}
        y={42}
        width={124}
        height={58}
        rx={9}
        className="fill-foreground/8"
      />
      {[
        { x: 27, y: 27, angle: -5, lines: [30, 42] },
        { x: 73, y: 24, angle: 6, lines: [40, 26] },
        { x: 50, y: 16, angle: 0, lines: [36, 45] },
      ].map(({ x, y, angle, lines }, index) => (
        <g
          key={x}
          className={cn(
            "transition-transform duration-travel ease-travel group-focus-within/drawing:-translate-y-2 group-hover/drawing:-translate-y-2 motion-reduce:transition-none",
            [
              "group-data-files/drawing:-translate-x-1.5 group-data-files/drawing:translate-y-0",
              "group-data-files/drawing:translate-x-1.5 group-data-files/drawing:translate-y-0",
              "group-data-files/drawing:translate-y-2.5",
            ][index],
          )}
          style={{ transitionDelay: `${index * 40}ms` }}
        >
          <g transform={`translate(${x} ${y}) rotate(${angle} 28 34)`}>
            <Sheet>
              <Line y={15} to={lines[0]} strong={index === 2} />
              <Line y={26} to={lines[1]} />
            </Sheet>
          </g>
        </g>
      ))}
      <g className="-translate-y-9 opacity-0 group-data-files/drawing:opacity-100 group-data-files/drawing:transition-[translate,opacity] group-data-files/drawing:duration-travel group-data-files/drawing:ease-travel group-data-[files=above]/drawing:-translate-y-4 group-data-[files=inside]/drawing:translate-y-0 motion-reduce:transition-none">
        <g transform="translate(50 16)">
          <Sheet>
            <Line y={15} to={36} strong />
            <Line y={26} to={45} />
          </Sheet>
        </g>
      </g>
      <rect
        x={16}
        y={62}
        width={124}
        height={38}
        rx={9}
        className="fill-background"
      />
      <rect
        x={16}
        y={62}
        width={124}
        height={38}
        rx={9}
        className="fill-foreground/12"
      />
      <path
        d="M69 77H87"
        strokeWidth={5}
        strokeLinecap="round"
        className="stroke-foreground/25"
      />
    </>
  ),
  /** One line that stands out on a sheet. */
  search: (
    <>
      {strips()}
      <g transform="translate(52 20)">
        <Sheet>
          <Line y={16} to={36} />
          <Line y={28} to={45} strong />
          <Line y={40} to={30} />
          <Line y={52} to={40} />
        </Sheet>
      </g>
    </>
  ),
  /** The same sheet, with nothing on it. */
  nothing: (
    <>
      {strips()}
      <g transform="translate(52 20)">
        <Sheet>
          <path
            d="M11 34H45"
            strokeWidth={1.5}
            strokeDasharray="3 4"
            className={DASHED}
          />
        </Sheet>
      </g>
    </>
  ),
  /** A day is not where it should be. */
  missing: (
    <>
      {strips([3])}
      <rect
        x={LEFT + 3 * STEP + 0.75}
        y={FLOOR - 71.25}
        width={STRIP - 1.5}
        height={70.5}
        rx={4}
        strokeWidth={1.5}
        strokeDasharray="4 4"
        className={DASHED}
      />
    </>
  ),
  /** Layers that lead up to the last one, like the days until the end. */
  projects: (
    <>
      {[18, 30, 42, 54, 66, 78].map((height, index) => (
        <Strip key={height} index={index} height={height} />
      ))}
      <rect
        x={LEFT + 6 * STEP + 0.75}
        y={FLOOR - 89.25}
        width={STRIP - 1.5}
        height={88.5}
        rx={4}
        strokeWidth={1.5}
        strokeDasharray="4 4"
        className={DASHED}
      />
      <g transform="translate(24 12) rotate(-4 28 34)">
        <Sheet>
          <Line y={16} to={36} strong />
          <Line y={28} to={45} />
          <Line y={40} to={30} />
        </Sheet>
      </g>
    </>
  ),
  /** A card above the place where it will land. */
  board: (
    <>
      {[0, 1, 2].map((column) => (
        <rect
          key={column}
          x={14 + column * 44}
          y={22}
          width={38}
          height={78}
          rx={7}
          className={cn(
            column === 1 ? "fill-foreground/12" : "fill-foreground/6",
          )}
        />
      ))}
      <rect
        x={19.75}
        y={28.75}
        width={26.5}
        height={18.5}
        rx={4}
        strokeWidth={1.5}
        strokeDasharray="4 3.5"
        className={DASHED}
      />
      <g transform="translate(30 12) rotate(5 17 12)">
        <rect
          width={36}
          height={24}
          rx={5}
          className="fill-popover stroke-foreground/25"
        />
        <circle
          cx={9.5}
          cy={12}
          r={3.5}
          strokeWidth={1.75}
          className="fill-none stroke-foreground/70"
        />
        <path
          d="M18 12H29"
          strokeWidth={3.5}
          strokeLinecap="round"
          className="stroke-foreground/25"
        />
      </g>
    </>
  ),
} satisfies Record<string, ReactNode>;

export type DrawingName = keyof typeof DRAWINGS;

/** A small drawing of strips and sheets, for a view without content. */
export function Drawing({
  name,
  className,
}: {
  name: DrawingName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 156 104"
      aria-hidden="true"
      className={cn("w-39 overflow-visible", className)}
    >
      {DRAWINGS[name]}
    </svg>
  );
}
