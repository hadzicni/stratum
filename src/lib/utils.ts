export { cn } from "cn";

/** Whether a finger is used instead of a mouse. */
export const isTouch = () => matchMedia("(pointer: coarse)").matches;
