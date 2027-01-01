import { Activity, ChartSpline, Crosshair, Gauge, Play, RotateCcw, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
import { GroupColumns } from '@/features/controls';
import { Hud, PauseMenu, PlayPrompt } from '@/features/Hud';
import { simulateSpray } from '@/sim/Weapon';
import { PILOT_SECONDS, type PilotResult } from '@/sim/world/Pilot';
import { useSettings } from '@/store/settings';
import { Button, Segmented, cx } from '@/ui/controls';
import { Panel } from '@/ui/Panel';
import { Viewport } from '@/ui/views';

const MANUAL = '#8fa2b8';

/** Small SVG line chart with axis labels. */
function Chart({ series, xMax, yMax, xUnit, yUnit, label, dots, wide }: { wide?: boolean; series: { name: string; color: string; points: [number, number][] }[]; xMax: number; yMax: number; xUnit: string; yUnit: string; label: string; dots?: [number, number][] }) {
  const W = wide ? 760 : 560, H = 150, L = 34, B = 20, x = (v: number): number => L + (v / xMax) * (W - L - 8), y = (v: number): number => H - B - (Math.min(v, yMax) / yMax) * (H - B - 8);
  return (
    <div><svg viewBox={`0 0 ${W} ${H}`} className="max-h-40 w-full" role="img" aria-label={label}>
      {[0, 0.5, 1].map((t) => <g key={t}><line x1={L} x2={W - 8} y1={y(t * yMax)} y2={y(t * yMax)} stroke="#fff" strokeOpacity=".07" /><text x={L - 5} y={y(t * yMax) + 3} textAnchor="end" className="num fill-mute text-[9px]">{(t * yMax).toFixed(yMax < 10 ? 1 : 0)}{yUnit}</text><text x={x(t * xMax)} y={H - 5} textAnchor={t === 1 ? 'end' : t ? 'middle' : 'start'} className="num fill-mute text-[9px]">{(t * xMax).toFixed(1)}{xUnit}</text></g>)}
      {series.map((s) => s.points.length > 1 && <polyline key={s.name} points={s.points.map(([a, b]) => `${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="1.8" strokeLinejoin="round" />)}
      {dots?.map(([a, b], i) => <circle key={i} cx={x(a)} cy={y(b)} r="1.7" fill="#fff" fillOpacity=".55" />)}
    </svg><div className="mt-1 flex gap-4 pl-8 text-[0.76rem] text-dim">{series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><i className="h-[3px] w-3.5 rounded" style={{ background: s.color }} />{s.name}</span>)}</div></div>
  );
}

function Comparison() {
  const p = useSim((s) => s.pilot), ready = useSim((s) => s.worldId === 'range' && s.preparing === null), accent = useSettings((s) => s.settings.interface.accent), busy = !!p && p.phase !== 'done';
  const pts = (r?: PilotResult): [number, number][] => r?.samples.map((d, i) => [i / 30, d]) ?? [], done = p?.phase === 'done' && p.assisted.samples.length > 0;
  const Row = ({ k, a, b }: { k: string; a: string; b: string }) => <div className="grid grid-cols-[1fr_4.5rem_4.5rem] py-1"><span className="text-dim">{k}</span><span className="num text-right" style={{ color: MANUAL }}>{a}</span><span className="num text-right text-accent">{b}</span></div>;
  return (
    <div>
      <div className="mb-2 flex items-center gap-3"><Button variant="accent" icon={done ? RotateCcw : Play} disabled={!ready || busy} onClick={() => engine.startPilot()}>{done ? 'Run again' : 'Run comparison'}</Button><p className="min-w-0 flex-1 text-[0.78rem] leading-snug text-dim">{busy ? `${p.phase === 'manual' ? 'Manual' : 'Assisted'} run, ${p.t.toFixed(1)} of ${PILOT_SECONDS} s` : 'The same simulated hand tracks the same target twice, with and without assistance.'}</p></div>
      <Chart wide label="Aim error over time" xMax={PILOT_SECONDS} yMax={6} xUnit="s" yUnit="°" series={[{ name: 'Manual', color: MANUAL, points: pts(p?.manual) }, { name: 'Assisted', color: accent, points: pts(p?.assisted) }]} />
      {done && <div className="mt-2 border-t border-white/6 pt-1 text-[0.82rem]"><Row k="Mean error" a={`${p.manual.mean.toFixed(2)}°`} b={`${p.assisted.mean.toFixed(2)}°`} /><Row k="Time on target" a={`${Math.round(p.manual.onTarget * 100)}%`} b={`${Math.round(p.assisted.onTarget * 100)}%`} /></div>}
    </div>
  );
}

function Recoil() {
  const r = useSettings((s) => s.settings.aim.recoil), accent = useSettings((s) => s.settings.interface.accent), [a, b] = useMemo(() => [simulateSpray(0), simulateSpray(r.amount / 100)], [r.amount]);
  const line = (s: typeof a): [number, number][] => s.filter((_, i) => i % 3 === 0).map((q) => [q.t, q.pitch]);
  return (
    <div className="grid grid-cols-[1fr_6.5rem] gap-3">
      <Chart label="Vertical recoil over a full magazine" xMax={3.4} yMax={12} xUnit="s" yUnit="°" series={[{ name: 'Normal recoil', color: MANUAL, points: line(a) }, { name: `Compensated ${r.amount}%`, color: accent, points: line(b) }]} dots={(r.mode === 'normal' ? a : b).filter((q) => q.shot).map((q) => [q.t, q.pitch])} />
      <svg viewBox="-3 -12 6 13.5" className="h-36 w-full rounded border border-white/6 bg-black/25" role="img" aria-label="Spray pattern">{([[a, MANUAL], [b, accent]] as const).map(([s, c]) => s.filter((q) => q.shot).map((q, i) => <circle key={c + i} cx={-q.yaw} cy={-q.pitch} r=".17" fill={c} fillOpacity=".9" />))}<path d="M-.5 0H.5M0-.5V.5" stroke="#fff" strokeWidth=".07" /></svg>
    </div>
  );
}

function Trigger() {
  const t = useSim((s) => s.aim?.trigger), { enabled, delay } = useSettings((s) => s.settings.aim.trigger), state = !enabled || !t ? 'off' : t.state, tone = { off: 'text-mute', idle: 'text-dim', detected: 'text-warn', fired: 'text-accent' }[state];
  return (
    <div>
      <div className="well flex items-center gap-4 p-3"><span className={cx('grid size-12 place-items-center rounded-full border-2 border-current transition-colors', tone)}><Zap size="1.3rem" /></span><div className="flex-1"><p className={cx('font-semibold', tone)}>{{ off: 'Triggerbot off', idle: 'Waiting for a target', detected: 'Target detected', fired: 'Activated' }[state]}</p><div className="mt-1.5 h-1.5 overflow-hidden rounded bg-white/10"><i className="block h-full bg-accent" style={{ width: `${(enabled ? (t?.progress ?? 0) : 0) * 100}%` }} /></div></div><span className="num text-dim">{delay} ms</span></div>
      <ul className="mt-2 text-[0.8rem]">{t?.log.slice(0, 5).map((e, i) => <li key={`${e.entered}-${i}`} className="flex justify-between border-b border-white/[0.04] py-1"><span>{e.target}</span><span className="num text-dim">{e.fired === null ? 'left before firing' : `fired after ${Math.round((e.fired - e.entered) * 1000)} ms`}</span></li>)}</ul>
      {!t?.log.length && <p className="mt-2 text-[0.8rem] text-mute">Turn it on, then move the crosshair over a target. Each detection is listed with its measured delay.</p>}
    </div>
  );
}

export default function AimLab() {
  const { controlled, pauseMenu, preparing } = useSim(), aim = useSim((s) => s.aim), pilot = useSim((s) => s.pilot), [tab, setTab] = useState<'compare' | 'trigger' | 'recoil'>('compare'), on = useSettings((s) => s.settings.aim.assist.enabled), busy = !!pilot && pilot.phase !== 'done';
  useEffect(() => () => { if (engine.range) engine.range.pilot = null; }, []);
  return (
    <div className="grid h-full grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-4 max-[1100px]:h-auto max-[1100px]:grid-cols-1">
      <div className="flex min-h-0 flex-col gap-4">
        <Panel className="min-h-80 flex-1 overflow-hidden" body="relative"><Viewport world="range" className="absolute inset-0" opts={{ playable: true }}><Hud />{!controlled && !pauseMenu && !busy && !preparing && <PlayPrompt compact />}{pauseMenu && <PauseMenu />}
          <div className="glass pointer-events-none absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-4 rounded-lg border border-white/10 px-4 py-1.5 text-[0.8rem]"><span className={cx('font-semibold', busy ? 'text-warn' : aim?.active ? 'text-accent' : 'text-dim')}>{busy ? (pilot.phase === 'manual' ? 'Manual run' : 'Assisted run') : on ? (aim?.active ? 'Assist active' : 'Assist ready') : 'Manual aim'}</span>{aim?.targetId && <span className="text-dim">Target <b className="num font-medium text-white">{aim.targetId}</b> at <b className="num font-medium text-white">{aim.error.toFixed(1)}°</b></span>}</div></Viewport></Panel>
        <Panel icon={{ compare: ChartSpline, trigger: Zap, recoil: Activity }[tab]} title="Analysis" subtitle="Measured in the range, not staged." className="shrink-0" body="h-64 p-3.5 overflow-auto" i={1} action={<Segmented className="w-80" label="Analysis" value={tab} onChange={setTab} options={{ compare: 'Comparison', trigger: 'Triggerbot', recoil: 'Recoil' }} />}>{tab === 'compare' ? <Comparison /> : tab === 'trigger' ? <Trigger /> : <Recoil />}</Panel>
      </div>
      <Panel icon={Crosshair} title="Aim Lab" subtitle="Demonstrations on range targets." body="overflow-auto p-2.5" i={2} action={<span className="badge"><Gauge size="1.1em" className="text-accent" />Range only</span>}><GroupColumns tab="aim" cols={1} /></Panel>
    </div>
  );
}
