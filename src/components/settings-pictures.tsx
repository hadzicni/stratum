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
      className={cn("block w-full bg-sidebar", className)}
    >
      {children}
    </svg>
  );
}

function Card({
  x,
  y,
  width = 26,
  height = 13,
}: {
  x: number;
  y: number;
  width?: number;
  height?: number;
}) {
  return (
    <>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={2.5}
        className="fill-card"
      />
      <circle
        cx={x + 5}
        cy={y + height / 2}
        r={1.75}
        className="fill-none stroke-foreground/60"
      />
      <path
        d={`M${x + 10} ${y + height / 2}H${x + width - 5}`}
        strokeWidth={2}
        strokeLinecap="round"
        className="stroke-foreground/25"
      />
    </>
  );
}

const Column = ({ x, doing }: { x: number; doing?: boolean }) => (
  <rect
    x={x}
    y={10}
    width={32}
    height={62}
    rx={4}
    className={doing ? "fill-column-doing" : "fill-column"}
  />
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
      <Column x={8} />
      <Column x={44} doing />
      <Column x={80} />
      <Card x={11} y={13} />
      <Card x={11} y={29} />
      <Card x={47} y={13} />
      <Card x={83} y={13} />
      <Card x={83} y={29} />
      <Card x={83} y={45} />
    </Picture>
  );
}

export function CardsPicture({ compact }: { compact?: boolean }) {
  const height = compact ? 10 : 17;
  const step = compact ? 12 : 21;
  return (
    <Picture>
      <rect
        x={26}
        y={8}
        width={68}
        height={80}
        rx={5}
        className="fill-column"
      />
      {Array.from({ length: compact ? 6 : 4 }, (_, index) => (
        <Card
          key={index}
          x={30}
          y={12 + index * step}
          width={60}
          height={height}
        />
      ))}
    </Picture>
  );
}

export function BoardPicture() {
  return (
    <Picture>
      <Column x={8} />
      <Column x={44} doing />
      <Column x={80} />
      <Card x={11} y={13} />
      <Card x={11} y={29} />
      <Card x={47} y={13} />
      <Card x={83} y={13} />
    </Picture>
  );
}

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
            y={10}
            width={width}
            height={62}
            rx={3}
            className={
              day === 3 ? "fill-card stroke-border" : "fill-column-doing"
            }
          />
        );
      })}
      {[34, 44, 54].map((y, index) => (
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
      <path
        d="M47 21H58"
        strokeWidth={6}
        strokeLinecap="round"
        className="stroke-foreground/70"
      />
    </Picture>
  );
}

/** The days with a task in the picture of a month, by their strip and week. */
const BUSY_DAYS = [
  [0, 1],
  [1, 3],
  [2, 0],
  [3, 2],
  [4, 1],
  [5, 3],
];

export function MonthPicture() {
  const getX = (strip: number) => 8 + strip * 15;
  const getY = (week: number) => 10 + week * 12.4;
  return (
    <Picture>
      {[0, 1, 2, 3, 4, 5, 6].map((strip) => (
        <rect
          key={strip}
          x={getX(strip)}
          y={10}
          width={14}
          height={62}
          rx={3}
          className="fill-column-doing"
        />
      ))}
      <rect
        x={getX(3)}
        y={getY(2)}
        width={14}
        height={12.4}
        className="fill-card"
      />
      {[1, 2, 3, 4].map((week) => (
        <path
          key={week}
          d={`M8 ${getY(week)}H112`}
          strokeWidth={1}
          className="stroke-sidebar"
        />
      ))}
      {BUSY_DAYS.map(([strip, week]) => (
        <path
          key={strip}
          d={`M${getX(strip) + 4} ${getY(week) + 6.2}H${getX(strip) + 10}`}
          strokeWidth={2}
          strokeLinecap="round"
          className="stroke-foreground/25"
        />
      ))}
    </Picture>
  );
}
