export function PageHeader({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {children}
    </header>
  );
}

export function Loading() {
  return (
    <p role="status" className="text-muted py-10">
      Loading…
    </p>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="border-line text-muted rounded-lg border border-dashed p-8">
      {children}
    </p>
  );
}

export function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-danger text-sm font-medium">
      {children}
    </p>
  );
}

const TONES = {
  green: "bg-brand/10 text-brand-dark",
  yellow: "bg-tape/35 text-ink",
  red: "bg-danger/10 text-danger",
  gray: "bg-ink/8 text-muted",
} as const;

export type Tone = keyof typeof TONES;

export function Badge({
  tone,
  children,
}: {
  tone: Tone;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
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
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}
