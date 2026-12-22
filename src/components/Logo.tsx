/**
 * The mark: the sun coming up over three furrows. Indigo cloth, gold sun: the
 * same gold that marks today everywhere in the app.
 */
export function Logo({ compact = false, size = 'md', tone = 'ink' }: { compact?: boolean; size?: 'md' | 'lg'; tone?: 'ink' | 'paper' }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={size === 'lg' ? 'h-9 w-9' : 'h-7 w-7'} />
      {!compact && (
        <span className={`font-display tracking-[-0.01em] ${tone === 'paper' ? 'text-paper' : 'text-ink'} ${size === 'lg' ? 'text-heading' : 'text-lead'}`}>Nexus Agri</span>
      )}
    </span>
  );
}

export const LOGO_PATHS = {
  sun: 'M10 17.5a6 6 0 0 1 12 0Z',
  furrows: 'M5 21h22M6.5 24.75h19M9.5 28.25h13',
} as const;

export function LogoMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden>
      <circle cx="16" cy="16" r="16" fill="var(--color-indigo)" />
      <path d={LOGO_PATHS.sun} fill="var(--color-gold)" />
      <path d={LOGO_PATHS.furrows} stroke="var(--color-on-indigo-2)" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
