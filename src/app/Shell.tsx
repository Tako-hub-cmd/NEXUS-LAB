import { Activity, ChartNoAxesColumn, CircleCheck, CircleX, Crosshair, Eye, FileCog, Hexagon, Info, MonitorCog, PanelTop, Play, Power, Settings as SettingsIcon, Square, Minus, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { keyName } from '@/core/settings';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
import { FrameGraph, NAV } from '@/features/shared';
import { navigate, useApp } from '@/store/app';
import { useActiveConfig, useConfigDirty } from '@/store/configs';
import { clearLog, useLog, type LogKind } from '@/store/log';
import { useSettings } from '@/store/settings';
import { useToasts } from '@/store/toast';
import { Button, Tip, cx } from '@/ui/controls';
import { useOutside } from '@/ui/hooks';
import { LogoMark, Wordmark } from '@/ui/Logo';

function Stat({ icon: Icon, title, sub, onClick, tip, tone }: { icon?: typeof Activity; title: ReactNode; sub: ReactNode; onClick?: () => void; tip: string; tone?: string }) {
  return (
    <Tip text={tip}>
      <button type="button" onClick={onClick} className="t-ui group flex min-w-0 items-center gap-3.5 rounded-lg px-4 py-2 text-left transition-colors hover:bg-white/[0.04] disabled:cursor-default" disabled={!onClick}>
        {Icon ? <Icon size="1.55rem" strokeWidth={1.7} className="t-ui shrink-0 text-[#98a3b0] transition-colors group-hover:text-white" /> : <span className={cx('dot size-3', tone)} />}
        <span className="min-w-0 leading-[1.3]"><span className={cx('block truncate text-[0.83rem] font-semibold', tone ?? 'text-[#eef1f5]')}>{title}</span><span className="block truncate text-[0.78rem] text-dim">{sub}</span></span>
      </button>
    </Tip>
  );
}

const Sep = () => <span className="h-9 w-px shrink-0 bg-white/10" />;

export function TopBar({ onExit }: { onExit: () => void }) {
  const running = useSim((s) => s.running), fps = useSim((s) => s.fps), ms = useSim((s) => s.frameMs), map = useSim((s) => s.mapName), mode = useApp((s) => s.mode), showFps = useSettings((s) => s.settings.performance.showFps);
  const cfg = useActiveConfig(), dirty = useConfigDirty(), [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => { const f = (): void => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  return (
    <header className="relative z-20 flex h-[6.1rem] shrink-0 items-stretch px-2.5 pt-2">
      {/* Cut metal plates behind the content */}
      <svg aria-hidden className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 1672 98">
        <defs>
          <linearGradient id="plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#171c25" /><stop offset="1" stopColor="#0a0d12" /></linearGradient>
          <linearGradient id="cut" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--accent)" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></linearGradient>
        </defs>
        <path d="M420 16H1420L1352 97H352Z" fill="url(#plate)" stroke="rgb(255 255 255/.10)" vectorEffect="non-scaling-stroke" />
        <path d="M22 8H436L362 97H22Q11 97 11 86V19Q11 8 22 8Z" fill="url(#plate)" stroke="rgb(255 255 255/.12)" vectorEffect="non-scaling-stroke" />
        <path d="M436 4 360 97H296L384 4Z" fill="url(#cut)" opacity=".28" /><path d="M444 0 364 97" stroke="var(--accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" style={{ filter: 'drop-shadow(0 0 7px var(--accent))' }} />
        <path d="M1454 0 1376 94M1466 0 1388 94" stroke="rgb(255 255 255/.09)" vectorEffect="non-scaling-stroke" />
        <path d="M1486 8H1650Q1661 8 1661 19V74H1502Q1492 74 1488 64L1478 30Q1474 8 1486 8Z" fill="url(#plate)" stroke="rgb(255 255 255/.09)" vectorEffect="non-scaling-stroke" /><path d="M1590 74H1661V58" fill="none" stroke="var(--accent)" strokeOpacity=".7" vectorEffect="non-scaling-stroke" />
      </svg>
      <button type="button" onClick={() => navigate('dashboard')} aria-label="NEXUS LAB dashboard" className="relative flex w-[22%] min-w-60 items-center gap-4 pl-6 text-left">
        <LogoMark className="h-[3.5rem] shrink-0 drop-shadow-[0_0_14px_color-mix(in_srgb,var(--accent),transparent_55%)]" />
        <span className="leading-tight"><Wordmark className="text-[1.42rem]" /><span className="mt-0.5 block whitespace-nowrap text-[0.66rem] font-medium tracking-[0.05em] text-[#a3adb9]">SEE BEYOND THE GAME.</span></span>
      </button>
      <div className="relative ml-[4%] flex min-w-0 flex-1 items-center gap-1 pt-2 max-[1100px]:hidden">
        <Stat tone={running ? 'text-ok' : 'text-warn'} title={running ? 'CONNECTED' : 'PAUSED'} sub={running ? 'Simulation Online' : 'Simulation Paused'} tip={running ? 'Connected to the built-in simulation. Click to pause.' : 'Click to resume the simulation.'} onClick={() => engine.setRunning(!running)} />
        {showFps && <><Sep /><Stat icon={ChartNoAxesColumn} title={<>FPS: <span className="num">{fps}</span></>} sub={<span className="num">{ms.toFixed(1)} ms</span>} tip="Measured frame rate and frame time" onClick={() => navigate('settings')} /></>}
        <Sep /><Stat icon={Hexagon} title="MAP" sub={map} tip="Loaded environment" />
        <Sep /><Stat icon={PanelTop} title="MODE" sub={mode === 'internal' ? 'Internal' : 'External'} tip="Active interface mode. Click to open the simulation." onClick={() => navigate('live')} />
        <Sep /><Stat icon={SettingsIcon} title="CONFIG" sub={<>{cfg.name}{dirty && <span className="text-warn" title="Unsaved changes"> •</span>}</>} tip={dirty ? 'Active configuration, with unsaved changes' : 'Active configuration'} onClick={() => navigate('configs')} />
      </div>
      <div className="relative ml-auto flex w-[10.5%] min-w-36 items-start justify-evenly pr-1 pt-3.5">
        <Tip text="Hide the panel and show the simulation"><button type="button" aria-label="Minimize to simulation" onClick={() => navigate('live')} className="btn btn-ghost btn-icon"><Minus size="1.35rem" /></button></Tip>
        <Tip text={full ? 'Exit fullscreen' : 'Fullscreen'}><button type="button" aria-label="Toggle fullscreen" onClick={() => void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})} className="btn btn-ghost btn-icon"><Square size="1.1rem" /></button></Tip>
        <Tip text="End session"><button type="button" aria-label="End session" onClick={onExit} className="btn btn-ghost btn-icon !text-accent hover:!bg-accent hover:!text-white"><X size="1.5rem" /></button></Tip>
      </div>
    </header>
  );
}

