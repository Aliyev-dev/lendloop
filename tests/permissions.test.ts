import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { day, requestLoan, setup } from "./helpers";

// Keeps scheduled notifications from firing in the background.
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const edit = {
  name: "Hijacked",
  category: "other" as const,
  condition: "worn" as const,
  description: "",
};

describe("signed out", () => {
  test("sees only name and category", async () => {
    const s = await setup();
    expect(await s.t.query(api.tools.listPublic, {})).toEqual([
      { _id: s.toolId, name: "Cordless drill", category: "power tools" },
    ]);
  });

  test("is rejected everywhere else", async () => {
    const s = await setup();
    const loanId = await requestLoan(s);
    const { t, toolId } = s;
    const calls = [
      () => t.query(api.tools.list, {}),
      () => t.query(api.tools.mine, {}),
      () => t.mutation(api.tools.create, edit),
      () => t.mutation(api.tools.update, { toolId, ...edit }),
      () => t.mutation(api.tools.remove, { toolId }),
      () => t.query(api.loans.myRequests, {}),
      () => t.query(api.loans.incoming, {}),
      () => t.query(api.loans.adminAll, {}),
      () =>
        t.mutation(api.loans.request, {
          toolId,
          startDate: day(5),
          endDate: day(6),
        }),
      () => t.mutation(api.loans.approve, { loanId }),
      () => t.mutation(api.loans.decline, { loanId }),
      () => t.mutation(api.loans.markReturned, { loanId }),
      () => t.query(api.users.adminList, {}),
      () => t.query(api.automation.adminWorkflowErrors, {}),
      () => t.mutation(api.users.store, {}),
    ];
    for (const call of calls) await expect(call()).rejects.toThrow(/sign in/);
  });
});

describe("another user", () => {
  test("cannot edit or delete someone else's tool", async () => {
    const { stranger, toolId } = await setup();
    await expect(
      stranger.mutation(api.tools.update, { toolId, ...edit }),
    ).rejects.toThrow("Tool not found.");
    await expect(
      stranger.mutation(api.tools.remove, { toolId }),
    ).rejects.toThrow("Tool not found.");
  });

  test("gets the same error for a deleted id as for someone else's id", async () => {
    const { t, lender, stranger, toolId } = await setup();
    await lender.mutation(api.tools.remove, { toolId });
    expect(await t.run((ctx) => ctx.db.get(toolId))).toBeNull();
    await expect(
      stranger.mutation(api.tools.remove, { toolId }),
    ).rejects.toThrow("Tool not found.");
  });

  test("cannot decide a request; neither can the borrower", async () => {
    const s = await setup();
    const loanId = await requestLoan(s);
    for (const who of [s.stranger, s.borrower]) {
      for (const fn of [
        api.loans.approve,
        api.loans.decline,
        api.loans.markReturned,
      ]) {
        await expect(who.mutation(fn, { loanId })).rejects.toThrow(
          "Request not found.",
        );
      }
    }
  });

  test("does not see other people's loans", async () => {
    const s = await setup();
    await requestLoan(s);
    expect(await s.stranger.query(api.loans.myRequests, {})).toEqual([]);
    expect(await s.stranger.query(api.loans.incoming, {})).toEqual([]);
  });

  test("cannot use admin functions", async () => {
    const { t, stranger } = await setup();
    const [user] = await t.run((ctx) => ctx.db.query("users").take(1));
    const calls = [
      () => stranger.query(api.loans.adminAll, {}),
      () => stranger.query(api.users.adminList, {}),
      () => stranger.query(api.automation.adminWorkflowErrors, {}),
      () =>
        stranger.mutation(api.users.setTrustedLender, {
          userId: user._id,
          trusted: true,
        }),
    ];
    for (const call of calls) await expect(call()).rejects.toThrow("Admins only.");
  });

  test("never receives anyone's email in list or loan data", async () => {
    const s = await setup();
    await requestLoan(s);
    const seen = JSON.stringify([
      await s.borrower.query(api.tools.list, {}),
      await s.borrower.query(api.loans.myRequests, {}),
      await s.lender.query(api.loans.incoming, {}),
    ]);
    expect(seen).not.toContain("@example.com");
  });
});

describe("admin", () => {
  test("removes any listing, even on loan, and the history survives", async () => {
    const s = await setup();
    const loanId = await requestLoan(s);
    await s.lender.mutation(api.loans.approve, { loanId });
    await expect(
      s.lender.mutation(api.tools.remove, { toolId: s.toolId }),
    ).rejects.toThrow("approved loan");
    await s.admin.mutation(api.tools.remove, { toolId: s.toolId });
    const [loan] = await s.admin.query(api.loans.adminAll, {});
    expect(loan).toMatchObject({
      toolName: "Cordless drill",
      status: "approved",
    });
  });

  test("marks a trusted lender, and signing in again keeps role and badge", async () => {
    const { admin, lender } = await setup();
    const users = await admin.query(api.users.adminList, {});
    const lena = users.find((user) => user.name === "Lena")!;
    await admin.mutation(api.users.setTrustedLender, {
      userId: lena._id,
      trusted: true,
    });
    await lender.mutation(api.users.store, {});
    await admin.mutation(api.users.store, {});
    expect(await lender.query(api.users.me, {})).toMatchObject({
      role: "user",
      trustedLender: true,
    });
    expect(await admin.query(api.users.me, {})).toMatchObject({ role: "admin" });
  });
});
