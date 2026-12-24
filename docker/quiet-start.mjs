import { stripVTControlCharacters } from "node:util";

// Next.js prints these lines before it loads any code of the app, and has no option for it.
// The address is the one inside of the container, which nobody can open.
const START_LINES =
  /^(▲ Next\.js |- (Local|Network): |✓ (Ready in|Running next\.config\S* took) )/;

const { log } = console;

/** Stays until `installLog()` replaces it. */
console.log = (...values) => {
  const [text] = values;
  if (
    typeof text !== "string" ||
    !START_LINES.test(stripVTControlCharacters(text))
  ) {
    log(...values);
  }
};
