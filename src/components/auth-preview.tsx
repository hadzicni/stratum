"use client";

import { useState, type ReactNode } from "react";
import { CheckIcon, MountainSnowIcon } from "lucide-react";

import { getDayParts } from "@/lib/due-date";
import { cn } from "@/lib/utils";
import { getWeek, getWeekday } from "@/lib/week";

type PreviewTask = { title: string; detail?: ReactNode; done?: boolean };

const TRIP = (
  <span className="flex items-center gap-1.5">
    <MountainSnowIcon className="size-3.5 shrink-0" />
    Trip to Norway
  </span>
);

// The week before a trip.
const DAYS = getWeek("2026-06-04");
const TASKS: PreviewTask[][] = [
  [
    { title: "Renew the passport", done: true },
    { title: "Water the plants", detail: "Home", done: true },
  ],
  [
    { title: "Write the summary", detail: "Work", done: true },
    { title: "Call the dentist", done: true },
  ],
  [{ title: "Buy a birthday present for Tom", done: true }],
  [
    { title: "Book the ferry to Bergen", detail: TRIP },
    { title: "Reply to Marta", detail: "Work" },
    { title: "Return the library books", done: true },
  ],
  [
    { title: "Send the slides", detail: "Work" },
    { title: "Pack for the trail", detail: TRIP },
  ],
  [{ title: "Ask Anna for her tent", detail: TRIP }],
  [{ title: "Finish the novel", detail: "Reading" }],
];
const TODAY = 3;

/**
 * The week, to show what waits behind the form. A day opens under the pointer.
 * Decorative, so it is not there for the keyboard or a screen reader.
 */
export function AuthPreview() {
  const [open, setOpen] = useState(TODAY);
  return (
    <div
      aria-hidden="true"
      className="@container/preview m-2 hidden flex-1 gap-1.5 select-none lg:flex"
      onPointerLeave={() => setOpen(TODAY)}
    >
      {DAYS.map((date, index) => (
        <Strip
          key={date}
          date={date}
          tasks={TASKS[index]}
          past={index < TODAY}
          open={index === open}
          onOpen={() => setOpen(index)}
        />
      ))}
    </div>
  );
}

function Strip({
  date,
  tasks,
  past,
  open,
  onOpen,
}: {
  date: string;
  tasks: PreviewTask[];
  past: boolean;
  open: boolean;
  onOpen: () => void;
}) {
  const { day, weekday, month } = getDayParts(date, date);
  return (
    <div
      data-weekday={getWeekday(date)}
      data-open={open ? "" : undefined}
      className="relative min-w-0 grow basis-0 overflow-hidden rounded-xl bg-day-tint transition-[flex-grow,background-color] duration-travel ease-settle data-open:grow-6 data-open:bg-day-open data-open:inset-ring data-open:inset-ring-day-line xl:data-open:grow-8"
      onPointerEnter={onOpen}
    >
      <h2
        className={cn(
          "whitespace-nowrap transition-[padding] duration-travel ease-settle",
          open ? "px-7 pt-7 xl:px-9 xl:pt-9" : "px-2 pt-4 xl:px-3.5",
        )}
      >
        <span
          className={cn(
            "block font-semibold",
            open ? "mb-2 text-lg" : "mb-0.5 text-sm text-muted-foreground",
          )}
        >
          {open ? `${weekday}, ${month}` : weekday.slice(0, 3)}
        </span>
        <span
          className={cn("date-number block", past && !open && "opacity-75")}
        >
          {day}
        </span>
      </h2>
      {open ? (
        // As wide as it will be, so that the text does not wrap on the way.
        <ul className="w-[calc((100cqw-2.25rem)*6/12)] animate-in space-y-4 px-7 pt-9 delay-100 duration-calm fill-mode-both fade-in slide-in-from-bottom-2 xl:w-[calc((100cqw-2.25rem)*8/14)] xl:px-9">
          {tasks.map(({ title, detail, done }) => (
            <li key={title} className="flex gap-3">
              <span
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] border-day/75",
                  done && "border-day bg-day text-primary-foreground",
                )}
              >
                {done && <CheckIcon className="size-3.5 stroke-[3]" />}
              </span>
              <span className="min-w-0">
                <span
                  className={cn(done && "text-muted-foreground line-through")}
                >
                  {title}
                </span>
                {detail && (
                  <span className="block text-sm text-muted-foreground">
                    {detail}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <span className="absolute bottom-4 left-2 space-y-1.5 text-day xl:left-3.5">
          {tasks
            .filter(({ done }) => !done)
            .map(({ title }) => (
              <span
                key={title}
                className="block size-2.5 rounded-full border-2 border-current"
              />
            ))}
        </span>
      )}
    </div>
  );
}

/** The days without the week, hanging in from the top of a small screen. */
export function AuthStrips() {
  return (
    <div aria-hidden="true" className="flex gap-1.5 px-6 sm:px-12 lg:hidden">
      {DAYS.map((date, index) => (
        <span
          key={date}
          data-weekday={getWeekday(date)}
          className={cn(
            "flex-1 rounded-b-xl",
            index === TODAY ? "h-20 bg-day" : "h-12 bg-day-line",
          )}
        />
      ))}
    </div>
  );
}
