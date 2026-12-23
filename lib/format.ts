const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export const formatDate = (isoDate: string) =>
  dateFormat.format(new Date(`${isoDate}T00:00:00Z`));

export const formatRange = (start: string, end: string) =>
  start === end
    ? formatDate(start)
    : `${formatDate(start)} to ${formatDate(end)}`;

/** Loan dates are calendar days in UTC, the same rule Convex applies. */
export const todayUtc = () => new Date().toISOString().slice(0, 10);

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function timeAgo(timestamp: number, now: number): string {
  const minutes = Math.floor((now - timestamp) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return relative.format(-minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return relative.format(-hours, "hour");
  return relative.format(-Math.floor(hours / 24), "day");
}

export const sentenceCase = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);