const Ridge = () => (
  <svg viewBox="0 0 200 170" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
    <defs>
      <radialGradient id="rg" cx=".5" cy=".55" r=".6"><stop offset="0" stopColor="var(--accent)" stopOpacity=".75" /><stop offset=".55" stopColor="var(--accent)" stopOpacity=".2" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient>
      <linearGradient id="rk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2c1418" /><stop offset=".5" stopColor="#0e0b0f" /><stop offset="1" stopColor="#07080b" /></linearGradient>
    </defs>
    <rect width="200" height="170" fill="#0c0b0f" /><rect width="200" height="170" fill="url(#rg)" />
    <path d="M0 102 18 90 30 95 52 76 66 84 84 62 100 44 112 56 124 66 138 80 152 74 170 92 184 86 200 98V170H0Z" fill="url(#rk)" />
    <path d="M100 44 112 56 108 66 118 74 104 84 98 70 90 76 94 60ZM152 74 158 84 150 92 146 82ZM52 76 58 86 48 92 44 84Z" fill="var(--accent)" opacity=".2" />
    <path d="M0 124 26 110 50 120 78 104 106 118 130 106 158 120 182 110 200 118V170H0Z" fill="#08090c" /><path d="M84 62 100 44 112 56" fill="none" stroke="var(--accent)" strokeOpacity=".55" />
  </svg>
);

