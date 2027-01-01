import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export function useOutside(refs: RefObject<HTMLElement | null>[], onOut: () => void, active: boolean): void {
  const cb = useRef(onOut);
  cb.current = onOut;
  useEffect(() => {
    if (!active) return;
    const down = (e: PointerEvent): void => { if (!refs.some((r) => r.current?.contains(e.target as Node))) cb.current(); };
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); cb.current(); } };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('keydown', key, true); };
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Keeps a popover next to its anchor and inside the window. */
export function usePlacement(anchor: RefObject<HTMLElement | null>, pop: RefObject<HTMLElement | null>, open: boolean): { left: number; top: number; minWidth: number } {
  const [pos, set] = useState({ left: -9999, top: -9999, minWidth: 0 });
  useLayoutEffect(() => {
    if (!open) return;
    const place = (): void => {
      const a = anchor.current?.getBoundingClientRect(), p = pop.current;
      if (!a || !p) return;
      const below = a.bottom + 6 + p.offsetHeight < innerHeight;
      set({ left: Math.max(8, Math.min(a.left, innerWidth - Math.max(p.offsetWidth, a.width) - 8)), top: below ? a.bottom + 6 : Math.max(8, a.top - p.offsetHeight - 6), minWidth: a.width });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open, anchor, pop]);
  return pos;
}

export function useMedia(q: string): boolean {
  const [m, set] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const l = matchMedia(q), f = (): void => set(l.matches);
    f();
    l.addEventListener('change', f);
    return () => l.removeEventListener('change', f);
  }, [q]);
  return m;
}
