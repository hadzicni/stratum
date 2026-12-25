/** Such as "1 page" or "12,345 pages". */
export const formatCount = (value: number, name: string): string =>
  `${value.toLocaleString("en-US")} ${name}${value === 1 ? "" : "s"}`;
