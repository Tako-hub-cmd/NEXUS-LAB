import { Activity, Crosshair, Eye, FolderCog, MonitorPlay, Radar, SlidersHorizontal, UserRound, Users, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useSim } from '@/engine/store';
import { GroupColumns, SearchField, useFeatureSearch } from '@/features/controls';
import { Hud, PauseMenu, PlayPrompt } from '@/features/Hud';
import { ConfigList } from '@/features/internal/InternalMenu';
import { Internal, ModeSwitch, RadarWindow } from '@/features/internal/InternalView';
import { PlayerDetails, PlayerTable } from '@/features/players';
import { useApp } from '@/store/app';
import { useActiveConfig } from '@/store/configs';
import { setSetting, useSettings } from '@/store/settings';
import { Toggle, cx } from '@/ui/controls';
import { FloatingWindow } from '@/ui/FloatingWindow';
import { useMedia } from '@/ui/hooks';
import { LogoMark } from '@/ui/Logo';
import { Viewport } from '@/ui/views';
import type { Tab } from '@/features/catalog';

const EXT_TABS: { id: Tab | 'configs'; label: string; icon: LucideIcon }[] = [{ id: 'visuals', label: 'Visuals', icon: Eye }, { id: 'aim', label: 'Aim', icon: Crosshair }, { id: 'radar', label: 'Radar', icon: Radar }, { id: 'misc', label: 'Misc', icon: SlidersHorizontal }, { id: 'configs', label: 'Configs', icon: FolderCog }];

function ControlPanel({ hidden, onMinimize }: { hidden: boolean; onMinimize: () => void }) {
  const [tab, setTab] = useState<Tab | 'configs'>('visuals'), { query, setQuery, results } = useFeatureSearch(), esp = useSettings((s) => s.settings.visuals.enabled);
  return (
    <FloatingWindow id="ext-panel" title="NEXUS LAB External" icon={SlidersHorizontal} chrome="desktop" hidden={hidden} min={{ w: 330, h: 320 }} onMinimize={onMinimize} initial={(w, h) => ({ x: w * 0.65, y: h * 0.02, w: w * 0.34, h: h * 0.96 })} body="flex flex-col">
      <div className="flex items-center gap-3 border-b border-white/6 bg-[#10151c] px-3 py-2"><LogoMark className="h-7" /><SearchField value={query} onChange={setQuery} placeholder="Search settings" className="min-w-0 flex-1" /><span className="text-dim">ESP</span><Toggle label="ESP" value={esp} onChange={(v) => setSetting('visuals.enabled', v)} /></div>
      <div role="tablist" className="flex shrink-0 border-b border-white/6 bg-[#0e1319]">{EXT_TABS.map(({ id, label }) => <button key={id} role="tab" type="button" aria-selected={id === tab} onClick={() => { setTab(id); setQuery(''); }} className={cx('t-ui relative h-9 flex-1 font-medium transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:origin-center after:bg-accent after:transition-transform after:duration-200', id === tab ? 'text-white after:scale-x-100' : 'text-mute hover:text-white after:scale-x-0')}>{label}</button>)}</div>
      <div className="min-h-0 flex-1 overflow-auto p-2.5">{results ?? (tab === 'configs' ? <ConfigList /> : <GroupColumns tab={tab} cols={1} />)}</div>
    </FloatingWindow>
  );
}

type Win = 'game' | 'panel' | 'radar' | 'players' | 'info';
const WINS: { id: Win; label: string; icon: LucideIcon }[] = [{ id: 'game', label: 'Simulation', icon: MonitorPlay }, { id: 'panel', label: 'Control panel', icon: SlidersHorizontal }, { id: 'radar', label: 'Radar', icon: Radar }, { id: 'players', label: 'Players', icon: Users }, { id: 'info', label: 'Player info', icon: UserRound }];

