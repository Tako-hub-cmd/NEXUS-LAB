import { useMedia } from '@/ui/hooks';
import { ArrowDown, ArrowUp, Crosshair, EyeOff, Trash2, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { engine } from '@/engine/Engine';
import { useSim, type PlayerRow } from '@/engine/store';
import { BEHAVIORS, TEAM_NAMES, VIS_NAMES, type Behavior, type Team, type VisState } from '@/sim/world/types';
import { navigate, select, useApp } from '@/store/app';
import { Button, Segmented, Select, Tip, cx } from '@/ui/controls';

export const VIS_TONE: Record<VisState, string> = { visible: 'text-ok', occluded: 'text-accent', offscreen: 'text-mute' };
export const TEAM_TONE: Record<Team, string> = { ALPHA: 'text-info', BRAVO: 'text-accent' };
export const TeamTag = ({ team }: { team: Team }) => <span className={cx('inline-flex items-center gap-1.5 font-medium', TEAM_TONE[team])}><i className="size-[0.45rem] rounded-[2px] bg-current" />{TEAM_NAMES[team]}</span>;
export const HealthBar = ({ v }: { v: number }) => <span className="flex items-center gap-2"><span className="h-[0.28rem] w-full min-w-10 overflow-hidden rounded bg-white/10"><i className={cx('block h-full rounded transition-[width] duration-200', v > 60 ? 'bg-ok' : v > 30 ? 'bg-warn' : 'bg-accent')} style={{ width: `${v}%` }} /></span><span className="num w-7 text-right text-[0.78rem]">{v}</span></span>;

type Col = 'weapon' | 'id' | 'name' | 'team' | 'health' | 'distance' | 'vis' | 'behavior' | 'alive';
const COLS: { id: Col; label: string; w: string }[] = [{ id: 'id', label: 'ID', w: '4.4rem' }, { id: 'name', label: 'Name', w: '1.2fr' }, { id: 'team', label: 'Team', w: '5.2rem' }, { id: 'health', label: 'Health', w: '1fr' }, { id: 'weapon', label: 'Weapon', w: '1.1fr' }, { id: 'distance', label: 'Distance', w: '5.6rem' }, { id: 'vis', label: 'Visibility', w: '7.6rem' }, { id: 'behavior', label: 'Behavior', w: '6.4rem' }, { id: 'alive', label: 'Status', w: '8.6rem' }];

export function PlayerTable({ rows, compact, weapon }: { rows: PlayerRow[]; compact?: boolean; weapon?: boolean }) {
  const [sort, setSort] = useState<{ by: Col; dir: 1 | -1 }>({ by: 'id', dir: 1 }), sel = useApp((s) => s.selectedId);
  const cols = COLS.filter((c) => (weapon || c.id !== 'weapon') && !(compact && ['id', 'behavior', 'alive'].includes(c.id))), grid = { gridTemplateColumns: cols.map((c) => c.w).join(' ') };
  const small = useMedia('(max-width: 899px)'); // the wide table scrolls sideways on phones
  const list = useMemo(() => [...rows].sort((a, b) => { const x = a[sort.by], y = b[sort.by]; return (x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : 1) * sort.dir; }), [rows, sort]);
  return (
    <div role="table" aria-label="Players" className={cx('flex h-full min-h-0 flex-col text-[0.82rem]', small && 'min-w-[58rem]')}>
      <div role="row" className="grid h-9 shrink-0 items-center gap-3 border-b border-white/8 px-4 text-[0.76rem] font-medium text-dim" style={grid}>
        {cols.map((c) => <button key={c.id} type="button" role="columnheader" aria-sort={sort.by === c.id ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'} onClick={() => setSort((s) => ({ by: c.id, dir: s.by === c.id && s.dir === 1 ? -1 : 1 }))} className={cx('t-ui flex items-center gap-1 text-left transition-colors hover:text-white', sort.by === c.id && 'text-white')}>{c.label}{sort.by === c.id && (sort.dir > 0 ? <ArrowUp size="0.95em" className="text-accent" /> : <ArrowDown size="0.95em" className="text-accent" />)}</button>)}
      </div>
      <div role="rowgroup" className="min-h-0 flex-1 overflow-auto">
        {list.map((p) => (
          <button key={p.id} type="button" role="row" aria-selected={p.id === sel} onClick={() => select(p.id === sel ? null : p.id)} style={grid}
            className={cx('t-ui relative grid h-[2.4rem] w-full items-center gap-3 border-b border-white/[0.04] px-4 text-left transition-colors', p.id === sel ? 'bg-accent/13 before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-accent before:shadow-[0_0_10px_var(--accent)]' : 'hover:bg-white/[0.035]', !p.alive && 'opacity-50')}>
            {cols.map((c) => <span key={c.id} role="cell" className="min-w-0 truncate">{c.id === 'id' ? <span className="num text-mute">{p.id}</span> : c.id === 'name' ? <b className="font-semibold text-[#edf1f5]">{p.name}</b> : c.id === 'team' ? <TeamTag team={p.team} /> : c.id === 'health' ? <HealthBar v={p.health} /> : c.id === 'weapon' ? <span className="text-[#c5cdd6]">{p.weapon}</span> : c.id === 'distance' ? <span className="num">{p.distance.toFixed(1)} m</span> : c.id === 'vis' ? <span className={cx('inline-flex items-center gap-1.5', VIS_TONE[p.vis])}><i className="size-1.5 rounded-full bg-current" />{VIS_NAMES[p.vis]}</span> : c.id === 'behavior' ? <span className="capitalize text-[#c5cdd6]">{p.behavior}</span> : <span className={p.alive ? 'text-[#c5cdd6]' : 'text-accent'}>{p.action}</span>}</span>)}
          </button>))}
        {!list.length && <div className="grid h-32 place-items-center text-mute"><span className="flex items-center gap-2"><EyeOff size="1.2em" />No players match.</span></div>}
      </div>
    </div>
  );
}

export function PlayerDetails({ compact }: { compact?: boolean }) {
  const id = useApp((s) => s.selectedId), p = useSim((s) => (s.worldId === 'compound' ? s.players.find((x) => x.id === id) : undefined));
  if (!p) return <div className="grid h-full min-h-40 place-items-center p-6 text-center text-mute"><span><UserRound size="2rem" strokeWidth={1.3} className="mx-auto mb-2 opacity-60" />Select a player to see details and highlight them in the 3D view.</span></div>;
  const f: [string, React.ReactNode][] = [['Player ID', p.id], ['Weapon', p.weapon], ['Distance', `${p.distance.toFixed(1)} m`], ['Position', `${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`], ['Line of sight', p.los ? 'Clear' : 'Blocked'], ['Visibility', <span className={VIS_TONE[p.vis]}>{VIS_NAMES[p.vis]}</span>], ['Action', p.action]];
  return (
    <div className="p-4">
      <div className="flex items-center gap-3"><span className={cx('grid size-11 place-items-center rounded-lg border border-white/12 bg-linear-to-b from-[#222a36] to-[#131820]', TEAM_TONE[p.team])}><UserRound size="1.5rem" strokeWidth={1.7} /></span><div className="min-w-0 flex-1"><p className="truncate text-[1.05rem] font-bold">{p.name}</p><TeamTag team={p.team} /></div><span className="badge"><i className={cx('dot', p.alive ? 'text-ok' : 'text-accent')} />{p.alive ? 'Alive' : 'Down'}</span></div>
      <div className="mt-3"><HealthBar v={p.health} /></div>
      <dl className="mt-3 divide-y divide-white/[0.05]">{f.map(([k, v]) => <div key={k} className="flex justify-between py-[0.38rem]"><dt className="text-dim">{k}</dt><dd className="num text-[0.8rem]">{v}</dd></div>)}</dl>
      {!compact && <div className="mt-3 space-y-2.5">
        <div><p className="mb-1.5 text-dim">Behavior</p><Select className="w-full" label="Behavior" value={p.behavior as keyof typeof BEHAVIORS} options={BEHAVIORS} onChange={(b) => engine.setBehavior(p.id, b as Behavior)} /></div>
        <div><p className="mb-1.5 text-dim">Team</p><Segmented label="Team" value={p.team} options={TEAM_NAMES} onChange={(t) => engine.setTeam(p.id, t)} /></div>
        <div className="grid grid-cols-[1fr_auto] gap-2 pt-1"><Button variant="accent" icon={Crosshair} onClick={() => { engine.lookAt(p.id); navigate('live'); }}>Show in simulation</Button><Tip text="Remove bot"><Button icon={Trash2} aria-label="Remove bot" onClick={() => engine.removeBot(p.id)} /></Tip></div>
      </div>}
    </div>
  );
}
