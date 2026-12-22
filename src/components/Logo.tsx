/** The mark: a gold ₦ on indigo. The same drawing is in public/icon.svg. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
        <circle cx="16" cy="16" r="16" fill="var(--color-indigo)" />
        <path d="M11.5 23V9l9 14V9M8 14h16M8 18h16" fill="none" stroke="var(--color-gold)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-heading">Last Price</span>
    </span>
  );
}
