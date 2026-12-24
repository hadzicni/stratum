import { strToU8, zipSync } from "fflate";

import { getExportedData } from "@/db/export";
import { getPicture } from "@/db/picture";
import { createArchive } from "@/lib/markdown/archive";
import { toAttachment } from "@/lib/markdown/paths";
import { getToday } from "@/lib/request-date";
import { getUser } from "@/lib/session";

/** Everything the user has written, as an archive of files. */
export async function GET(): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }
  const [data, picture, { today, timeZone }] = await Promise.all([
    getExportedData(user.id),
    getPicture(user.id),
    getToday(),
  ]);
  const files = Object.entries(createArchive({ ...data, timeZone }));
  const archive = zipSync({
    ...Object.fromEntries(files.map(([path, text]) => [path, strToU8(text)])),
    ...(picture && { "picture.jpg": new Uint8Array(picture) }),
  });
  return new Response(archive, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": toAttachment(`stratum-${today}.zip`),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
