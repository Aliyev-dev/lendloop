import { Check, X } from "lucide-react";

type Status = "pending" | "approved" | "declined" | "returned";

const STEPS: Record<Status, { labels: string[]; reached: number }> = {
  pending: { labels: ["Requested", "Approved", "Returned"], reached: 1 },
  approved: { labels: ["Requested", "Approved", "Returned"], reached: 2 },
  returned: { labels: ["Requested", "Approved", "Returned"], reached: 3 },
  declined: { labels: ["Requested", "Declined"], reached: 2 },
};

/** Where a loan is on its way from request to return. */
export function LoanTrack({ status }: { status: Status }) {
  const { labels, reached } = STEPS[status];
  return (
    <ol className="flex max-w-md" aria-label="Loan progress">
      {labels.map((label, index) => {
        const done = index < reached;
        const current = index === reached - 1;
        const declined = label === "Declined";
        const Icon = declined ? X : Check;
        return (
          <li
            key={label}
            aria-current={current ? "step" : undefined}
            className="flex-1 last:flex-none"
          >
            <div className="flex items-center">
              <span
                className={`grid size-5 shrink-0 place-items-center rounded-full ${
                  declined
                    ? "bg-ink text-white"
                    : done
                      ? "bg-brand text-white"
                      : "border-line border-2"
                }`}
              >
                {done && (
                  <Icon aria-hidden="true" className="size-3" strokeWidth={3} />
                )}
              </span>
              {index < labels.length - 1 && (
                <span
                  className={`mx-2 h-0.5 flex-1 rounded ${
                    index < reached - 1 ? "bg-brand" : "bg-line"
                  }`}
                />
              )}
            </div>
            <span
              className={`mt-2 block text-xs ${
                current ? "text-ink font-semibold" : "text-muted"
              }`}
            >
              {label}
              {!done && <span className="sr-only"> (not yet)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
