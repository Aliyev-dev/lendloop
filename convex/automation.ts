import { v } from "convex/values";
import { internalMutation, internalQuery, query } from "./_generated/server";
import { requireAdmin } from "./lib/auth";
import { daysBetween, todayUtc } from "./lib/dates";

const OVERDUE_LIMIT = 200;

const reminderKey = (loanId: string, date: string) =>
  `reminder:${loanId}:${date}`;

/** Overdue loans that have not had a successful reminder today. */
export const overdueLoans = internalQuery({
  args: {},
  handler: async (ctx) => {
    const today = todayUtc();
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_status_end", (q) =>
        q.eq("status", "approved").lt("endDate", today),
      )
      .take(OVERDUE_LIMIT);

    const due = [];
    for (const loan of loans) {
      const reminder = await ctx.db
        .query("automationEvents")
        .withIndex("by_key", (q) =>
          q.eq("idempotencyKey", reminderKey(loan._id, today)),
        )
        .unique();
      if (reminder?.status === "sent") continue;
      const borrower = await ctx.db.get(loan.borrowerId);
      if (!borrower) continue;
      due.push({
        loanId: loan._id,
        toolName: loan.toolName,
        endDate: loan.endDate,
        daysOverdue: daysBetween(loan.endDate, today),
        borrower: { name: borrower.name, email: borrower.email },
      });
    }
    // n8n echoes reminderDate back, so a run that crosses midnight still
    // writes to the day it was started for.
    return { reminderDate: today, loans: due };
  },
});

export const recordReminder = internalMutation({
  args: {
    loanId: v.string(), // untrusted: comes from an HTTP body
    reminderDate: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const loanId = ctx.db.normalizeId("loans", args.loanId);
    if (!loanId || !(await ctx.db.get(loanId))) return "not_found" as const;

    // Lookup and write happen in one transaction, so two parallel retries
    // cannot both insert a row.
    const idempotencyKey = reminderKey(loanId, args.reminderDate);
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_key", (q) => q.eq("idempotencyKey", idempotencyKey))
      .unique();
    if (existing?.status === "sent") return "duplicate" as const;

    const result = {
      status: args.status,
      detail: args.detail,
      updatedAt: Date.now(),
    };
    if (existing) {
      await ctx.db.patch(existing._id, {
        ...result,
        attempts: existing.attempts + 1,
      });
    } else {
      await ctx.db.insert("automationEvents", {
        loanId,
        kind: "reminder",
        idempotencyKey,
        attempts: 1,
        ...result,
      });
    }
    return "recorded" as const;
  },
});

export const recordWorkflowError = internalMutation({
  args: {
    executionId: v.string(),
    workflowName: v.string(),
    nodeName: v.optional(v.string()),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("workflowErrors")
      .withIndex("by_execution", (q) => q.eq("executionId", args.executionId))
      .unique();
    if (existing) return "duplicate" as const;
    await ctx.db.insert("workflowErrors", { ...args, occurredAt: Date.now() });
    return "recorded" as const;
  },
});

export const adminWorkflowErrors = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("workflowErrors").order("desc").take(20);
  },
});
