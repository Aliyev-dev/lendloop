import type { McpAuthOptions } from "@clerk/mcp-tools/next";

const resourceUrl = process.env.MCP_RESOURCE_URL;
if (!resourceUrl) throw new Error("MCP_RESOURCE_URL is not set");

/**
 * Shared by the MCP route and its metadata route. A token is accepted only when
 * Clerk issued it for exactly this URL, so one made for another app is useless.
 */
export const mcpAuthOptions = {
  resourceUrl,
  requiredScopes: ["profile"],
  // Off: usage reports would send each user's activity to one more place.
  reporting: false,
} satisfies McpAuthOptions;
