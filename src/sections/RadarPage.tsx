import { MonitorPlay, Radar as RadarIcon, SlidersHorizontal } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { engine } from '@/engine/Engine';
import { GroupColumns } from '@/features/controls';
import { RadarCanvas } from '@/features/shared';
import { clamp } from '@/sim/math';
import { select, useApp } from '@/store/app';
import { getSettings, setSetting } from '@/store/settings';
import { useSetting } from '@/ui/bound';
import { Toggle, cx } from '@/ui/controls';
import { Panel } from '@/ui/Panel';
import { Viewport } from '@/ui/views';

export default function RadarPage() {
  const [on, set] = useSetting<boolean>('radar.enabled'), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!, wheel = (e: WheelEvent): void => { e.preventDefault(); setSetting('radar.zoom', clamp(getSettings().radar.zoom - Math.sign(e.deltaY) * 0.25, 1, 4)); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  const pick = (e: React.MouseEvent): void => {
    const r = box.current!.getBoundingClientRect(), w = engine.current?.world, s = getSettings().radar;
    if (!w) return;
    const k = (Math.min(r.width, r.height) / 2 - 1) / (s.range / s.zoom), a = s.rotate ? w.viewer.yaw : 0, mx = (e.clientX - r.left - r.width / 2) / k, my = (e.clientY - r.top - r.height / 2) / k;
    const x = mx * Math.cos(a) + my * Math.sin(a) + w.viewer.pos.x, z = -mx * Math.sin(a) + my * Math.cos(a) + w.viewer.pos.z;
    const hit = w.bots.filter((b) => b.alive).map((b) => ({ b, d: Math.hypot(b.pos.x - x, b.pos.z - z) })).sort((p, q) => p.d - q.d)[0];
    select(hit && hit.d * k < 16 && hit.b.id !== useApp.getState().selectedId ? hit.b.id : null);
  };
  return (
    <div className="grid h-full grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-4 max-[1100px]:h-auto max-[1100px]:grid-cols-1">
      <Panel icon={RadarIcon} title="Radar" subtitle="Scroll to zoom, click a player to select." body="p-2.5 min-h-96" action={<Toggle large value={on} onChange={set} label="Radar" />}><div ref={box} onClick={pick} className="relative h-full min-h-80 cursor-crosshair overflow-hidden rounded-lg border border-white/8 bg-[#0a0d11]"><RadarCanvas className={cx('t-ui absolute inset-0 h-full w-full transition-opacity', !on && 'opacity-20')} />{!on && <p className="absolute inset-0 grid place-items-center text-dim">Radar is off in both modes.</p>}</div></Panel>
      <div className="flex min-h-0 flex-col gap-4"><Panel icon={MonitorPlay} title="Live View" subtitle="Same coordinates, same moment." className="min-h-64 flex-1 overflow-hidden" body="relative" i={1}><Viewport className="absolute inset-0" opts={{ playable: true }} /></Panel><Panel icon={SlidersHorizontal} title="Options" body="overflow-auto p-2.5" i={2}><GroupColumns tab="radar" /></Panel></div>
    </div>
  );
}
