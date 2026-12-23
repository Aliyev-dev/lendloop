import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction, type ActionCtx } from "./_generated/server";
import { isIsoDate } from "./lib/dates";
import { verify } from "./lib/signing";

const MAX_BODY_CHARS = 10_000;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/** Runs `handler` only when the request carries a valid, fresh signature. */
function signed(
  handler: (ctx: ActionCtx, rawBody: string) => Promise<Response>,
) {
  return httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const result = await verify(
      process.env.N8N_WEBHOOK_SECRET,
      request.headers,
      rawBody,
    );
    if (!result.ok) {
      console.warn(`Rejected n8n request: ${result.reason}`);
      return json(401, { error: "unauthorized" });
    }
    if (rawBody.length > MAX_BODY_CHARS) return json(413, { error: "too large" });
    return await handler(ctx, rawBody);
  });
}

function parseObject(rawBody: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(rawBody);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

const optionalText = (value: unknown, max: number) =>
  isText(value) ? value.slice(0, max) : undefined;

const http = httpRouter();

http.route({
  path: "/n8n/overdue-loans",
  method: "GET",
  handler: signed(async (ctx) =>
    json(200, await ctx.runQuery(internal.automation.overdueLoans, {})),
  ),
});

http.route({
  path: "/n8n/reminders",
  method: "POST",
  handler: signed(async (ctx, rawBody) => {
    const body = parseObject(rawBody);
    if (
      !body ||
      !isText(body.loanId) ||
      !isText(body.reminderDate) ||
      !isIsoDate(body.reminderDate) ||
      (body.status !== "sent" && body.status !== "failed")
    ) {
      return json(400, { error: "invalid body" });
    }
    const result = await ctx.runMutation(internal.automation.recordReminder, {
      loanId: body.loanId,
      reminderDate: body.reminderDate,
      status: body.status,
      detail: optionalText(body.detail, 300),
    });
    return result === "not_found"
      ? json(404, { error: "not found" })
      : json(200, { result });
  }),
});

http.route({
  path: "/n8n/workflow-errors",
  method: "POST",
  handler: signed(async (ctx, rawBody) => {
    const body = parseObject(rawBody);
    if (!body || !isText(body.executionId) || !isText(body.workflowName)) {
      return json(400, { error: "invalid body" });
    }
    const result = await ctx.runMutation(
      internal.automation.recordWorkflowError,
      {
        executionId: body.executionId.slice(0, 100),
        workflowName: body.workflowName.slice(0, 200),
        nodeName: optionalText(body.nodeName, 200),
        message: optionalText(body.message, 500) ?? "Unknown error",
      },
    );
    return json(200, { result });
  }),
});

export default http;
