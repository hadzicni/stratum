/**
 * Counts how often someone does something, in the memory of the server. That is enough
 * for what only costs time. What protects an account is counted in the database.
 */
export function createRateLimit(max: number, windowMs: number) {
  let counts = new Map<string, number>();
  let end = 0;
  return (id: string, now = Date.now()): boolean => {
    if (now >= end) {
      counts = new Map();
      end = now + windowMs;
    }
    const count = (counts.get(id) ?? 0) + 1;
    counts.set(id, count);
    return count <= max;
  };
}
