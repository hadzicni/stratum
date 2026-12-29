"use client";

import { useId, useOptimistic } from "react";

import { Switch } from "@/components/ui/switch";
import { useServerChange } from "@/hooks/use-server-change";

/** Something that is on or off for good, with what that means now. */
export function SwitchSetting({
  title,
  on,
  whenOn,
  whenOff,
  onChange,
}: {
  title: string;
  on: boolean;
  whenOn: string;
  whenOff: string;
  onChange: (on: boolean) => Promise<void>;
}) {
  const id = useId();
  const [shown, show] = useOptimistic(on);
  const [, startChange] = useServerChange();

  return (
    <div className="flex items-center justify-between gap-6">
      <div className="min-w-0">
        <label htmlFor={id} className="font-medium">
          {title}
        </label>
        <p
          id={`${id}-detail`}
          className="text-sm text-pretty text-muted-foreground"
        >
          {shown ? whenOn : whenOff}
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={`${id}-detail`}
        checked={shown}
        onCheckedChange={(next) =>
          startChange(async () => {
            show(next);
            await onChange(next);
          })
        }
      />
    </div>
  );
}
