import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { sign } from "../convex/lib/signing";
import {
  day,
  overdueLoan,
  requestLoan,
  SECRET,
  setup,
  type Setup,
} from "./helpers";

const WEBHOOK = "https://n8n.test/webhook/lendloop";
const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Signs the way n8n does: Node's createHmac, not our own code. */
const nodeSign = (secret: string, timestamp: string, body: string) =>
  "sha256=" +
  createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");

function call(
  s: Setup,
  path: string,
  body?: unknown,
  overrides: { secret?: string; timestamp?: number; sentBody?: string } = {},
) {
  const raw = body === undefined ? "" : JSON.stringify(body);
  const timestamp = String(overrides.timestamp ?? nowSeconds());
  return s.t.fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "x-lendloop-timestamp": timestamp,
      "x-lendloop-signature": nodeSign(
        overrides.secret ?? SECRET,
        timestamp,
        raw,
      ),
    },
    ...(body === undefined ? {} : { body: overrides.sentBody ?? raw }),
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("N8N_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("N8N_REQUEST_WEBHOOK_URL", WEBHOOK);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("signatures", () => {
  test("Convex and Node produce the same signature, including non-ASCII", async () => {
    for (const body of ["", '{"a":1}', '{"name":"Əli’s şüşə kəsən"}']) {
      expect(await sign(SECRET, "1700000000", body)).toBe(
        nodeSign(SECRET, "1700000000", body),
      );
    }
  });

  test("rejects unsigned, wrong secret, stale, future and tampered requests", async () => {
    const s = await setup();
    const body = { loanId: "x", reminderDate: day(0), status: "sent" };
    const responses = [
      await s.t.fetch("/n8n/overdue-loans", { method: "GET" }),
      await call(s, "/n8n/overdue-loans", undefined, { secret: "wrong" }),
      await call(s, "/n8n/overdue-loans", undefined, {
        timestamp: nowSeconds() - 301,
      }),
      await call(s, "/n8n/overdue-loans", undefined, {
        timestamp: nowSeconds() + 400,
      }),
      await call(s, "/n8n/reminders", body, {
        sentBody: JSON.stringify({ ...body, status: "failed" }),
      }),
    ];
    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "unauthorized" });
    }
  });

  test("fails closed when the secret is not configured", async () => {
    const s = await setup();
    vi.stubEnv("N8N_WEBHOOK_SECRET", "");
    const response = await call(s, "/n8n/overdue-loans", undefined, {
      secret: "x",
    });
    expect(response.status).toBe(401);
  });
});

describe("overdue reminders", () => {
  test("exposes only what a reminder needs", async () => {
    const s = await setup();
    const loanId = await overdueLoan(s, 2);
    const response = await call(s, "/n8n/overdue-loans");
    expect(await response.json()).toEqual({
      reminderDate: day(0),
      loans: [
        {
          loanId,
          toolName: "Cordless drill",
          endDate: day(-2),
          daysOverdue: 2,
          borrower: { name: "Boris", email: "boris@example.com" },
        },
      ],
    });
  });

  test("retries do not duplicate, and sent is never overwritten", async () => {
    const s = await setup();
    const loanId = await overdueLoan(s);
    const report = async (status: string) =>
      (
        await call(s, "/n8n/reminders", { loanId, reminderDate: day(0), status })
      ).json();
    const dueCount = async () =>
      (await (await call(s, "/n8n/overdue-loans")).json()).loans.length;

    expect(await report("failed")).toEqual({ result: "recorded" });
    expect(await dueCount()).toBe(1); // failed ones are picked up again
    expect(await report("sent")).toEqual({ result: "recorded" });
    expect(await report("sent")).toEqual({ result: "duplicate" });
    expect(await report("failed")).toEqual({ result: "duplicate" });
    expect(await dueCount()).toBe(0);

    const rows = await s.t.run((ctx) =>
      ctx.db
        .query("automationEvents")
        .withIndex("by_key", (q) =>
          q.eq("idempotencyKey", `reminder:${loanId}:${day(0)}`),
        )
        .collect(),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "sent", attempts: 2 });

    vi.setSystemTime(Date.now() + 86_400_000);
    expect(await dueCount()).toBe(1); // tomorrow is a new reminder
  });

  test("rejects malformed bodies and unknown loans", async () => {
    const s = await setup();
    const loanId = await overdueLoan(s);
    const good = { loanId, reminderDate: day(0), status: "sent" };
    for (const bad of [
      [],
      { ...good, status: "maybe" },
      { ...good, reminderDate: "today" },
      { ...good, loanId: 5 },
    ]) {
      expect((await call(s, "/n8n/reminders", bad)).status).toBe(400);
    }
    // An id from another table must not be accepted as a loan id.
    const unknown = await call(s, "/n8n/reminders", { ...good, loanId: s.toolId });
    expect(unknown.status).toBe(404);
  });

  test("a workflow error is stored once per execution", async () => {
    const s = await setup();
    const error = { executionId: "42", workflowName: "Overdue", message: "boom" };
    await call(s, "/n8n/workflow-errors", error);
    await call(s, "/n8n/workflow-errors", error);
    const errors = await s.admin.query(api.automation.adminWorkflowErrors, {});
    expect(errors).toHaveLength(1);
  });
});

describe("request notifications", () => {
  const flush = (s: Setup) =>
    s.t.finishAllScheduledFunctions(() => vi.runAllTimers());

  test("signed, minimal, sent to the lender and then to the borrower", async () => {
    const s = await setup();
    const fetchMock = vi.fn<
      (url: string, init: RequestInit) => Promise<Response>
    >(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    const loanId = await requestLoan(s);
    await flush(s);
    await s.lender.mutation(api.loans.approve, { loanId });
    await flush(s);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0];
    const body = init.body as string;
    const headers = init.headers as Record<string, string>;
    expect(url).toBe(WEBHOOK);
    expect(headers["x-lendloop-signature"]).toBe(
      nodeSign(SECRET, headers["x-lendloop-timestamp"], body),
    );
    expect(JSON.parse(body)).toEqual({
      eventId: `notify:${loanId}:pending`,
      event: "loan.requested",
      toolName: "Cordless drill",
      startDate: day(0),
      endDate: day(2),
      counterpartName: "Boris",
      recipient: { name: "Lena", email: "lena@example.com" },
    });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toMatchObject({
      event: "loan.approved",
      counterpartName: "Lena",
      recipient: { email: "boris@example.com" },
    });
    const [loan] = await s.borrower.query(api.loans.myRequests, {});
    expect(loan.activity.map((event) => event.status)).toEqual(["sent", "sent"]);
  });

  test("gives up after 4 attempts and leaves a visible failure", async () => {
    const s = await setup();
    const fetchMock = vi.fn(async () => new Response("", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    await requestLoan(s);
    await flush(s);

    expect(fetchMock).toHaveBeenCalledTimes(4);
    const events = await s.t.run((ctx) =>
      ctx.db.query("automationEvents").collect(),
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      status: "failed",
      attempts: 4,
      detail: "n8n answered HTTP 500",
    });
  });

  test("a late failure cannot overwrite sent", async () => {
    const s = await setup();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    await requestLoan(s);
    await flush(s);
    const [event] = await s.t.run((ctx) =>
      ctx.db.query("automationEvents").collect(),
    );
    await s.t.mutation(internal.notifications.recordAttempt, {
      eventId: event._id,
      attempt: 2,
      status: "failed",
    });
    const after = await s.t.run((ctx) => ctx.db.get(event._id));
    expect(after?.status).toBe("sent");
  });
});
