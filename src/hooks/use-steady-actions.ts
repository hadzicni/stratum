import { useLayoutEffect, useState } from "react";

// The arguments are those of each function, which only `any` lets through.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Actions = Record<string, (...args: any[]) => void>;

function createSteady<T extends Actions>(actions: T) {
  let latest = actions;
  return {
    steady: Object.fromEntries(
      Object.keys(actions).map((name) => [
        name,
        (...args: unknown[]) => latest[name](...args),
      ]),
    ) as T,
    update: (actions: T) => {
      latest = actions;
    },
  };
}

/**
 * Returns functions that stay the same and call the ones of the last render. What is
 * wrapped in `memo()` and only gets these does not render again because of them.
 */
export function useSteadyActions<T extends Actions>(actions: T): T {
  const [{ steady, update }] = useState(() => createSteady(actions));
  useLayoutEffect(() => update(actions));
  return steady;
}