export function Sidebar({ compact }: { compact?: boolean }) {
  const section = useApp((s) => s.section), esp = useSettings((s) => s.settings.visuals.enabled), i = NAV.findIndex((n) => n.id === section);
  return (
    <nav aria-label="Main" className={cx('relative z-10 flex shrink-0 flex-col overflow-hidden rounded-xl rounded-tl-none border border-white/8 bg-linear-to-b from-[#0e1218]/90 to-[#0a0c11]/90', compact ? 'w-[4.2rem]' : 'w-[13.8rem]')}>
      <div className="relative">
        <span aria-hidden className="t-ui absolute inset-x-0 h-[3.55rem] border-y border-accent/20 bg-linear-to-r from-accent/75 via-accent/25 to-transparent transition-transform duration-300 before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-[#ff6b70] before:shadow-[0_0_16px_2px_var(--accent)]" style={{ transform: `translateY(${i * 100}%)` }} />
        {NAV.map(({ id, label, icon: Icon, hint }) => {
          const on = id === section, b = (
            <button key={id} type="button" aria-current={on ? 'page' : undefined} aria-label={label} onClick={() => navigate(id)} className={cx('group t-ui relative flex h-[3.55rem] w-full items-center gap-5 text-[0.9rem] transition-colors', compact ? 'justify-center' : 'pl-7', on ? 'font-semibold text-white' : 'font-medium text-[#a6b0bc] hover:bg-white/[0.035] hover:text-white')}>
              <Icon size="1.65rem" strokeWidth={1.65} className={cx('t-ui shrink-0 transition-transform group-hover:scale-108', on && 'drop-shadow-[0_0_8px_#ffffff66]')} />
              {!compact && label}
              {id === 'visuals' && esp && <span className={cx('dot absolute size-[0.42rem] text-accent', compact ? 'right-3 top-3' : 'right-6')} title="ESP active" />}
            </button>);
          return <Tip key={id} side="right" text={compact ? label : hint}>{b}</Tip>;
        })}
      </div>
      <div className="min-h-3 flex-1" />
      {!compact && (
        <button type="button" onClick={() => navigate('settings')} className="t-ui relative m-2 h-[10.2rem] shrink-0 overflow-hidden rounded-lg border border-white/12 transition-colors hover:border-accent/50 max-h-[22vh]">
          <Ridge /><span className="absolute inset-x-0 bottom-3.5 text-center leading-snug"><Wordmark className="origin-center text-[1.02rem]" /><span className="num block text-[0.8rem] text-[#b9c1cb]">v{__APP_VERSION__}</span></span>
        </button>
      )}
    </nav>
  );
}

const LOG_ICON: Record<LogKind, typeof Activity> = { system: MonitorCog, simulation: Play, visual: Eye, config: FileCog, combat: Crosshair };
export const LOG_TONE: Record<LogKind, string> = { system: 'text-info', simulation: 'text-ok', visual: 'text-accent', config: 'text-warn', combat: 'text-[#b6a4e8]' };

export function LogList({ kinds, limit = 60 }: { kinds?: LogKind[]; limit?: number }) {
  const all = useLog((s) => s.entries), list = all.filter((e) => !kinds || kinds.includes(e.kind)).slice(0, limit);
  if (!list.length) return <p className="py-6 text-center text-mute">No activity yet.</p>;
  return (
    <ul className="divide-y divide-white/[0.045]">
      {list.map((e) => { const I = LOG_ICON[e.kind]; return <li key={e.id} className="flex items-center gap-3 py-[0.42rem] text-[0.81rem]"><I size="1.1em" className={cx('shrink-0', LOG_TONE[e.kind])} /><span className="min-w-0 flex-1 truncate text-[#cbd3dc]">{e.text}</span><time className="num shrink-0 text-[0.72rem] text-mute">{new Date(e.at).toLocaleTimeString('en-GB')}</time></li>; })}
    </ul>
  );
}

