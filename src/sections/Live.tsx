import { Activity, AppWindow, Crosshair, Eye, FolderCog, Layers, Maximize2, Minimize2, MonitorPlay, PanelsTopLeft, Radar, Save, SlidersHorizontal, UserRound, Users, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { keyName } from '@/core/settings';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
import { GroupColumns, SearchField, useFeatureSearch } from '@/features/controls';
import { EspPreview } from '@/features/EspPreview';
import { Hud, PauseMenu, PlayPrompt } from '@/features/Hud';
import { PlayerDetails, PlayerTable } from '@/features/players';
import { AimScope, RadarCanvas } from '@/features/shared';
import { setMenuOpen, setMode, useApp, type Mode } from '@/store/app';
import { loadConfig, saveConfig, useActiveConfig, useConfigDirty, useConfigs } from '@/store/configs';
import { setSetting, useSettings } from '@/store/settings';
import { toast } from '@/store/toast';
import { Button, Segmented, Tip, Toggle, cx } from '@/ui/controls';
import { FloatingWindow } from '@/ui/FloatingWindow';
import { useMedia } from '@/ui/hooks';
import { LogoMark, Wordmark } from '@/ui/Logo';
import { Viewport } from '@/ui/views';
import type { Tab } from '@/features/catalog';

const TABS: { id: Tab | 'configs'; label: string; icon: LucideIcon }[] = [{ id: 'visuals', label: 'Visuals', icon: Eye }, { id: 'aim', label: 'Aim', icon: Crosshair }, { id: 'radar', label: 'Radar', icon: Radar }, { id: 'misc', label: 'Misc', icon: SlidersHorizontal }, { id: 'configs', label: 'Configs', icon: FolderCog }];

export const ModeSwitch = ({ className }: { className?: string }) => {
  const mode = useApp((s) => s.mode);
  return <Segmented<Mode> className={cx('w-60', className)} label="Interface mode" value={mode} onChange={(m) => { engine.release(); setMode(m); }} options={{ internal: <><Layers size="1.1em" />Internal</>, external: <><AppWindow size="1.1em" />External</> }} />;
};

function ConfigList() {
  const { configs } = useConfigs(), active = useActiveConfig(), dirty = useConfigDirty();
  return (
    <div className="well p-2">
      {configs.map((c) => (
        <div key={c.id} className={cx('t-ui flex h-10 items-center gap-3 rounded-md px-3 transition-colors', c.id === active.id ? 'bg-accent/12' : 'hover:bg-white/[0.04]')}>
          <i className={cx('dot size-1.5', c.id === active.id ? 'text-accent' : 'text-mute')} /><span className="min-w-0 flex-1 truncate font-medium">{c.name}</span><span className="text-[0.76rem] capitalize text-mute">{c.mode}</span>
          {c.id === active.id && <Button className="!h-7" icon={Save} disabled={!dirty} onClick={() => { saveConfig(c.id); toast(`“${c.name}” saved`); }}>Save</Button>}
          {(c.id !== active.id || dirty) && <Button className="!h-7" onClick={() => { loadConfig(c.id); toast(`“${c.name}” loaded`); }}>{c.id === active.id ? 'Revert' : 'Load'}</Button>}
        </div>))}
    </div>
  );
}

function InternalMenu() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('visuals'), { query, setQuery, results } = useFeatureSearch(), keys = useSettings((s) => s.settings.controls.keys), bots = useSim((s) => s.players.filter((p) => p.alive).length), fps = useSim((s) => s.fps), cfg = useActiveConfig(), dirty = useConfigDirty();
  const i = TABS.findIndex((t) => t.id === tab);
  return (
    <FloatingWindow id="menu" title={<span className="flex items-center gap-3"><LogoMark className="h-6" /><Wordmark className="text-[0.98rem]" /></span>} min={{ w: 620, h: 400 }} initial={(w, h) => { const W = Math.min(1120, w * 0.8), H = Math.min(720, h * 0.84); return { x: (w - W) / 2, y: (h - H) / 2, w: W, h: H }; }}
      onClose={() => setMenuOpen(false)} actions={<SearchField value={query} onChange={setQuery} placeholder="Search settings" className="mr-1 !h-7 w-52" />} body="flex flex-col">
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Menu" className="relative w-[8.6rem] shrink-0 border-r border-white/[0.06] bg-black/25 py-2">
          <span aria-hidden className={cx('t-ui absolute inset-x-0 h-11 border-l-[3px] border-accent bg-linear-to-r from-accent/35 to-transparent transition-transform', !!results && 'opacity-0')} style={{ transform: `translateY(${i * 100}%)` }} />
          {TABS.map(({ id, label, icon: I }) => <button key={id} type="button" aria-current={id === tab ? 'page' : undefined} onClick={() => { setTab(id); setQuery(''); }} className={cx('t-ui relative flex h-11 w-full items-center gap-3 pl-5 font-medium transition-colors', id === tab && !results ? 'text-white' : 'text-dim hover:text-white')}><I size="1.25rem" strokeWidth={1.75} />{label}</button>)}
        </nav>
        <div key={results ? 'search' : tab} className="enter min-h-0 min-w-0 flex-1 overflow-auto p-2.5">
          {results ?? (tab === 'configs' ? <ConfigList /> : tab === 'visuals' ? <div className="grid grid-cols-[minmax(0,2fr)_minmax(12rem,0.85fr)] gap-2.5"><GroupColumns tab="visuals" /><div className="sticky top-0 h-[min(32rem,62vh)]"><EspPreview className="h-full" /></div></div>
            : tab === 'aim' ? <div className="grid grid-cols-[minmax(0,2fr)_minmax(12rem,0.85fr)] gap-2.5"><GroupColumns tab="aim" /><div className="well p-4"><AimScope className="aspect-square w-full" /></div></div>
            : tab === 'radar' ? <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(13rem,1fr)] gap-2.5"><GroupColumns tab="radar" cols={1} /><div className="well p-4"><RadarCanvas round className="aspect-square w-full" /></div></div> : <GroupColumns tab="misc" />)}
        </div>
      </div>
      <footer className="flex h-9 shrink-0 items-center gap-5 border-t border-white/[0.06] bg-black/30 px-4 text-[0.76rem] text-dim"><span className="flex items-center gap-2 text-ok"><i className="dot size-1.5" />Attached to simulation</span><span><b className="num font-medium text-[#dfe5eb]">{bots}</b> bots</span><span><b className="num font-medium text-[#dfe5eb]">{fps}</b> FPS</span><span className="truncate">Config <b className="font-medium text-[#dfe5eb]">{cfg.name}</b>{dirty && <span className="text-warn"> modified</span>}</span><span className="ml-auto pr-3">{keyName(keys.menu)} to close</span></footer>
    </FloatingWindow>
  );
}

function RadarWindow({ desktop, hidden, onMinimize }: { desktop?: boolean; hidden?: boolean; onMinimize?: () => void }) {
  const big = useApp((s) => s.radarExpanded);
  return (
    <FloatingWindow key={big ? 'big' : 'small'} id={`${desktop ? 'ext' : 'int'}-radar${big ? '-big' : ''}`} title="Radar" icon={Radar} chrome={desktop ? 'desktop' : 'overlay'} hidden={hidden} min={{ w: 180, h: 200 }} onMinimize={onMinimize} onClose={() => setSetting('radar.enabled', false)}
      initial={(w, h) => { if (big) { const s = Math.min(w, h) * 0.8; return { x: (w - s) / 2, y: (h - s) / 2, w: s, h: s }; } const s = Math.max(200, h * 0.27); return desktop ? { x: w * 0.01, y: h * 0.65, w: w * 0.22, h: h * 0.33 } : { x: 20, y: 46, w: s, h: s + 44 }; }}
      actions={<Tip text={big ? 'Normal size' : 'Enlarge'}><button type="button" aria-label="Toggle radar size" onClick={() => useApp.setState({ radarExpanded: !big })} className="btn btn-ghost !h-7 !w-7 !p-0">{big ? <Minimize2 size="1.05em" /> : <Maximize2 size="1.05em" />}</button></Tip>}>
      <RadarCanvas className="absolute inset-0 h-full w-full" />
    </FloatingWindow>
  );
}

function Internal() {
  const menu = useApp((s) => s.menuOpen), radar = useSettings((s) => s.settings.radar.enabled), { controlled, pauseMenu } = useSim();
  return (
    <div className="panel relative h-full !overflow-hidden">
      <Viewport className="absolute inset-0" opts={{ playable: true }}>
        <Hud />
        {radar && <RadarWindow />}
        {menu && !controlled && <div aria-hidden className="pointer-events-none absolute inset-0 bg-[#07090c]/45 [animation:pop_var(--dur)]" />}
        {!controlled && !menu && !pauseMenu && <PlayPrompt />}
        {menu && !controlled && <InternalMenu />}
        {!controlled && <div className="absolute left-1/2 top-3 z-[5] flex -translate-x-1/2 gap-2"><ModeSwitch className="glass" />{menu && <Button icon={MonitorPlay} variant="accent" onClick={() => { setMenuOpen(false); engine.control(); }}>Play</Button>}{!menu && <Button icon={PanelsTopLeft} onClick={() => setMenuOpen(true)}>Open menu</Button>}</div>}
        {pauseMenu && <PauseMenu />}
      </Viewport>
    </div>
  );
}

function ControlPanel({ hidden, onMinimize }: { hidden: boolean; onMinimize: () => void }) {
  const [tab, setTab] = useState<Tab | 'configs'>('visuals'), { query, setQuery, results } = useFeatureSearch(), esp = useSettings((s) => s.settings.visuals.enabled);
  return (
    <FloatingWindow id="ext-panel" title="NEXUS LAB External" icon={SlidersHorizontal} chrome="desktop" hidden={hidden} min={{ w: 330, h: 320 }} onMinimize={onMinimize} initial={(w, h) => ({ x: w * 0.65, y: h * 0.02, w: w * 0.34, h: h * 0.96 })} body="flex flex-col">
      <div className="flex items-center gap-3 border-b border-white/6 bg-[#10151c] px-3 py-2"><LogoMark className="h-7" /><SearchField value={query} onChange={setQuery} placeholder="Search settings" className="min-w-0 flex-1" /><span className="text-dim">ESP</span><Toggle label="ESP" value={esp} onChange={(v) => setSetting('visuals.enabled', v)} /></div>
      <div role="tablist" className="flex shrink-0 border-b border-white/6 bg-[#0e1319]">{TABS.map(({ id, label }) => <button key={id} role="tab" type="button" aria-selected={id === tab} onClick={() => { setTab(id); setQuery(''); }} className={cx('t-ui relative h-9 flex-1 font-medium transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:origin-center after:bg-accent after:transition-transform after:duration-200', id === tab ? 'text-white after:scale-x-100' : 'text-mute hover:text-white after:scale-x-0')}>{label}</button>)}</div>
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
  const mode = useApp((s) => s.mode), touch = useMedia('(pointer: coarse) and (max-width: 899px)');
  if (touch) return <div className="panel relative h-full !overflow-hidden"><Viewport className="absolute inset-0"><div className="glass absolute inset-x-4 bottom-4 rounded-lg border border-white/12 p-3 text-center text-dim">Playing needs a keyboard and mouse. On this device the simulation runs as a live view.</div></Viewport></div>;
  return mode === 'internal' ? <Internal /> : <External />;
}
