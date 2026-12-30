import { owner } from "@/lib/server/owner-routes";

export async function GET(
  req: Request,
  ctx: RouteContext<"/api/garmin/activities/[id]">,
) {
  return owner.activity(req, (await ctx.params).id);
}
