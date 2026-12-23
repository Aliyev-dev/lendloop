"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { LoanCard } from "@/components/loan-card";
import { Empty, Loading, PageHeader } from "@/components/ui";

export default function RequestsPage() {
  const loans = useQuery(api.loans.myRequests);
  return (
    <>
      <PageHeader
        title="My requests"
        description="Tools you asked to borrow, and where each request stands."
      />
      {loans === undefined ? (
        <Loading />
      ) : loans.length === 0 ? (
        <Empty title="No requests yet">
          Find something under All tools and pick your dates.
        </Empty>
      ) : (
        <ul className="space-y-5">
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
