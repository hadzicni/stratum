/** Sent to the window to search in the page that is open. */
export const FIND = "findinpage";

export const openFind = () => window.dispatchEvent(new Event(FIND));
