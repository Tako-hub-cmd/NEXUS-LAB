import { Check as CheckIcon, ChevronDown, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { clamp } from '@/sim/math';
import { useOutside, usePlacement } from './hooks';

export const cx = (...c: (string | false | null | undefined)[]): string => c.filter(Boolean).join(' ');

export function Button({ icon: Icon, variant, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon; variant?: 'accent' | 'ghost' }) {
  return (
    <button type="button" className={cx('btn', variant === 'accent' && 'btn-accent', variant === 'ghost' && 'btn-ghost', !children && 'btn-icon', className)} {...p}>
      {Icon && <Icon size="1.05em" strokeWidth={2} className="shrink-0" />}
      {children}
    </button>
  );
}

/** Tooltip that appears after a short delay on hover or keyboard focus. */
export function Tip({ text, children, side = 'top' }: { text: string; children: ReactNode; side?: 'top' | 'right' }) {
  const ref = useRef<HTMLSpanElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [at, set] = useState<{ x: number; y: number } | null>(null);
  const show = (): void => {
    timer.current = setTimeout(() => {
      const r = ref.current?.firstElementChild?.getBoundingClientRect();
      if (r) set(side === 'right' ? { x: r.right + 10, y: r.top + r.height / 2 } : { x: clamp(r.left + r.width / 2, 90, innerWidth - 90), y: r.top - 8 });
    }, 350);
  };
  const hide = (): void => { clearTimeout(timer.current); set(null); };
  useEffect(() => hide, []);
  return (
    <span ref={ref} className="contents" onPointerEnter={show} onPointerLeave={hide} onPointerDown={hide} onFocus={show} onBlur={hide}>
      {children}
      {at && createPortal(
        <div role="tooltip" className="pop pointer-events-none fixed z-[100] max-w-64 px-2.5 py-1.5 text-[0.75rem] leading-snug text-[#d5dce4]" style={{ left: at.x, top: at.y, translate: side === 'right' ? '0 -50%' : '-50% -100%' }}>{text}</div>,
        document.body,
      )}
    </span>
  );
}

export function Toggle({ value, onChange, label, large, disabled, id }: { value: boolean; onChange: (v: boolean) => void; label: string; large?: boolean; disabled?: boolean; id?: string }) {
  return <button type="button" id={id} role="switch" aria-checked={value} aria-label={label} disabled={disabled} onClick={() => onChange(!value)} className={cx('switch', large && 'switch-lg')} />;
}

export function CheckRow({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="checkbox" aria-checked={value} disabled={disabled} onClick={() => onChange(!value)} className="group t-ui flex w-full items-center gap-2.5 py-[0.2rem] text-left text-[#c9d1da] transition-colors hover:text-white disabled:opacity-40">
      <span className="check"><CheckIcon size="0.8em" strokeWidth={3.5} /></span>{label}
    </button>
  );
}

export function Slider({ value, min, max, step, onChange, label, disabled }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; label: string; disabled?: boolean }) {
  return (
    <input
      type="range" className="slider" aria-label={label} min={min} max={max} step={step} value={value} disabled={disabled}
      style={{ '--p': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

export function Select<T extends string>({ value, options, onChange, label, className, disabled }: { value: T; options: Record<T, string>; onChange: (v: T) => void; label: string; className?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false), [at, setAt] = useState(0);
  const btn = useRef<HTMLButtonElement>(null), list = useRef<HTMLDivElement>(null), id = useId();
  const keys = Object.keys(options) as T[], pos = usePlacement(btn, list, open);
  useOutside([btn, list], () => setOpen(false), open);
  const pick = (k: T): void => { onChange(k); setOpen(false); };
  return (
    <>
      <button
        ref={btn} type="button" role="combobox" aria-label={label} aria-expanded={open} aria-controls={id} disabled={disabled} className={cx('field min-w-0 justify-between', className)}
        onClick={() => { setAt(keys.indexOf(value)); setOpen(!open); }}
        onKeyDown={(e) => {
          if (!open) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt(keys.indexOf(value)); setOpen(true); } return; }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((at + (e.key === 'ArrowDown' ? 1 : keys.length - 1)) % keys.length); }
          else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(keys[at]!); }
          else if (e.key === 'Tab') setOpen(false);
        }}
      >
        <span className="truncate">{options[value]}</span>
        <ChevronDown size="1em" className={cx('t-ui shrink-0 text-dim transition-transform', open && 'rotate-180')} />
      </button>
      {open && createPortal(
        <div ref={list} id={id} role="listbox" aria-label={label} className="pop fixed z-[90] max-h-72 overflow-auto p-1" style={pos}>
          {keys.map((k, i) => (
            <div key={k} role="option" aria-selected={k === value} onPointerEnter={() => setAt(i)} onClick={() => pick(k)}
              className={cx('flex h-[1.85rem] cursor-pointer items-center justify-between gap-5 whitespace-nowrap rounded-[0.3rem] px-2.5 text-[0.8125rem]', i === at ? 'bg-white/8 text-white' : 'text-[#c3ccd6]')}>
              {options[k]}{k === value && <CheckIcon size="0.95em" strokeWidth={3} className="text-accent" />}
            </div>
          ))}
        </div>, document.body)}
    </>
  );
}

