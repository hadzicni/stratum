/** Reads from the address which page of a long list is shown, starting at 1. */
export function parsePageNumber(value: string | string[] | undefined): number {
  const number = Number(value);
  // PostgreSQL has no place for much more, and no list is that long.
  return Number.isInteger(number) && number > 0 ? Math.min(number, 1e6) : 1;
}
