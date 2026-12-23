import { createInterface } from "node:readline";
import { Writable } from "node:stream";

import { getDb } from "../src/db/index.ts";
import { createAccount } from "../src/lib/auth.ts";

// Echoes typed input unless a password is being entered.
let muted = false;
const output = new Writable({
  write(chunk, _encoding, callback) {
    if (!muted) {
      process.stdout.write(chunk);
    }
    callback();
  },
});
const readline = createInterface({
  input: process.stdin,
  output,
  terminal: process.stdin.isTTY,
});
const lines = readline[Symbol.asyncIterator]();

async function ask(label: string, { hidden = false } = {}): Promise<string> {
  process.stdout.write(label);
  muted = hidden;
  const { value } = await lines.next();
  muted = false;
  if (hidden) {
    process.stdout.write("\n");
  }
  return value ?? "";
}

try {
  const name = (await ask("Name: ")).trim();
  const email = (await ask("Email: ")).trim();
  const password = await ask("Password: ", { hidden: true });
  const repeated = await ask("Repeat password: ", { hidden: true });
  if (!name) {
    throw new Error("Enter a name.");
  }
  if (password !== repeated) {
    throw new Error("The passwords do not match.");
  }
  await createAccount({ name, email, password });
  console.log(`Created the account for ${email}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  readline.close();
  await getDb().$client.end();
}
