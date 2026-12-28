/** A statement takes 65,535 values at most. */
const ROWS_AT_ONCE = 1000;

/** Splits what to insert into parts that fit into one statement each. */
export const inParts = <T>(rows: T[]): T[][] =>
  Array.from({ length: Math.ceil(rows.length / ROWS_AT_ONCE) }, (_, index) =>
    rows.slice(index * ROWS_AT_ONCE, (index + 1) * ROWS_AT_ONCE),
  );
