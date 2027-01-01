import { LoaderCircle } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { engine, type AttachOptions } from '@/engine/Engine';
import { useSim, type WorldId } from '@/engine/store';
import type { SimWorld } from '@/sim/world/types';
import { cx } from './controls';

/** Mounts the shared 3D canvas. Only one viewport can be visible at a time. */
export function Viewport({ world = 'compound', opts, className, children }: { world?: WorldId; opts?: AttachOptions; className?: string; children?: ReactNode }) {
  const host = useRef<HTMLDivElement>(null), o = useRef(opts);
  o.current = opts;
  const preparing = useSim((s) => s.preparing === world);
  useEffect(() => engine.attach(host.current!, world, {
    get playable() { return o.current?.playable ?? false; }, get crosshair() { return o.current?.crosshair ?? true; }, get weapon() { return o.current?.weapon ?? true; }, esp: () => o.current?.esp?.() ?? true,
  }), [world]);
  return (
    <div className={cx('overflow-hidden bg-[#0b0e12]', !className?.includes('absolute') && 'relative', className)}>
      <div ref={host} className="absolute inset-0" data-testid="viewport" />
      <div className="vignette" />
      {preparing && <div className="absolute inset-0 grid place-items-center bg-[#0b0e12] text-dim"><span className="flex items-center gap-2.5"><LoaderCircle className="loop animate-spin text-accent" size="1.3em" />Preparing environment</span></div>}
      {children}
    </div>
  );
}

export type Paint = (c: CanvasRenderingContext2D, w: number, h: number, world: SimWorld, time: number) => void;

/** 2D canvas repainted in the engine's frame, in sync with the 3D view. */
export function LiveCanvas({ paint, className, label }: { paint: Paint; className?: string; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null), fn = useRef(paint);
  fn.current = paint;
  useEffect(() => {
    const el = ref.current!, c = el.getContext('2d')!;
    let w = 0, h = 0;
    const ro = new ResizeObserver(() => { w = el.clientWidth; h = el.clientHeight; const d = Math.min(2, devicePixelRatio || 1); el.width = Math.round(w * d); el.height = Math.round(h * d); });
    ro.observe(el);
    const off = engine.onFrame((world, time) => {
      if (!w || !h) return;
      const d = el.width / w;
      c.setTransform(d, 0, 0, d, 0, 0);
      fn.current(c, w, h, world, time);
    });
    return () => { ro.disconnect(); off(); };
  }, []);
  return <canvas ref={ref} role="img" aria-label={label} className={cx('block', className)} />;
}
