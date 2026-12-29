import { Fragment } from "react";

import { useIsApple } from "@/hooks/use-is-apple";
import { getKeyLabel, getSpokenKeys, splitKeys } from "@/lib/shortcuts";

/** A combination such as "Mod+K" or "g b" as it is on the keyboard. */
export function Keys({ children }: { children: string }) {
  const apple = useIsApple() ?? true;
  return (
    <span className="inline-flex items-center gap-[3px] whitespace-nowrap">
      <span className="sr-only">{getSpokenKeys(children, apple)}</span>
      {splitKeys(children).map((step, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <span
              aria-hidden="true"
              className="px-1 text-xs text-muted-foreground"
            >
              then
            </span>
          )}
          {step.map((key) => (
            <kbd key={key} aria-hidden="true" className="key">
              {getKeyLabel(key, apple)}
            </kbd>
          ))}
        </Fragment>
      ))}
    </span>
  );
}
