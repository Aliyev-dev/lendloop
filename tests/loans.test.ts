import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { day, overdueLoan, requestLoan, setup } from "./helpers";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test("pending -> approved -> returned, and no step can repeat", async () => {
  const s = await setup();
  const loanId = await requestLoan(s);
  const available = async () =>
    (await s.borrower.query(api.tools.list, {}))[0].available;

  expect(await available()).toBe(true);
  await expect(
    s.lender.mutation(api.loans.markReturned, { loanId }),
  ).rejects.toThrow("Only an approved loan");
  await s.lender.mutation(api.loans.approve, { loanId });
  expect(await available()).toBe(false);
  await expect(
    s.lender.mutation(api.loans.decline, { loanId }),
  ).rejects.toThrow("already decided");
  await s.lender.mutation(api.loans.markReturned, { loanId });
  expect(await available()).toBe(true);
  await expect(
    s.lender.mutation(api.loans.markReturned, { loanId }),
  ).rejects.toThrow("Only an approved loan");
});

test("rejects bad dates, own tool and a second pending request", async () => {
  const s = await setup();
  await expect(requestLoan(s, -1, 2)).rejects.toThrow("in the past");
  await expect(requestLoan(s, 3, 2)).rejects.toThrow("on or after");
  await expect(
    s.borrower.mutation(api.loans.request, {
      toolId: s.toolId,
      startDate: "2099-02-30",
      endDate: "2099-03-02",
    }),
  ).rejects.toThrow("valid dates");
  await expect(
    s.lender.mutation(api.loans.request, {
      toolId: s.toolId,
      startDate: day(0),
      endDate: day(1),
    }),
  ).rejects.toThrow("your own tool");
  await requestLoan(s);
  await expect(requestLoan(s, 10, 12)).rejects.toThrow("pending request");
});

test("two pending requests for the same dates cannot both be approved", async () => {
  const s = await setup();
  const first = await requestLoan(s, 1, 3);
  const second = await s.stranger.mutation(api.loans.request, {
    toolId: s.toolId,
    startDate: day(3),
    endDate: day(5),
  });
  await s.lender.mutation(api.loans.approve, { loanId: first });
  await expect(
    s.lender.mutation(api.loans.approve, { loanId: second }),
  ).rejects.toThrow("already approved");
  // Non-overlapping dates are still open.
  await s.admin.mutation(api.loans.request, {
    toolId: s.toolId,
    startDate: day(4),
    endDate: day(5),
  });
});

test("an overdue tool cannot be booked for today", async () => {
  const s = await setup();
  await overdueLoan(s);
  await expect(
    s.stranger.mutation(api.loans.request, {
      toolId: s.toolId,
      startDate: day(0),
      endDate: day(1),
    }),
  ).rejects.toThrow("already booked");
  const [loan] = await s.borrower.query(api.loans.myRequests, {});
  expect(loan.overdue).toBe(true);
});

test("deleting a tool declines its pending requests", async () => {
  const s = await setup();
  await requestLoan(s);
  await s.lender.mutation(api.tools.remove, { toolId: s.toolId });
  const [loan] = await s.borrower.query(api.loans.myRequests, {});
  expect(loan).toMatchObject({ status: "declined", toolName: "Cordless drill" });
});

test("validates tool text on the server", async () => {
  const { lender } = await setup();
  const base = { category: "other" as const, condition: "new" as const };
  await expect(
    lender.mutation(api.tools.create, { ...base, name: " x ", description: "" }),
  ).rejects.toThrow("2 to 80");
  await expect(
    lender.mutation(api.tools.create, {
      ...base,
      name: "Tent",
      description: "a".repeat(501),
    }),
  ).rejects.toThrow("500");
});
