// Does not check the database: restarting the app would not fix an outage there.
export function GET() {
  return Response.json({ status: "ok" });
}
