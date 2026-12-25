import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const isApple = () => /mac|iphone|ipad/i.test(navigator.userAgent);

/** Whether the keyboard has Cmd instead of Ctrl. Undefined on the server. */
export const useIsApple = () =>
  useSyncExternalStore(subscribe, isApple, () => undefined);
