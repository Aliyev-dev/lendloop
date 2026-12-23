/** Two linked loops: one lends, one borrows. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight">
      <svg
        aria-hidden="true"
        viewBox="0 0 32 20"
        className="text-brand h-5 w-8"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      >
        <circle cx="10" cy="10" r="7.5" />
        <circle cx="22" cy="10" r="7.5" />
      </svg>
      LendLoop
    </span>
  );
}
