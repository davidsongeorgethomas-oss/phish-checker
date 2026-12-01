import { safeUrl, isIpAddress } from "@/lib/analyzer/domains";
import { clientIp, scanLimiter } from "@/lib/server/store";
import { submitScan } from "@/lib/server/urlscan";

/** Block local/private targets: nothing useful to preview and avoids abuse. */
function isPrivateHost(host: string): boolean {
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".")) return true;
  if (!isIpAddress(host)) return false;
  const [a, b] = host.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || host.startsWith("[");
}

export async function POST(req: Request) {
  const { success } = await scanLimiter.limit(clientIp(req));
  if (!success) {
    return Response.json({ error: "You've used all safe previews for now. Please wait 10 minutes." }, { status: 429 });
  }
  let url: unknown;
  try {
    url = ((await req.json()) as { url?: unknown }).url;
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  const u = typeof url === "string" && url.length < 2048 ? safeUrl(url) : null;
  if (!u || isPrivateHost(u.hostname)) {
    return Response.json({ error: "That link can't be previewed." }, { status: 400 });
  }
  const out = await submitScan(u.toString());
  if ("error" in out) return Response.json({ error: out.error }, { status: out.status });
  return Response.json({ id: out.uuid });
}
