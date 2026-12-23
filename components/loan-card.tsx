"use client";

import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { formatRange, timeAgo } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { Badge, type Tone } from "./ui";

export type Loan = FunctionReturnType<typeof api.loans.incoming>[number];

const STATUS: Record<Loan["status"], { label: string; tone: Tone }> = {
  pending: { label: "Pending", tone: "yellow" },
  approved: { label: "Approved", tone: "green" },
  declined: { label: "Declined", tone: "gray" },
  returned: { label: "Returned", tone: "gray" },
};

export function LoanCard({
  loan,
  people,
  children,
}: {
  loan: Loan;
  people: string;
  children?: React.ReactNode;
}) {
  const status = STATUS[loan.status];
  return (
    <li className="card flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <h2 className="font-semibold break-words">
          {loan.toolName} <Badge tone={status.tone}>{status.label}</Badge>{" "}
          {loan.overdue && <Badge tone="red">Overdue</Badge>}
        </h2>
        <p className="text-sm">{people}</p>
        <p className="text-muted text-sm">
          {formatRange(loan.startDate, loan.endDate)}
        </p>
        <Activity events={loan.activity} />
      </div>
      {children}
    </li>
  );
}

function Activity({ events }: { events: Loan["activity"] }) {
  const now = useNow();
  if (events.length === 0) return null;
  return (
    <ul className="pt-2 text-xs" aria-label="Recent automation activity">
      {events.map((event) => {
        const what = event.kind === "reminder" ? "Reminder" : "Notification";
        const state = event.status === "pending" ? "sending" : event.status;
        return (
          <li
            key={event._id}
            className={
              event.status === "failed"
                ? "text-danger font-medium"
                : "text-muted"
            }
          >
            {what} {state} {timeAgo(event.updatedAt, now)}
          </li>
        );
      })}
    </ul>
  );
}
