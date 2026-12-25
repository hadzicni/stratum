/** Whether an address is one of the week, its review, the month or the year. */
export const isCalendar = (pathname: string | undefined): boolean =>
  /^\/(week|month|year)(\/|$)/.test(pathname ?? "");
