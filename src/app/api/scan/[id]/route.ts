import { clientIp, pollLimiter } from "@/lib/server/store";
import { getScanResult, UUID_RE } from "@/lib/server/urlscan";

export async function GET(req: Request, ctx: RouteContext<"/api/scan/[id]">) {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return Response.json({ status: "error", error: "Invalid scan id." }, { status: 400 });
  const { success } = await pollLimiter.limit(clientIp(req));
  if (!success) return Response.json({ status: "error", error: "Too many requests." }, { status: 429 });
  const result = await getScanResult(id);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
