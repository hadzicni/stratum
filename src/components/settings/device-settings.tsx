"use client";

import {
  useOptimistic,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useTheme } from "next-themes";

import { saveSettingsAction } from "@/actions/settings";
import {
  BoardPicture,
  CardsPicture,
  ClockPicture,
  FirstDayPicture,
  MonthPicture,
  ThemePicture,
  WeekPicture,
  YearPicture,
} from "@/components/settings/settings-pictures";
import { Glide } from "@/components/shared/glide";
import { ViewSection } from "@/components/shared/view-section";
import { useServerChange } from "@/hooks/use-server-change";
import { useSetTheme } from "@/hooks/use-set-theme";
import type { Settings } from "@/lib/settings";
import { cn } from "@/lib/utils";

type Option<T extends string> = { value: T; label: string; picture: ReactNode };

const THEMES: Option<string>[] = [
  {
    value: "system",
    label: "System",
    picture: (
      <>
        <ThemePicture theme="light" />
        <ThemePicture
          theme="dark"
          className="absolute inset-0 [clip-path:polygon(62%_0,100%_0,100%_100%,38%_100%)]"
        />
      </>
    ),
  },
  {
    value: "light",
    label: "Light",
    picture: <ThemePicture theme="light" />,
  },
  { value: "dark", label: "Dark", picture: <ThemePicture theme="dark" /> },
];

const DENSITIES: Option<Settings["density"]>[] = [
  { value: "comfortable", label: "Comfortable", picture: <CardsPicture /> },
  { value: "compact", label: "Compact", picture: <CardsPicture compact /> },
];

const START_VIEWS: Option<Settings["start"]>[] = [
  { value: "board", label: "Board", picture: <BoardPicture /> },
  { value: "week", label: "Week", picture: <WeekPicture /> },
  { value: "month", label: "Month", picture: <MonthPicture /> },
  { value: "year", label: "Year", picture: <YearPicture /> },
];

const FIRST_DAYS: Option<Settings["firstDay"]>[] = [
  {
    value: "monday",
    label: "Monday",
    picture: <FirstDayPicture letters="MTWTFSS" />,
  },
  {
    value: "sunday",
    label: "Sunday",
    picture: <FirstDayPicture letters="SMTWTFS" />,
  },
  {
    value: "saturday",
    label: "Saturday",
    picture: <FirstDayPicture letters="SSMTWTF" />,
  },
];

const CLOCKS: Option<Settings["clock"]>[] = [
  {
    value: "24h",
    label: "24 hours",
    picture: <ClockPicture time="19:16" />,
  },
  {
    value: "12h",
    label: "12 hours",
    picture: <ClockPicture time="7:16" half="PM" />,
  },
];

const nothingToSubscribe = () => () => {};

export function ThemeSetting() {
  const { theme } = useTheme();
  const setTheme = useSetTheme();
  // The server does not know it.
  const known = useSyncExternalStore(
    nothingToSubscribe,
    () => true,
    () => false,
  );
  return (
    <ViewSection
      title="Theme"
      description="System follows the setting of your device."
    >
      <Choice
        name="theme"
        label="Theme"
        options={THEMES}
        value={known ? theme : undefined}
        onChange={setTheme}
      />
    </ViewSection>
  );
}

export function DeviceSettings({ settings }: { settings: Settings }) {
  const [current, show] = useOptimistic(settings);
  const [, startSave] = useServerChange();

  function save(change: Partial<Settings>) {
    const next = { ...current, ...change };
    // The views that Next.js keeps hidden change with it.
    document.documentElement.dataset.density = next.density;
    startSave(
      async () => {
        show(next);
        await saveSettingsAction(next);
      },
      () => {
        document.documentElement.dataset.density = settings.density;
      },
    );
  }

  return (
    <>
      <ViewSection title="Cards" description="How much room each task takes.">
        <Choice
          name="density"
          label="Cards"
          options={DENSITIES}
          value={current.density}
          onChange={(density) => save({ density })}
        />
      </ViewSection>
      <ViewSection
        title="Start with"
        description="The view that opens first on this device."
      >
        <Choice
          name="start"
          label="Start with"
          options={START_VIEWS}
          value={current.start}
          onChange={(start) => save({ start })}
        />
      </ViewSection>
      <ViewSection
        title="First day of the week"
        description="In the week, the month and wherever a date is picked."
      >
        <Choice
          name="first-day"
          label="First day of the week"
          options={FIRST_DAYS}
          value={current.firstDay}
          onChange={(firstDay) => save({ firstDay })}
        />
      </ViewSection>
      <ViewSection title="Time" description="How the time of day is written.">
        <Choice
          name="clock"
          label="Time"
          options={CLOCKS}
          value={current.clock}
          onChange={(clock) => save({ clock })}
        />
      </ViewSection>
    </>
  );
}

/** Pictures to choose from. The frame goes to the chosen one. */
function Choice<T extends string>({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: Option<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
}) {
  const group = useRef<HTMLDivElement>(null);
  return (
    <Glide within={group} on={value}>
      <div
        ref={group}
        role="radiogroup"
        aria-label={label}
        className={cn(
          "grid grid-cols-3 gap-3",
          options.length > 3 && "max-sm:grid-cols-2 sm:grid-cols-4",
        )}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className="group/choice cursor-pointer select-none"
          >
            <span className="relative block">
              <span className="relative block overflow-hidden rounded-lg transition-[scale] group-active/choice:scale-98 after:absolute after:inset-0 after:rounded-lg after:inset-ring after:inset-ring-foreground/10">
                {option.picture}
              </span>
              {option.value === value && (
                <span
                  data-glide={`choice-${name}`}
                  className="pointer-events-none absolute -inset-1 rounded-xl border-2 border-foreground"
                />
              )}
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={option.value === value}
                onChange={() => onChange(option.value)}
                className="absolute inset-0 cursor-pointer appearance-none rounded-lg outline-offset-6"
              />
            </span>
            <span className="mt-2 block text-center text-sm text-muted-foreground transition-colors group-hover/choice:text-foreground group-has-checked/choice:font-medium group-has-checked/choice:text-foreground">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </Glide>
  );
}
