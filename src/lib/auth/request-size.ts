/** Far more than a name, an email and two passwords take. */
export const MAX_AUTH_BYTES = 16_000;

/**
 * Whether to refuse a request before its body is read, which anyone can send. A browser always
 * says how large it is.
 */
export const isTooLarge = ({ headers }: Pick<Request, "headers">): boolean =>
  headers.has("transfer-encoding") ||
  Number(headers.get("content-length") ?? 0) > MAX_AUTH_BYTES;
