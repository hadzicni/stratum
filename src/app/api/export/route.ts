import { getExportedData } from "@/db/export";
import { getPicture } from "@/db/picture";
import { getUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { toArchiveResponse } from "@/lib/files/archive-response";
import { createArchive } from "@/lib/markdown/archive";

/** Everything the user has written, as an archive of files. */
export async function GET(): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }
  const [data, picture, { today }] = await Promise.all([
    getExportedData(user.id),
    getPicture(user.id),
    getToday(),
  ]);
  return toArchiveResponse(
    user.id,
    `stratum-${today}.zip`,
    createArchive(data),
    picture ? [["picture.jpg", new Uint8Array(picture)]] : [],
  );
}
