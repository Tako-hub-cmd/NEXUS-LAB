import { Minus, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as PE, type ReactNode } from 'react';
import { readJson, writeJson } from '@/core/storage';
import { clamp } from '@/sim/math';
import { cx } from './controls';

export interface Rect { x: number; y: number; w: number; h: number }
let top = 10;

/** Draggable, resizable window inside its positioned parent. Place and size are remembered per id. */
export function FloatingWindow({ id, title, icon: Icon, initial, min = { w: 260, h: 160 }, children, onClose, onMinimize, chrome = 'overlay', hidden, body, actions, resizable = true }: {
  id: string; title: ReactNode; icon?: LucideIcon; initial: (w: number, h: number) => Rect; min?: { w: number; h: number }; children: ReactNode; onClose?: () => void; onMinimize?: () => void;
  chrome?: 'overlay' | 'desktop' | 'bare'; hidden?: boolean; body?: string; actions?: ReactNode; resizable?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null), [r, set] = useState<Rect | null>(null), [z, setZ] = useState(() => chrome === 'overlay' && id !== 'menu' ? 10 : ++top) /* small overlay windows open behind the menu */, [active, setActive] = useState(false), cur = useRef<Rect | null>(null);
  cur.current = r;
  const fit = (q: Rect): Rect => {
    const p = el.current!.parentElement!, W = p.clientWidth, H = p.clientHeight, w = clamp(q.w, Math.min(min.w, W), W), h = clamp(q.h, Math.min(min.h, H), H);
    return { w, h, x: clamp(q.x, 0, W - w), y: clamp(q.y, 0, H - h) };
  };
  useEffect(() => {
    const p = el.current!.parentElement!, s = readJson(`win.${id}`) as Rect | undefined;
    set(fit(s && [s.x, s.y, s.w, s.h].every(Number.isFinite) ? s : initial(p.clientWidth, p.clientHeight)));
    const ro = new ResizeObserver(() => { if (cur.current && p.clientWidth) set(fit(cur.current)); });
    ro.observe(p);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const start = (mode: 'move' | 'e' | 's' | 'se') => (e: PE<HTMLElement>): void => {
    if (e.button !== 0 || !r || (e.target as HTMLElement).closest('button,input')) return;
    e.preventDefault(); e.stopPropagation();
    setZ(++top); setActive(true);
    const o = { x: e.clientX, y: e.clientY }, b = { ...r }, p = el.current!.parentElement!;
    const move = (m: PointerEvent): void => {
      const dx = m.clientX - o.x, dy = m.clientY - o.y;
      set(mode === 'move' ? fit({ ...b, x: b.x + dx, y: b.y + dy }) : { ...b, w: mode === 's' ? b.w : clamp(b.w + dx, min.w, p.clientWidth - b.x), h: mode === 'e' ? b.h : clamp(b.h + dy, min.h, p.clientHeight - b.y) });
    };
    const up = (): void => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); setActive(false); if (cur.current) writeJson(`win.${id}`, cur.current); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  return (
    <div ref={el} role="dialog" aria-label={typeof title === 'string' ? title : id} data-window={id} onPointerDownCapture={() => setZ(++top)}
      className={cx('absolute flex flex-col overflow-hidden [animation:window-in_calc(var(--dur)*1.3)_var(--ease-ui)]', hidden && '!hidden', chrome === 'desktop' ? 'rounded-lg border border-[#2e3744] bg-[#0d1117] shadow-[0_24px_60px_-12px_rgb(0_0_0/0.85),inset_0_1px_0_rgb(255_255_255/0.06)]' : 'panel !absolute !overflow-hidden', active && 'shadow-[0_0_0_1px_color-mix(in_srgb,var(--accent),transparent_45%),0_30px_70px_-10px_#000]')}
      style={r ? { left: r.x, top: r.y, width: r.w, height: r.h, zIndex: z } : { visibility: 'hidden', width: min.w, height: min.h }}>
      {chrome === 'overlay' && <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-linear-to-r from-accent via-accent/70 to-accent/10 shadow-[0_0_14px_var(--accent)]" />}
      {chrome !== 'bare' && (
        <header onPointerDown={start('move')} className={cx('flex shrink-0 cursor-move touch-none items-center gap-2.5 border-b border-white/[0.07] pl-3.5 pr-1.5', chrome === 'desktop' ? 'h-9 bg-linear-to-b from-[#1a212b] to-[#131921]' : 'h-11')}>
          {Icon && <Icon size="1.1em" className="shrink-0 text-accent" />}<h2 className="min-w-0 flex-1 truncate text-[0.82rem] font-semibold text-[#e4e9ef]">{title}</h2>{actions}
          {onMinimize && <button type="button" aria-label={`Minimize ${id}`} onClick={onMinimize} className="btn btn-ghost !h-7 !w-7 !p-0"><Minus size="1.1em" /></button>}
          {onClose && <button type="button" aria-label={`Close ${id}`} onClick={onClose} className="btn btn-ghost !h-7 !w-7 !p-0 hover:!bg-accent"><X size="1.15em" /></button>}
        </header>
      )}
      <div className={cx('relative min-h-0 flex-1', body)}>{children}</div>
      {resizable && <><span onPointerDown={start('e')} className="absolute inset-y-3 right-0 w-1.5 cursor-ew-resize touch-none" /><span onPointerDown={start('s')} className="absolute inset-x-3 bottom-0 h-1.5 cursor-ns-resize touch-none" />
        <span onPointerDown={start('se')} data-resize={id} className="absolute bottom-0 right-0 size-4 cursor-nwse-resize touch-none after:absolute after:bottom-1 after:right-1 after:size-2 after:border-b-2 after:border-r-2 after:border-white/25 hover:after:border-accent" /></>}
    </div>
  );
}
