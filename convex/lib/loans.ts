import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { todayUtc } from "./dates";

type Ctx = QueryCtx | MutationCtx;

async function approvedLoans(ctx: Ctx, toolId: Id<"tools">) {
  return await ctx.db
    .query("loans")
    .withIndex("by_tool", (q) => q.eq("toolId", toolId).eq("status", "approved"))
    .collect();
}

/** The approved loan that currently has the tool out, if there is one. */
export async function currentLoan(ctx: Ctx, toolId: Id<"tools">) {
  const today = todayUtc();
  const loans = await approvedLoans(ctx, toolId);
  return loans.find((loan) => loan.startDate <= today) ?? null;
}

/** Any approved loan that has not been returned yet, started or not. */
export async function hasApprovedLoan(ctx: Ctx, toolId: Id<"tools">) {
  return (await approvedLoans(ctx, toolId)).length > 0;
}

export async function overlapsApprovedLoan(
  ctx: Ctx,
  toolId: Id<"tools">,
  startDate: string,
  endDate: string,
): Promise<boolean> {
  const today = todayUtc();
  const loans = await approvedLoans(ctx, toolId);
  return loans.some((loan) => {
    // An overdue tool is still out, so it blocks dates up to and including today.
    const blockedUntil = loan.endDate < today ? today : loan.endDate;
    return startDate <= blockedUntil && endDate >= loan.startDate;
  });
}

/** What the UI may know about a loan. No emails, no internal error detail. */
export async function toLoanView(ctx: Ctx, loan: Doc<"loans">) {
  const [owner, borrower, events] = await Promise.all([
    ctx.db.get(loan.ownerId),
    ctx.db.get(loan.borrowerId),
    ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
      .order("desc")
      .take(3),
  ]);
  const today = todayUtc();
  return {
    _id: loan._id,
    toolName: loan.toolName,
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    overdue: loan.status === "approved" && loan.endDate < today,
    ownerName: owner?.name ?? "Unknown",
    borrowerName: borrower?.name ?? "Unknown",
    activity: events.map((event) => ({
      _id: event._id,
      kind: event.kind,
      // The key ends with the loan status, or with the date for a reminder.
      about: event.idempotencyKey.split(":")[2],
      status: event.status,
      updatedAt: event.updatedAt,
    })),
  };
}
