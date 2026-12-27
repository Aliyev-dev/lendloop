import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { requireUser } from "./lib/auth";
import { currentLoan, hasApprovedLoan } from "./lib/loans";
import { queueRequestNotification } from "./notifications";
import { categoryValidator, conditionValidator, type Category } from "./validators";

const LIST_LIMIT = 200;

const toolFields = {
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
};

function cleanText(input: { name: string; description: string }) {
  const name = input.name.trim();
  const description = input.description.trim();
  if (name.length < 2 || name.length > 80) {
    throw new ConvexError("Name must be 2 to 80 characters.");
  }
  if (description.length > 500) {
    throw new ConvexError("Description must be 500 characters or fewer.");
  }
  return { name, description };
}

/**
 * "Missing" and "not yours" give the same error on purpose: otherwise a caller
 * could probe ids and learn which ones exist.
 */
async function requireOwnTool(
  ctx: MutationCtx,
  toolId: Id<"tools">,
  user: Doc<"users">,
) {
  const tool = await ctx.db.get(toolId);
  if (!tool || tool.ownerId !== user._id) {
    throw new ConvexError("Tool not found.");
  }
  return tool;
}

/** The only function that works signed out. Returns name and category only. */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db.query("tools").order("desc").take(LIST_LIMIT);
    return tools.map(({ _id, name, category }) => ({ _id, name, category }));
  },
});

/** Every tool, as a signed-in user may see it. Shared by the UI and the MCP connector. */
export async function listToolsFor(
  ctx: QueryCtx,
  me: Doc<"users">,
  category?: Category,
) {
  const tools = category
    ? await ctx.db
        .query("tools")
        .withIndex("by_category", (q) => q.eq("category", category))
        .order("desc")
        .take(LIST_LIMIT)
    : await ctx.db.query("tools").order("desc").take(LIST_LIMIT);

  return await Promise.all(
    tools.map(async (tool) => {
      const [owner, loan] = await Promise.all([
        ctx.db.get(tool.ownerId),
        currentLoan(ctx, tool._id),
      ]);
      return {
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        ownerName: owner?.name ?? "Unknown",
        ownerTrusted: owner?.trustedLender ?? false,
        isMine: tool.ownerId === me._id,
        available: loan === null,
      };
    }),
  );
}

export const list = query({
  args: { category: v.optional(categoryValidator) },
  handler: async (ctx, { category }) =>
    await listToolsFor(ctx, await requireUser(ctx), category),
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .order("desc")
      .take(LIST_LIMIT);
    return await Promise.all(
      tools.map(async (tool) => ({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        available: (await currentLoan(ctx, tool._id)) === null,
      })),
    );
  },
});

export const create = mutation({
  args: toolFields,
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    return await ctx.db.insert("tools", {
      ownerId: me._id,
      category: args.category,
      condition: args.condition,
      ...cleanText(args),
    });
  },
});

export const update = mutation({
  args: { toolId: v.id("tools"), ...toolFields },
  handler: async (ctx, { toolId, ...args }) => {
    const me = await requireUser(ctx);
    await requireOwnTool(ctx, toolId, me);
    await ctx.db.patch(toolId, {
      category: args.category,
      condition: args.condition,
      ...cleanText(args),
    });
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const me = await requireUser(ctx);
    if (me.role === "admin") {
      // Moderation: an admin may remove any listing, even one that is on loan.
      // The loan row keeps its toolName, so the return can still be tracked.
      if (!(await ctx.db.get(toolId))) throw new ConvexError("Tool not found.");
    } else {
      await requireOwnTool(ctx, toolId, me);
      if (await hasApprovedLoan(ctx, toolId)) {
        throw new ConvexError(
          "This tool has an approved loan. Mark it returned first.",
        );
      }
    }

    const pending = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", toolId).eq("status", "pending"))
      .collect();
    for (const loan of pending) {
      await ctx.db.patch(loan._id, {
        status: "declined",
        decidedAt: Date.now(),
      });
      await queueRequestNotification(ctx, loan._id);
    }
    await ctx.db.delete(toolId);
  },
});
