import { getScreenshot, UUID_RE } from "@/lib/server/urlscan";

export async function GET(_req: Request, ctx: RouteContext<"/api/scan/[id]/screenshot">) {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return new Response("Invalid id", { status: 400 });
  return getScreenshot(id);
}
