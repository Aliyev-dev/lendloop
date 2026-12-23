import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
  type MutationCtx,
} from "./_generated/server";
import { signedHeaders } from "./lib/signing";
import { eventStatusValidator, loanStatusValidator } from "./validators";

// Waits before attempts 2, 3 and 4. After that the event stays "failed" and is
// visible on the loan card and the admin page.
const RETRY_DELAYS_MS = [30_000, 2 * 60_000, 10 * 60_000];
const REQUEST_TIMEOUT_MS = 15_000;

const EVENT_NAMES = {
  pending: "loan.requested",
  approved: "loan.approved",
  declined: "loan.declined",
  returned: "loan.returned",
} as const;

/**
 * Records that the loan's current status needs a notification and schedules it.
 * Mutations cannot call fetch, and the scheduler only fires if this mutation
 * commits, so a rolled back change never notifies anyone.
 */
export async function queueRequestNotification(
  ctx: MutationCtx,
  loanId: Id<"loans">,
) {
  const loan = await ctx.db.get(loanId);
  if (!loan) return;
  // A loan enters each status at most once, so this key is unique per change.
  const idempotencyKey = `notify:${loanId}:${loan.status}`;
  const existing = await ctx.db
    .query("automationEvents")
    .withIndex("by_key", (q) => q.eq("idempotencyKey", idempotencyKey))
    .unique();
  if (existing) return;

  const eventId = await ctx.db.insert("automationEvents", {
    loanId,
    kind: "notification",
    idempotencyKey,
    status: "pending",
    attempts: 0,
    updatedAt: Date.now(),
  });
  await ctx.scheduler.runAfter(0, internal.notifications.deliver, {
    eventId,
    loanStatus: loan.status,
    attempt: 1,
  });
}

/** Builds the smallest payload that still lets n8n write the message. */
export const buildPayload = internalQuery({
  args: { eventId: v.id("automationEvents"), loanStatus: loanStatusValidator },
  handler: async (ctx, { eventId, loanStatus }) => {
    const event = await ctx.db.get(eventId);
    if (!event || event.status === "sent") return null;
    const loan = await ctx.db.get(event.loanId);
    if (!loan) return null;
    const [owner, borrower] = await Promise.all([
      ctx.db.get(loan.ownerId),
      ctx.db.get(loan.borrowerId),
    ]);
    if (!owner || !borrower) return null;

    // A new request goes to the lender, every later change to the borrower.
    const [recipient, counterpart] =
      loanStatus === "pending" ? [owner, borrower] : [borrower, owner];
    return {
      eventId: event.idempotencyKey,
      event: EVENT_NAMES[loanStatus],
      toolName: loan.toolName,
      startDate: loan.startDate,
      endDate: loan.endDate,
      counterpartName: counterpart.name,
      recipient: { name: recipient.name, email: recipient.email },
    };
  },
});

export const deliver = internalAction({
  args: {
    eventId: v.id("automationEvents"),
    loanStatus: loanStatusValidator,
    attempt: v.number(),
  },
  handler: async (ctx, { eventId, loanStatus, attempt }) => {
    const payload = await ctx.runQuery(internal.notifications.buildPayload, {
      eventId,
      loanStatus,
    });
    if (!payload) return;

    const error = await postToN8n(JSON.stringify(payload));
    if (error === null) {
      await ctx.runMutation(internal.notifications.recordAttempt, {
        eventId,
        attempt,
        status: "sent",
      });
      return;
    }

    console.error(`Notification attempt ${attempt} failed: ${error}`);
    const delay = RETRY_DELAYS_MS[attempt - 1];
    await ctx.runMutation(internal.notifications.recordAttempt, {
      eventId,
      attempt,
      status: delay === undefined ? "failed" : "pending",
      detail: error,
    });
    if (delay !== undefined) {
      await ctx.scheduler.runAfter(delay, internal.notifications.deliver, {
        eventId,
        loanStatus,
        attempt: attempt + 1,
      });
    }
  },
});

/** Returns null on success, or a short reason that contains no secrets. */
async function postToN8n(rawBody: string): Promise<string | null> {
  const url = process.env.N8N_REQUEST_WEBHOOK_URL;
  const secret = process.env.N8N_WEBHOOK_SECRET;
  if (!url || !secret) return "n8n webhook is not configured";
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(await signedHeaders(secret, rawBody)),
      },
      body: rawBody,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return response.ok ? null : `n8n answered HTTP ${response.status}`;
  } catch {
    return "n8n could not be reached";
  }
}

export const recordAttempt = internalMutation({
  args: {
    eventId: v.id("automationEvents"),
    attempt: v.number(),
    status: eventStatusValidator,
    detail: v.optional(v.string()),
  },
  handler: async (ctx, { eventId, attempt, status, detail }) => {
    const event = await ctx.db.get(eventId);
    if (!event || event.status === "sent") return; // "sent" is final
    await ctx.db.patch(eventId, {
      status,
      attempts: attempt,
      detail,
      updatedAt: Date.now(),
    });
  },
});