const ago = (ms: number): string => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`; };

export function BottomBar() {
  const keys = useSettings((s) => s.settings.controls.keys), last = useLog((s) => s.entries.find((e) => e.kind !== 'combat')), [now, setNow] = useState(Date.now()), [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useOutside([ref], () => setOpen(false), open);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return (
    <footer ref={ref} className="panel relative z-20 mx-2.5 mb-2.5 flex h-[4.1rem] shrink-0 items-center !overflow-visible">
      <div className="flex items-center gap-5 pl-6 text-[0.84rem] text-[#b9c2cc] max-[1100px]:hidden">
        <span className="text-[0.78rem] font-medium tracking-[0.02em]">ACTIVE KEYS</span>
        {([['menu', 'Menu'], ['radar', 'Radar'], ['esp', 'ESP']] as const).map(([k, l]) => <span key={k} className="flex items-center gap-2.5"><span className="kbd">{keyName(keys[k]) === 'INS' ? 'INSERT' : keyName(keys[k])}</span>= {l}</span>)}
      </div>
      <Tip text="Frame time of the last 240 frames"><div className="relative mx-6 h-full min-w-0 flex-1"><FrameGraph className="h-full w-full [mask-image:linear-gradient(90deg,transparent,#000_18%,#000_82%,transparent)]" /></div></Tip>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="t-ui relative flex h-full w-[28%] min-w-72 items-center gap-3.5 rounded-r-[0.65rem] pl-16 pr-6 text-left text-[0.84rem] text-[#c6ced7] transition-colors hover:text-white">
        <svg aria-hidden className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 490 72"><path d="M44 0H480Q490 0 490 10V62Q490 72 480 72H0Z" fill="rgb(255 255 255/.028)" /><path d="M44 0 0 72" stroke="var(--accent)" strokeOpacity=".7" vectorEffect="non-scaling-stroke" /><path d="M0 72 22 36 60 72Z" fill="var(--accent)" opacity=".16" /></svg>
        <Info size="1.35rem" strokeWidth={1.7} className="relative shrink-0" />
        <span key={last?.id} className="relative min-w-0 flex-1 truncate [animation:slide-in_var(--dur)_var(--ease-ui)]">{last?.text ?? 'Ready'}.</span>
        <span className="num relative shrink-0 text-[0.76rem] text-mute">{last && ago(now - last.at)}</span>
      </button>
      {open && (
        <div className="pop absolute bottom-[calc(100%+0.6rem)] right-0 z-30 w-[28rem] p-4">
          <div className="mb-1 flex items-center justify-between"><h3 className="group-title">Activity log</h3><Button variant="ghost" onClick={clearLog}>Clear</Button></div>
          <div className="max-h-80 overflow-auto pr-2"><LogList /></div>
        </div>
      )}
    </footer>
  );
}

export function Toasts() {
  const items = useToasts((s) => s.items);
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-24 right-4 z-[95] flex flex-col items-end gap-2">
      {items.map((t) => { const I = t.tone === 'ok' ? CircleCheck : t.tone === 'error' ? CircleX : Info; return <div key={t.id} className="pop flex max-w-96 items-start gap-2.5 whitespace-pre-line px-3.5 py-2.5 text-[0.82rem] [animation:slide-in_var(--dur)_var(--ease-ui)]"><I size="1.2em" className={cx('mt-0.5 shrink-0', t.tone === 'ok' ? 'text-ok' : t.tone === 'error' ? 'text-accent' : 'text-info')} />{t.text}</div>; })}
    </div>
  );
}

export function BootScreen() {
  const b = useSim((s) => s.boot);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-base">
      <div className="absolute inset-0 bg-[radial-gradient(50%_45%_at_50%_45%,color-mix(in_srgb,var(--accent),transparent_88%),transparent)]" />
      <div className="relative flex w-80 flex-col items-center">
        <LogoMark className="h-24 drop-shadow-[0_0_30px_color-mix(in_srgb,var(--accent),transparent_45%)]" /><Wordmark className="mt-6 origin-center text-3xl" /><p className="mt-1 text-[0.72rem] tracking-[0.2em] text-dim">SEE BEYOND THE GAME.</p>
        {b.error ? (
          <div role="alert" className="well mt-9 p-4 text-center"><p className="font-semibold text-accent">The 3D view could not start</p><p className="mt-1 text-dim">{b.error}</p><p className="mt-2 text-mute">NEXUS LAB needs a browser with WebGL 2 and hardware acceleration enabled.</p><Button className="mt-3" onClick={() => location.reload()}>Try again</Button></div>
        ) : (
          <>
            <div role="progressbar" aria-valuenow={Math.round(b.progress * 100)} className="mt-9 h-[3px] w-full overflow-hidden rounded bg-white/8"><div className="h-full bg-accent shadow-[0_0_12px_var(--accent)] transition-[width] duration-300" style={{ width: `${b.progress * 100}%` }} /></div>
            <div className="mt-3 flex w-full justify-between text-[0.76rem] text-dim"><span>{b.step}</span><span className="num">{Math.round(b.progress * 100)}%</span></div>
          </>
        )}
      </div>
    </div>
  );
}

export const ExitScreen = ({ onResume }: { onResume: () => void }) => (
  <div className="fixed inset-0 z-50 grid place-items-center bg-base [animation:pop_0.3s]">
    <div className="text-center"><LogoMark mono className="mx-auto h-20" /><h1 className="title mt-6 text-xl">Session ended</h1><p className="mt-2 text-dim">The simulation is paused. Settings and configurations are saved in this browser.</p><Button variant="accent" icon={Power} className="mt-6" onClick={onResume}>Start session</Button></div>
  </div>
);
