import { cx } from './controls';

/** Faceted N, drawn as five planes so it reads as folded metal at any size. */
export function LogoMark({ className, mono }: { className?: string; mono?: boolean }) {
  const a = mono ? '#3a414c' : 'color-mix(in oklab, var(--accent), black 30%)', b = mono ? '#4a525f' : 'var(--accent)', c = mono ? '#2b313a' : 'color-mix(in oklab, var(--accent), black 55%)', d = mono ? '#5d6674' : 'color-mix(in oklab, var(--accent), white 18%)';
  return (
    <svg viewBox="0 0 96 70" className={className} aria-hidden>
      <path d="M0 70 22 12 34 30 22 62Z" fill={a} /><path d="M22 12 40 4 64 44 58 66Z" fill={b} /><path d="M22 12 40 4 46 14 30 24Z" fill={d} />
      <path d="M58 66 64 44 74 8 96 0 76 52Z" fill={a} /><path d="M74 8 96 0 88 20 70 26Z" fill={d} /><path d="M58 66 64 44 70 34 76 52Z" fill={c} /><path d="M0 70 22 62 26 50 10 56Z" fill={c} />
    </svg>
  );
}

export const Wordmark = ({ className }: { className?: string }) => (
  <span className={cx('inline-block origin-left -skew-x-6 whitespace-nowrap font-extrabold tracking-[0.02em] text-[#f3f5f8]', className)}>NEXUS <span className="font-bold text-accent">LAB</span></span>
);
