import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { requireAdmin, requireUser } from "./lib/auth";
import { isIsoDate, todayUtc } from "./lib/dates";
import { overlapsApprovedLoan, toLoanView } from "./lib/loans";
import { queueRequestNotification } from "./notifications";

const LIST_LIMIT = 200;

/** Loads a loan the caller lends out. Same error for missing and not yours. */
async function requireLoanAsLender(ctx: MutationCtx, loanId: Id<"loans">) {
  const me = await requireUser(ctx);
  const loan = await ctx.db.get(loanId);
  if (!loan || loan.ownerId !== me._id) {
    throw new ConvexError("Request not found.");
  }
  return loan;
}

/** All the borrowing rules, in one place for the UI and the MCP connector. */
export async function createRequest(
  ctx: MutationCtx,
  me: Doc<"users">,
  {
    toolId,
    startDate,
    endDate,
  }: { toolId: Id<"tools">; startDate: string; endDate: string },
) {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    throw new ConvexError("Choose valid dates.");
  }
  if (startDate < todayUtc()) {
    throw new ConvexError("The start date cannot be in the past.");
  }
  if (endDate < startDate) {
    throw new ConvexError("The end date must be on or after the start date.");
  }

  const tool = await ctx.db.get(toolId);
  if (!tool) throw new ConvexError("Tool not found.");
  if (tool.ownerId === me._id) {
    throw new ConvexError("You cannot borrow your own tool.");
  }

  const pending = await ctx.db
    .query("loans")
    .withIndex("by_tool", (q) => q.eq("toolId", toolId).eq("status", "pending"))
    .collect();
  if (pending.some((loan) => loan.borrowerId === me._id)) {
    throw new ConvexError("You already have a pending request for this tool.");
  }
  if (await overlapsApprovedLoan(ctx, toolId, startDate, endDate)) {
    throw new ConvexError("This tool is already booked for those dates. Choose other dates.");
  }

  const loanId = await ctx.db.insert("loans", {
    toolId,
    toolName: tool.name,
    ownerId: tool.ownerId,
    borrowerId: me._id,
    startDate,
    endDate,
    status: "pending",
  });
  await queueRequestNotification(ctx, loanId);
  return loanId;
}

export const request = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  handler: async (ctx, args) =>
    await createRequest(ctx, await requireUser(ctx), args),
});

export const approve = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const loan = await requireLoanAsLender(ctx, loanId);
    if (loan.status !== "pending") {
      throw new ConvexError("This request was already decided.");
    }
    if (loan.endDate < todayUtc()) {
      throw new ConvexError("The requested dates have already passed.");
    }
    // Checked again here: two requests for the same dates can both be pending.
    if (
      await overlapsApprovedLoan(ctx, loan.toolId, loan.startDate, loan.endDate)
    ) {
      throw new ConvexError("You already approved a loan for those dates.");
    }
    await ctx.db.patch(loanId, { status: "approved", decidedAt: Date.now() });
    await queueRequestNotification(ctx, loanId);
  },
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const loan = await requireLoanAsLender(ctx, loanId);
    if (loan.status !== "pending") {
      throw new ConvexError("This request was already decided.");
    }
    await ctx.db.patch(loanId, { status: "declined", decidedAt: Date.now() });
    await queueRequestNotification(ctx, loanId);
  },
});

/** The lender confirms the return, because they are the one who gets it back. */
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const loan = await requireLoanAsLender(ctx, loanId);
    if (loan.status !== "approved") {
      throw new ConvexError("Only an approved loan can be marked returned.");
    }
    await ctx.db.patch(loanId, { status: "returned", returnedAt: Date.now() });
    await queueRequestNotification(ctx, loanId);
  },
});

export async function requestsBy(ctx: QueryCtx, me: Doc<"users">) {
  const loans = await ctx.db
    .query("loans")
    .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
    .order("desc")
    .take(LIST_LIMIT);
  return await Promise.all(loans.map((loan) => toLoanView(ctx, loan)));
}

export const myRequests = query({
  args: {},
  handler: async (ctx) => await requestsBy(ctx, await requireUser(ctx)),
});

export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .order("desc")
      .take(LIST_LIMIT);
    return await Promise.all(loans.map((loan) => toLoanView(ctx, loan)));
  },
});

export const adminAll = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const loans = await ctx.db.query("loans").order("desc").take(LIST_LIMIT);
    return await Promise.all(loans.map((loan) => toLoanView(ctx, loan)));
  },
});
