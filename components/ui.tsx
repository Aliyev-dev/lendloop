import { BadgeCheck, CircleAlert } from "lucide-react";

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight">
          {title}
        </h1>
        <p className="text-muted mt-2">{description}</p>
      </div>
      {children}
    </header>
  );
}

/** Pass the layout of the real list, so nothing jumps when it arrives. */
export function Loading({ className = "space-y-5" }: { className?: string }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">Loading</span>
      {[0, 1].map((row) => (
        <div key={row} className="card h-28 motion-safe:animate-pulse">
          <div className="bg-sunken h-4 w-1/3 rounded" />
          <div className="bg-sunken mt-4 h-3 w-1/2 rounded" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder for a whole dashboard page, including its header. */
export function PageLoading() {
  return (
    <>
      <div
        aria-hidden="true"
        className="mb-8 py-1 motion-safe:animate-pulse"
      >
        <div className="bg-line h-8 w-48 rounded" />
        <div className="bg-line mt-3 h-4 w-64 rounded" />
      </div>
      <Loading />
    </>
  );
}

export function Empty({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="card px-6 py-14 text-center">
      <p className="text-base font-semibold">{title}</p>
      {children && <p className="text-muted mt-1">{children}</p>}
    </div>
  );
}

export function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="bg-sunken rounded-control flex items-start gap-2 px-3 py-2 text-sm font-medium"
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}

// With a single accent, urgency comes from contrast: "strong" is the loudest.
const TONES = {
  accent: "bg-brand-soft text-brand-strong",
  neutral: "bg-sunken text-muted",
  strong: "bg-ink text-white",
} as const;

export function Badge({
  tone,
  children,
}: {
  tone: keyof typeof TONES;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function Availability({ available }: { available: boolean }) {
  return (
    <Badge tone={available ? "accent" : "neutral"}>
      {available ? "Available" : "On loan"}
    </Badge>
  );
}

export function TrustedLender() {
  return (
    <span className="text-brand inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap">
      <BadgeCheck aria-hidden="true" className="size-4" />
      Trusted Lender
    </span>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm font-medium">
      <span className="mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}
