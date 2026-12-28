import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A small picture of the app. */
function Picture({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 120 80"
      aria-hidden="true"
      className={cn("block w-full bg-background", className)}
    >
      {children}
    </svg>
  );
}

/** Tasks that lie on each other. */
function Layers({
  x,
  y = 28,
  width = 32,
  height = 12,
  count,
}: {
  x: number;
  y?: number;
  width?: number;
  height?: number;
  count: number;
}) {
  return Array.from({ length: count }, (_, index) => {
    const top = y + index * (height + 1.5);
    const middle = top + height / 2;
    return (
      <g key={index}>
        <rect
          x={x}
          y={top}
          width={width}
          height={height}
          rx={2}
          className="fill-secondary"
        />
        <circle
          cx={x + 5.5}
          cy={middle}
          r={1.75}
          className="fill-none stroke-foreground/60"
        />
        <path
          d={`M${x + 11} ${middle}H${x + width - 6}`}
          strokeWidth={2}
          strokeLinecap="round"
          className="stroke-foreground/25"
        />
      </g>
    );
  });
}

const Title = ({ x = 10 }: { x?: number }) => (
  <path
    d={`M${x} 13H${x + 20}`}
    strokeWidth={4}
    strokeLinecap="round"
    className="stroke-foreground/70"
  />
);

/** The band with the date of today and the title next to it. */
const Head = () => (
  <>
    <path
      d="M8 0H20V17A3 3 0 0 1 17 20H11A3 3 0 0 1 8 17Z"
      className="fill-foreground/70"
    />
    <Title x={26} />
  </>
);

const Columns = () => (
  <>
    <Head />
    <Layers x={8} count={3} />
    <Layers x={44} count={1} />
    <Layers x={80} count={2} />
  </>
);

/** The board in one theme, whatever the theme of the app is. */
export function ThemePicture({
  theme,
  className,
}: {
  theme: "light" | "dark";
  className?: string;
}) {
  return (
    <Picture className={cn(theme, className)}>
      <Columns />
    </Picture>
  );
}

export const CardsPicture = ({ compact }: { compact?: boolean }) => (
  <Picture>
    <Layers
      x={26}
      y={10}
      width={68}
      height={compact ? 9 : 16}
      count={compact ? 7 : 4}
    />
  </Picture>
);

export const BoardPicture = () => (
  <Picture>
    <Columns />
  </Picture>
);

export function WeekPicture() {
  let x = 8;
  return (
    <Picture>
      {[0, 1, 2, 3, 4, 5, 6].map((day) => {
        const width = day === 3 ? 38 : 9;
        const left = x;
        x += width + 2;
        return (
          <rect
            key={day}
            x={left}
            y={22}
            width={width}
            height={50}
            rx={3}
            className="fill-secondary"
          />
        );
      })}
      <path
        d="M41 38V25A3 3 0 0 1 44 22H76A3 3 0 0 1 79 25V38Z"
        className="fill-foreground/70"
      />
      <path
        d="M47 30H56"
        strokeWidth={5}
        strokeLinecap="round"
        className="stroke-background"
      />
      {[45, 54, 63].map((y, index) => (
        <g key={y}>
          <circle
            cx={48}
            cy={y}
            r={1.75}
            className="fill-none stroke-foreground/60"
          />
          <path
            d={`M53 ${y}H${[72, 66, 70][index]}`}
            strokeWidth={2}
            strokeLinecap="round"
            className="stroke-foreground/25"
          />
        </g>
      ))}
      <Title />
    </Picture>
  );
}

/** The days with a task in the picture of a month, by their strip and week. */
const BUSY_DAYS = [
  [0, 1],
  [1, 3],
  [2, 0],
  [4, 1],
  [5, 3],
];

export function MonthPicture() {
  const getX = (strip: number) => 8 + strip * 15;
  const getY = (week: number) => 22 + week * 10;
  return (
    <Picture>
      <Title />
      {[0, 1, 2, 3, 4, 5, 6].map((strip) => (
        <rect
          key={strip}
          x={getX(strip)}
          y={22}
          width={14}
          height={50}
          rx={3}
          className="fill-secondary"
        />
      ))}
      <rect
        x={getX(3)}
        y={getY(2)}
        width={14}
        height={10}
        className="fill-foreground/70"
      />
      {[1, 2, 3, 4].map((week) => (
        <path
          key={week}
          d={`M8 ${getY(week)}H112`}
          strokeWidth={1}
          className="stroke-background"
        />
      ))}
      {BUSY_DAYS.map(([strip, week]) => (
        <path
          key={strip}
          d={`M${getX(strip) + 4} ${getY(week) + 5}H${getX(strip) + 10}`}
          strokeWidth={2}
          strokeLinecap="round"
          className="stroke-foreground/25"
        />
      ))}
    </Picture>
  );
}

export const YearPicture = () => (
  <Picture>
    <Title />
    {Array.from({ length: 12 }, (_, month) => (
      <rect
        key={month}
        x={8 + month * 8.75}
        y={22}
        width={7.75}
        height={50}
        rx={2}
        className="fill-secondary"
      />
    ))}
    {[
      [0, 34, 4],
      [2, 58, 3],
      [3, 28, 5],
      [5, 44, 3],
      [8, 64, 4],
      [10, 38, 5],
    ].map(([month, y, width]) => (
      <path
        key={month}
        d={`M${10 + month * 8.75} ${y}h${width}`}
        strokeWidth={2}
        className="stroke-foreground/25"
      />
    ))}
    <rect
      x={8 + 7 * 8.75}
      y={48}
      width={7.75}
      height={4}
      className="fill-foreground/70"
    />
  </Picture>
);

/** The strips of a week with the first letters of their days, the first one marked. */
export const FirstDayPicture = ({ letters }: { letters: string }) => (
  <Picture>
    {[...letters].map((letter, index) => (
      <g key={index}>
        <rect
          x={8 + index * 15}
          y={16}
          width={14}
          height={48}
          rx={3}
          className={index === 0 ? "fill-foreground/70" : "fill-secondary"}
        />
        <text
          x={15 + index * 15}
          y={28}
          textAnchor="middle"
          fontSize={9}
          className={
            index === 0
              ? "fill-background font-semibold"
              : "fill-muted-foreground"
          }
        >
          {letter}
        </text>
      </g>
    ))}
  </Picture>
);

export const ClockPicture = ({
  time,
  half,
}: {
  time: string;
  half?: string;
}) => (
  <Picture>
    <text
      x={60}
      y={49}
      textAnchor="middle"
      fontSize={26}
      className="fill-foreground font-title"
    >
      {time}
      {half && (
        <tspan dx={3} fontSize={12}>
          {half}
        </tspan>
      )}
    </text>
  </Picture>
);
