import { signedHeaders } from "@/convex/lib/signing";

/** A message that is safe to show, such as "This tool is already booked". */
export class LendLoopError extends Error {}

/**
 * Runs one action in Convex for a user whose OAuth token is already verified.
 * The body is signed, so nobody can call Convex directly and claim a user id.
 */
export async function callLendLoop<Result>(
  userId: string,
  action: "search_tools" | "request_tool" | "my_requests",
  args: Record<string, unknown> = {},
): Promise<Result> {
  const secret = process.env.MCP_BRIDGE_SECRET;
  const cloudUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!secret || !cloudUrl) throw new Error("The MCP bridge is not configured");
  // HTTP routes live on .convex.site, queries and mutations on .convex.cloud.
  const siteUrl =
    process.env.NEXT_PUBLIC_CONVEX_SITE_URL ??
    cloudUrl.replace(/\.convex\.cloud$/, ".convex.site");

  const rawBody = JSON.stringify({ ...args, action, userId });
  const response = await fetch(`${siteUrl}/mcp-bridge`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(await signedHeaders(secret, rawBody)),
    },
    body: rawBody,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (response.status === 422) {
    const { error } = (await response.json()) as { error: string };
    throw new LendLoopError(error);
  }
  if (!response.ok) throw new Error(`MCP bridge answered ${response.status}`);
  return ((await response.json()) as { result: Result }).result;
}
