import { bearerMatches, defaultRefreshDeps, runRefresh } from "@/server/readme-refresh";

// One account's GitHub fetch can take minutes.
export const maxDuration = 300;

/** Called by the nightly workflow. Anything but a valid bearer gets a bare 404, as if absent. */
export async function POST(request: Request) {
  if (!bearerMatches(request.headers.get("authorization"), process.env.REFRESH_SECRET)) {
    return new Response(null, { status: 404 });
  }
  return Response.json(await runRefresh(defaultRefreshDeps));
}
