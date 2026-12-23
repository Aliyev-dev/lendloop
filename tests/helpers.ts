import { convexTest } from "convex-test";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");

export const SECRET = "test-secret-for-unit-tests-only";

/** Day offset from today, as YYYY-MM-DD in UTC. */
export const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

export async function setup() {
  const t = convexTest(schema, modules);
  const person = async (name: string) => {
    const as = t.withIdentity({
      name,
      email: `${name.toLowerCase()}@example.com`,
      subject: name,
    });
    await as.mutation(api.users.store, {});
    return as;
  };
  const lender = await person("Lena");
  const borrower = await person("Boris");
  const stranger = await person("Sam");
  const admin = await person("Ada");
  await t.mutation(internal.users.setRole, {
    email: "ada@example.com",
    role: "admin",
  });
  const toolId = await lender.mutation(api.tools.create, {
    name: "Cordless drill",
    category: "power tools",
    condition: "good",
    description: "18V, two batteries",
  });
  return { t, lender, borrower, stranger, admin, toolId };
}

export type Setup = Awaited<ReturnType<typeof setup>>;

export const requestLoan = (s: Setup, from = 0, to = 2) =>
  s.borrower.mutation(api.loans.request, {
    toolId: s.toolId,
    startDate: day(from),
    endDate: day(to),
  });

/** An approved loan whose end date was `daysAgo` days ago. */
export async function overdueLoan(s: Setup, daysAgo = 2) {
  const loanId = await requestLoan(s);
  await s.lender.mutation(api.loans.approve, { loanId });
  await s.t.run((ctx) =>
    ctx.db.patch(loanId, {
      startDate: day(-daysAgo - 3),
      endDate: day(-daysAgo),
    }),
  );
  return loanId;
}