function External() {
  const [min, setMin] = useState<Win[]>(['info']), rows = useSim((s) => s.players), { controlled, pauseMenu, running } = useSim(), radar = useSettings((s) => s.settings.radar.enabled), sel = useApp((s) => s.selectedId), cfg = useActiveConfig(), [seen, setSeen] = useState(sel);
  if (sel !== seen) { setSeen(sel); if (sel) setMin(min.filter((m) => m !== 'info')); }
  const hide = (w: Win): boolean => min.includes(w), toggle = (w: Win): void => { if (w === 'radar' && !radar) { setSetting('radar.enabled', true); setMin(min.filter((m) => m !== w)); } else setMin(hide(w) ? min.filter((m) => m !== w) : [...min, w]); };
  const win = (id: Win, title: string, icon: LucideIcon, r: [number, number, number, number], body: ReactNode, mn = { w: 260, h: 180 }): ReactNode => <FloatingWindow id={`ext-${id}`} title={title} icon={icon} chrome="desktop" hidden={hide(id)} min={mn} onMinimize={() => toggle(id)} initial={(w, h) => ({ x: w * r[0], y: h * r[1], w: w * r[2], h: h * r[3] })}>{body}</FloatingWindow>;
  return (
    <div className="panel flex h-full flex-col !overflow-hidden">
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[radial-gradient(90%_80%_at_30%_10%,#1a222e,#0a0d12)]">
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(#ffffff06_1px,transparent_1px),linear-gradient(90deg,#ffffff06_1px,transparent_1px)] bg-[size:3rem_3rem]" /><LogoMark mono className="absolute left-1/2 top-1/2 h-40 -translate-x-1/2 -translate-y-1/2 opacity-20" />
        {win('game', 'Simulation', MonitorPlay, [0.01, 0.02, 0.63, 0.61], <Viewport className="absolute inset-0" opts={{ playable: true }}><Hud />{!controlled && !pauseMenu && <PlayPrompt compact />}{pauseMenu && <PauseMenu />}</Viewport>, { w: 360, h: 240 })}
        <ControlPanel hidden={hide('panel')} onMinimize={() => toggle('panel')} />
        {radar && <RadarWindow desktop hidden={hide('radar')} onMinimize={() => toggle('radar')} />}
        {win('players', 'Players', Users, [0.24, 0.65, 0.4, 0.33], <PlayerTable rows={rows} compact />, { w: 380, h: 180 })}
        {win('info', 'Player info', UserRound, [0.42, 0.06, 0.2, 0.5], <div className="h-full overflow-auto"><PlayerDetails compact /></div>)}
      </div>
      <div className="flex h-12 shrink-0 items-center gap-1.5 border-t border-white/8 bg-[#0c1016] px-3">
        {WINS.map(({ id, label, icon: I }) => { const on = !hide(id) && (id !== 'radar' || radar); return <button key={id} type="button" aria-pressed={on} onClick={() => toggle(id)} className={cx('t-ui relative flex h-8 items-center gap-2 rounded-md px-3 text-[0.8rem] font-medium transition-colors after:absolute after:inset-x-3 after:-bottom-[3px] after:h-[2px] after:rounded after:transition-colors', on ? 'bg-white/8 text-white after:bg-accent' : 'text-mute hover:bg-white/5 hover:text-white after:bg-white/15')}><I size="1.15em" />{label}</button>; })}
        <span className="ml-auto flex items-center gap-2 text-[0.78rem] text-dim"><Activity size="1.1em" className={running ? 'text-ok' : 'text-warn'} />{running ? 'Synchronized' : 'Paused'} with config {cfg.name}</span><ModeSwitch className="ml-3" />
      </div>
    </div>
  );
}

export default function Live() {
  const mode = useApp((s) => s.mode), touch = useMedia('(max-width: 899px)');
  if (touch) return <div className="panel relative h-full !overflow-hidden"><Viewport className="absolute inset-0"><div className="glass absolute inset-x-4 bottom-4 rounded-lg border border-white/12 p-3 text-center text-dim">Playing needs a keyboard and mouse. On this device the simulation runs as a live view.</div></Viewport></div>;
  return mode === 'internal' ? <Internal /> : <External />;
}
