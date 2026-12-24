import { stripVTControlCharacters } from "node:util";

// Next.js prints these lines before it loads any code of the app, and has no option for it.
// `register()` says what matters of it.
const START_LINES =
  /^(▲ Next\.js |- (Local|Network|Environments): |✓ (Ready in|Running next\.config\S* took) )/;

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
