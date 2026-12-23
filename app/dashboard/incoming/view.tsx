"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { LoanCard, type Loan } from "@/components/loan-card";
import { Empty, ErrorText, Loading, PageHeader } from "@/components/ui";
import { useAction } from "@/lib/use-action";

export function IncomingView() {
  const loans = useQuery(api.loans.incoming);
  return (
    <>
      <PageHeader
        title="Incoming requests"
        description="Neighbours who want to borrow your tools."
      />
      {loans === undefined ? (
        <Loading />
      ) : loans.length === 0 ? (
        <Empty title="No requests for your tools">
          New requests appear here as soon as someone sends one.
        </Empty>
      ) : (
        <ul className="space-y-5">
          {loans.map((loan) => (
            <LoanCard
              key={loan._id}
              loan={loan}
              people={`Requested by ${loan.borrowerName}`}
            >
              <LenderActions loan={loan} />
            </LoanCard>
          ))}
        </ul>
      )}
    </>
  );
}

function LenderActions({ loan }: { loan: Loan }) {
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const markReturned = useMutation(api.loans.markReturned);
  const { pending, error, run } = useAction();
  const args = { loanId: loan._id };
  if (loan.status !== "pending" && loan.status !== "approved") return null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {loan.status === "pending" && (
          <>
            <button
              className="btn btn-secondary"
              disabled={pending}
              onClick={() => run(() => decline(args))}
            >
              Decline
            </button>
            <button
              className="btn btn-primary"
              disabled={pending}
              onClick={() => run(() => approve(args))}
            >
              Approve
            </button>
          </>
        )}
        {loan.status === "approved" && (
          <button
            className="btn btn-primary"
            disabled={pending}
            onClick={() => run(() => markReturned(args))}
          >
            Mark returned
          </button>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
