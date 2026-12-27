import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { createRequest, requestsBy } from "./loans";
import { listToolsFor } from "./tools";
import { categoryValidator } from "./validators";

// What an AI assistant may do for a user: search, ask to borrow, and check its
// own requests. Approving, editing and admin work stay in the app on purpose.
// These are internal: only the signed /mcp-bridge route in http.ts calls them.

const RESULT_LIMIT = 20;

/** `userId` is the Clerk id from an OAuth token that Next.js has verified. */
async function requireClerkUser(
  ctx: QueryCtx | MutationCtx,
  userId: string,
): Promise<Doc<"users">> {
  // Convex builds tokenIdentifier as "issuer|subject" when it verifies a JWT,
  // so this finds the same row that signing in to the website created.
  const tokenIdentifier = `${process.env.CLERK_JWT_ISSUER_DOMAIN}|${userId}`;
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", tokenIdentifier))
    .unique();
  if (!user) {
    throw new ConvexError(
      "No LendLoop account yet. Sign in once on the LendLoop website, then try again.",
    );
  }
  return user;
}

export const searchTools = internalQuery({
  args: {
    userId: v.string(),
    text: v.optional(v.string()),
    category: v.optional(categoryValidator),
    availableOnly: v.boolean(),
  },
  handler: async (ctx, { userId, text, category, availableOnly }) => {
    const me = await requireClerkUser(ctx, userId);
    const words = (text ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (await listToolsFor(ctx, me, category)).filter((tool) => {
      if (availableOnly && !tool.available) return false;
      const haystack = `${tool.name} ${tool.description}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
    return {
      total: matches.length,
      tools: matches.slice(0, RESULT_LIMIT).map(({ _id, ...tool }) => ({
        toolId: _id,
        ...tool,
      })),
    };
  },
});

export const requestTool = internalMutation({
  args: {
    userId: v.string(),
    toolId: v.string(), // written by an AI, so it may not be an id at all
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, { userId, toolId, startDate, endDate }) => {
    const me = await requireClerkUser(ctx, userId);
    const id = ctx.db.normalizeId("tools", toolId);
    if (!id) throw new ConvexError("Tool not found.");
    const requestId = await createRequest(ctx, me, {
      toolId: id,
      startDate,
      endDate,
    });
    return { requestId, status: "pending" as const, startDate, endDate };
  },
});

export const myRequests = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    const me = await requireClerkUser(ctx, userId);
    const loans = await requestsBy(ctx, me);
    return {
      total: loans.length,
      requests: loans.slice(0, RESULT_LIMIT).map((loan) => ({
        requestId: loan._id,
        toolName: loan.toolName,
        ownerName: loan.ownerName,
        startDate: loan.startDate,
        endDate: loan.endDate,
        status: loan.status,
        overdue: loan.overdue,
      })),
    };
  },
});
