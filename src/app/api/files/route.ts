import { addFile } from "@/db/files/files";
import { getUser } from "@/lib/auth/session";
import {
  FILE_NAME_HEADER,
  formatSize,
  MAX_ACCOUNT_BYTES,
  MAX_FILE_BYTES,
  parseFileName,
} from "@/lib/files/files";

/** Stores one file for a page. Its body is the file, and its name is in a header. */
export async function POST(request: Request): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "You are signed out." }, { status: 401 });
  }
  // Other sites cannot send this header without being asked for permission.
  const name = parseFileName(request.headers.get(FILE_NAME_HEADER));
  if (!name) {
    return Response.json({ error: "Invalid name." }, { status: 400 });
  }
  const size = Number(request.headers.get("content-length"));
  if (!(size > 0 && size <= MAX_FILE_BYTES)) {
    return Response.json({ error: "Invalid size." }, { status: 413 });
  }
  const data = new Uint8Array(await request.arrayBuffer());
  if (data.length === 0 || data.length > MAX_FILE_BYTES) {
    return Response.json({ error: "Invalid size." }, { status: 413 });
  }
  const file = await addFile(user.id, { name, data });
  return file
    ? Response.json(file, { status: 201 })
    : Response.json(
        {
          error: `Your account has no room left for it. All files together can take up to ${formatSize(MAX_ACCOUNT_BYTES)}.`,
        },
        { status: 507 },
      );
}
