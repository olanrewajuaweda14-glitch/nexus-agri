/**
 * The mark: a sprout over three furrows, which double as the ruled lines of
 * the farm's record book. Field green with a paper-white sprout.
 */
export function Logo({ compact = false, size = 'md' }: { compact?: boolean; size?: 'md' | 'lg' }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={size === 'lg' ? 'h-9 w-9' : 'h-7 w-7'} />
      {!compact && <span className={`font-medium tracking-[-0.01em] text-ink ${size === 'lg' ? 'text-lead' : 'text-body'}`}>Nexus Agri</span>}
    </span>
  );
}

export function LogoMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--color-field)" />
      <path d="M6 22h20M6 17.5h20M6 13h20" stroke="var(--color-field-tint)" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M16 25V11m0 0c0-3 2.5-5 6-5 0 3.5-2.5 5.5-6 5Zm0 3c0-2.6-2.2-4.4-5.2-4.4 0 3 2.2 4.8 5.2 4.4Z" stroke="var(--color-paper)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="var(--color-field)" />
    </svg>
  );
}
