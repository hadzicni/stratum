import { getExportedData } from "@/db/export";
import { getPicture } from "@/db/picture";
import { toArchiveResponse } from "@/lib/archive-response";
import { createArchive } from "@/lib/markdown/archive";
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
  return toArchiveResponse(
    user.id,
    `stratum-${today}.zip`,
    createArchive({ ...data, timeZone }),
    picture ? [["picture.jpg", new Uint8Array(picture)]] : [],
  );
}