/** Exclusive options side by side with a sliding marker. */
export function Segmented<T extends string>({ value, options, onChange, label, className }: { value: T; options: Record<T, ReactNode>; onChange: (v: T) => void; label: string; className?: string }) {
  const keys = Object.keys(options) as T[], i = keys.indexOf(value);
  return (
    <div role="radiogroup" aria-label={label} className={cx('relative grid h-[2.05rem] rounded-[0.45rem] border border-white/9 bg-black/35 p-[0.18rem] shadow-[inset_0_1px_3px_rgb(0_0_0/0.5)]', className)} style={{ gridTemplateColumns: `repeat(${keys.length}, minmax(0,1fr))` }}>
      <span aria-hidden className="t-ui absolute inset-y-[0.18rem] left-[0.18rem] rounded-[0.32rem] border border-white/12 bg-linear-to-b from-[#2a323f] to-[#1b222c] shadow-[0_1px_4px_rgb(0_0_0/0.5)] transition-transform after:absolute after:inset-x-3 after:bottom-0 after:h-px after:bg-accent after:shadow-[0_0_8px_var(--accent)]" style={{ width: `calc((100% - 0.36rem) / ${keys.length})`, transform: `translateX(${i * 100}%)` }} />
      {keys.map((k) => (
        <button key={k} type="button" role="radio" aria-checked={k === value} onClick={() => onChange(k)} className={cx('t-ui relative flex items-center justify-center gap-1.5 truncate px-3 text-[0.8rem] font-semibold transition-colors', k === value ? 'text-white' : 'text-mute hover:text-[#cdd5dd]')}>{options[k]}</button>
      ))}
    </div>
  );
}

// --- Colour picker ----------------------------------------------------------------
type Hsv = [number, number, number];
function toHsv(hex: string): Hsv {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  const h = d === 0 ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, mx ? d / mx : 0, mx];
}
function toHex([h, s, v]: Hsv): string {
  const f = (n: number): string => { const k = (n + h / 60) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0'); };
  return `#${f(5)}${f(3)}${f(1)}`.toUpperCase();
}
const SWATCHES = ['#E5484D', '#F0743E', '#E8B34B', '#48C78E', '#3CC4C4', '#5299D8', '#9B7BE0', '#E5EAF0'];

export function ColorField({ value, onChange, label, compact, disabled }: { value: string; onChange: (v: string) => void; label: string; compact?: boolean; disabled?: boolean }) {
  const [open, setOpen] = useState(false), [hsv, setHsv] = useState<Hsv>(() => toHsv(value)), [text, setText] = useState(value);
  const btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null), pos = usePlacement(btn, pop, open);
  useOutside([btn, pop], () => setOpen(false), open);
  useEffect(() => { setText(value); if (toHex(hsv) !== value.toUpperCase()) setHsv(toHsv(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (v: Hsv): void => { setHsv(v); onChange(toHex(v)); };
  const drag = (fn: (x: number, y: number) => void) => (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = e.currentTarget.getBoundingClientRect();
    fn(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1));
  };
  const sv = drag((x, y) => set([hsv[0], x, 1 - y])), hue = drag((x) => set([x * 359.9, hsv[1], hsv[2]]));
  return (
    <>
      <button ref={btn} type="button" aria-label={`${label}: ${value}`} aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)} className={cx('field', compact ? 'w-10 justify-center px-1' : 'w-full')}>
        <span className={cx('rounded-[0.25rem] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.18)]', compact ? 'h-4 w-full' : 'size-[1.15rem]')} style={{ background: value }} />
        {!compact && <span className="num text-[0.8rem]">{value.toUpperCase()}</span>}
      </button>
      {open && createPortal(
        <div ref={pop} role="dialog" aria-label={label} className="pop fixed z-[90] w-56 p-3" style={{ left: pos.left, top: pos.top }}>
          <div className="relative h-32 touch-none rounded-md" onPointerDown={sv} onPointerMove={sv} style={{ background: `linear-gradient(0deg,#000,transparent),linear-gradient(90deg,#fff,hsl(${hsv[0]} 100% 50%))` }}>
            <span className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_#000a]" style={{ left: `${hsv[1] * 100}%`, top: `${(1 - hsv[2]) * 100}%`, background: value }} />
          </div>
          <div className="relative mt-3 h-3 touch-none rounded-full" onPointerDown={hue} onPointerMove={hue} style={{ background: 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)' }}>
            <span className="pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_#000a]" style={{ left: `${hsv[0] / 3.6}%`, background: `hsl(${hsv[0]} 100% 50%)` }} />
          </div>
          <div className="mt-3 grid grid-cols-8 gap-1.5">
            {SWATCHES.map((s) => <button key={s} type="button" aria-label={s} onClick={() => onChange(s)} className="t-ui aspect-square rounded-[0.25rem] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)] transition-transform hover:scale-115" style={{ background: s }} />)}
          </div>
          <label className="field mt-3"><span className="text-mute">HEX</span>
            <input type="text" value={text} maxLength={7} spellCheck={false} aria-label="Hex value" className="num w-full bg-transparent uppercase outline-none"
              onChange={(e) => { const t = e.target.value; setText(t); if (/^#[0-9a-f]{6}$/i.test(t)) onChange(t.toUpperCase()); }} onBlur={() => setText(value)} />
          </label>
        </div>, document.body)}
    </>
  );
}
