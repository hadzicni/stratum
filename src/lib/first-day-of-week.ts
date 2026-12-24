type WeekInfo = { firstDay: number };
type LocaleWithWeek = Intl.Locale & {
  getWeekInfo?: () => WeekInfo;
  // The older form of the same information.
  weekInfo?: WeekInfo;
};

/** Returns the day a week starts on, from 0 for Sunday to 6 for Saturday. */
export function getFirstDayOfWeek(language: string) {
  const locale: LocaleWithWeek = new Intl.Locale(language);
  const info = locale.getWeekInfo?.() ?? locale.weekInfo;
  // Monday where the browser does not know. Sunday is 7 there.
  return ((info?.firstDay ?? 1) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}
