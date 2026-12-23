"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { LoanCard } from "@/components/loan-card";
import {
  Badge,
  Empty,
  ErrorText,
  Loading,
  PageHeader,
  PageLoading,
  TrustedLender,
} from "@/components/ui";
import { timeAgo } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useNow } from "@/lib/use-now";

export function AdminView() {
  const me = useQuery(api.users.me);
  if (me === undefined) return <PageLoading />;
  // Only avoids a crash screen. The queries below reject non-admins anyway.
  if (me?.role !== "admin") return <Empty title="This page is for admins" />;
  return (
    <>
      <PageHeader
        title="Admin"
        description="Failed n8n runs, people and every loan."
      />
      <div className="space-y-14">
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
      <h2 className="mb-5 text-xl font-semibold tracking-tight">{title}</h2>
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
        <Empty title="No failed runs" />
      ) : (
        <ul className="space-y-5">
          {errors.map((error) => (
            <li key={error._id} className="card text-sm">
              <p className="font-semibold">
                {error.workflowName}
                {error.nodeName && `, node "${error.nodeName}"`}
              </p>
              <p className="mt-1 break-words">{error.message}</p>
              <p className="text-muted mt-3 text-xs">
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
        <ul className="card divide-line divide-y py-2">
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
    <li className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3">
          <p className="font-medium">{user.name}</p>
          {user.role === "admin" && <Badge tone="neutral">Admin</Badge>}
          {user.trustedLender && <TrustedLender />}
        </div>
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
        <Empty title="No loans yet" />
      ) : (
        <ul className="space-y-5">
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
