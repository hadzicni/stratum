import { strToU8, Zip, ZipDeflate, ZipPassThrough } from "fflate";

import { readFile } from "@/db/files/files";
import type { Archive } from "@/lib/markdown/archive";
import { toAttachment } from "@/lib/markdown/paths";

type Entry = [path: string, content: string | Uint8Array<ArrayBuffer>];

/** Sends an archive while it is written, since its files can take very much together. */
export function toArchiveResponse(
  userId: string,
  name: string,
  { texts, files }: Archive,
  others: Entry[] = [],
): Response {
  async function* getEntries(): AsyncGenerator<Entry> {
    yield* Object.entries(texts);
    yield* others;
    for (const [id, path] of files) {
      const data = await readFile(userId, id);
      // Deleted in the meantime.
      if (data) {
        yield [path, data];
      }
    }
  }
  const pieces = writeArchive(getEntries());
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await pieces.next();
      if (done) {
        controller.close();
      } else {
        controller.enqueue(value);
      }
    },
    async cancel() {
      await pieces.return(undefined);
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": toAttachment(name),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Writes an archive piece by piece, each once the one before has been taken. */
export async function* writeArchive(
  entries: AsyncIterable<Entry>,
): AsyncGenerator<Uint8Array, undefined> {
  const pieces: Uint8Array[] = [];
  const archive = new Zip((error, piece) => {
    if (error) {
      throw error;
    }
    pieces.push(piece);
  });
  for await (const [path, content] of entries) {
    // Images and most other files would not get smaller.
    const entry =
      typeof content === "string"
        ? new ZipDeflate(path)
        : new ZipPassThrough(path);
    archive.add(entry);
    entry.push(typeof content === "string" ? strToU8(content) : content, true);
    yield* pieces.splice(0);
  }
  archive.end();
  yield* pieces.splice(0);
}
