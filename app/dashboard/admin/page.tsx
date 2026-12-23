"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { LoanCard } from "@/components/loan-card";
import { Badge, Empty, ErrorText, Loading, PageHeader } from "@/components/ui";
import { timeAgo } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useNow } from "@/lib/use-now";

export default function AdminPage() {
  const me = useQuery(api.users.me);
  if (me === undefined) return <Loading />;
  // Only avoids a crash screen. The queries below reject non-admins anyway.
  if (me?.role !== "admin") return <Empty>This page is for admins.</Empty>;
  return (
    <>
      <PageHeader title="Admin" />
      <div className="space-y-10">
        <WorkflowErrors />
        <Lenders />
        <AllLoans />
      </div>
    </>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function WorkflowErrors() {
  const errors = useQuery(api.automation.adminWorkflowErrors);
  const now = useNow();
  return (
    <Section title="Failed n8n runs">
      {errors === undefined ? (
        <Loading />
      ) : errors.length === 0 ? (
        <Empty>No failed runs.</Empty>
      ) : (
        <ul className="space-y-3">
          {errors.map((error) => (
            <li key={error._id} className="card text-sm">
              <p className="font-semibold">
                {error.workflowName}
                {error.nodeName && `, node "${error.nodeName}"`}
              </p>
              <p className="text-danger break-words">{error.message}</p>
              <p className="text-muted">
                Execution {error.executionId}, {timeAgo(error.occurredAt, now)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Lenders() {
  const users = useQuery(api.users.adminList);
  return (
    <Section title="People">
      {users === undefined ? (
        <Loading />
      ) : (
        <ul className="card divide-line divide-y py-1">
          {users.map((user) => (
            <UserRow key={user._id} user={user} />
          ))}
        </ul>
      )}
    </Section>
  );
}

type User = FunctionReturnType<typeof api.users.adminList>[number];

function UserRow({ user }: { user: User }) {
  const setTrusted = useMutation(api.users.setTrustedLender);
  const { pending, error, run } = useAction();
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-medium">
          {user.name} {user.role === "admin" && <Badge tone="gray">Admin</Badge>}{" "}
          {user.trustedLender && <Badge tone="yellow">Trusted Lender</Badge>}
        </p>
        <p className="text-muted text-sm break-all">{user.email}</p>
        <ErrorText>{error}</ErrorText>
      </div>
      <button
        className="btn btn-secondary"
        disabled={pending}
        onClick={() =>
          run(() =>
            setTrusted({ userId: user._id, trusted: !user.trustedLender }),
          )
        }
      >
        {user.trustedLender ? "Remove trusted badge" : "Mark as trusted"}
      </button>
    </li>
  );
}

function AllLoans() {
  const loans = useQuery(api.loans.adminAll);
  return (
    <Section title="All loans">
      {loans === undefined ? (
        <Loading />
      ) : loans.length === 0 ? (
        <Empty>No loans yet.</Empty>
      ) : (
        <ul className="space-y-4">
          {loans.map((loan) => (
            <LoanCard
              key={loan._id}
              loan={loan}
              people={`${loan.ownerName} lends to ${loan.borrowerName}`}
            />
          ))}
        </ul>
      )}
    </Section>
  );
}
