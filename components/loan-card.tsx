"use client";

import { Bell, CircleAlert } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { formatRange, timeAgo } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { LoanTrack } from "./loan-track";
import { Badge } from "./ui";

export type Loan = FunctionReturnType<typeof api.loans.incoming>[number];

export function LoanCard({
  loan,
  people,
  children,
}: {
  loan: Loan;
  people: string;
  children?: React.ReactNode;
}) {
  return (
    <li className="card">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="min-w-0 text-base font-semibold break-words">
              {loan.toolName}
            </h2>
            {loan.overdue && <Badge tone="strong">Overdue</Badge>}
          </div>
          <p className="text-muted mt-1 text-sm">
            {people}, {formatRange(loan.startDate, loan.endDate)}
          </p>
        </div>
        {children}
      </div>
      <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_auto] sm:gap-10">
        <LoanTrack status={loan.status} />
        <Activity events={loan.activity} />
      </div>
    </li>
  );
}

const NOTICES: Record<string, string> = {
  pending: "Request notice",
  approved: "Approval notice",
  declined: "Decline notice",
  returned: "Return notice",
};

function Activity({ events }: { events: Loan["activity"] }) {
  const now = useNow();
  if (events.length === 0) return null;
  return (
    <ul className="space-y-1 text-xs" aria-label="Recent automation activity">
      {events.map((event) => {
        const what =
          event.kind === "reminder"
            ? "Reminder"
            : (NOTICES[event.about] ?? "Notification");
        const state =
          event.status === "pending"
            ? "is being sent"
            : `${event.status} ${timeAgo(event.updatedAt, now)}`;
        const failed = event.status === "failed";
        const Icon = failed ? CircleAlert : Bell;
        return (
          <li
            key={event._id}
            className={`flex items-center gap-1.5 ${
              failed ? "font-semibold" : "text-muted"
            }`}
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            {what} {state}
          </li>
        );
      })}
    </ul>
  );
}
