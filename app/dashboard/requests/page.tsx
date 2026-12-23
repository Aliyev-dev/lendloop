"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { LoanCard } from "@/components/loan-card";
import { Empty, Loading, PageHeader } from "@/components/ui";

export default function RequestsPage() {
  const loans = useQuery(api.loans.myRequests);
  return (
    <>
      <PageHeader title="My requests" />
      {loans === undefined ? (
        <Loading />
      ) : loans.length === 0 ? (
        <Empty>You have not asked to borrow anything yet.</Empty>
      ) : (
        <ul className="space-y-4">
          {loans.map((loan) => (
            <LoanCard
              key={loan._id}
              loan={loan}
              people={`From ${loan.ownerName}`}
            />
          ))}
        </ul>
      )}
    </>
  );
}
