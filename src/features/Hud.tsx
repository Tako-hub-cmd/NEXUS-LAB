import { Crosshair, Eye, Gamepad2, House, Play, RotateCcw, Skull } from 'lucide-react';
import { keyName, type KeyAction } from '@/core/settings';
import { engine } from '@/engine/Engine';
import { useGame } from '@/engine/game';
import { useSim } from '@/engine/store';
import { activeFeatures } from './active';
import { WEAPON } from '@/sim/Weapon';
import { navigate, useApp } from '@/store/app';
import { useSettings } from '@/store/settings';
import { Button, cx } from '@/ui/controls';
import { LogoMark } from '@/ui/Logo';
import { TEAM_TONE } from './players';

export function Hud() {
  const p = useSim((s) => s.player), kills = useSim((s) => s.kills), fps = useSim((s) => s.fps), perf = useSettings((s) => s.settings.performance);
  return (
    <div className="pointer-events-none absolute inset-0 [text-shadow:0_1px_4px_#000]">
      <div className="absolute bottom-5 left-6 w-52"><div className="flex items-end justify-between"><span className="text-[0.78rem] font-semibold text-[#c5cdd6]">Health</span><span className="num text-[1.7rem] font-bold leading-none">{p.health}</span></div><div className="mt-1.5 h-1 overflow-hidden rounded bg-black/60"><i className={cx('block h-full transition-[width] duration-200', p.health > 35 ? 'bg-[#e9edf1]' : 'bg-accent')} style={{ width: `${p.health}%` }} /></div></div>
      <div className="absolute bottom-5 right-6 text-right"><p className="text-[0.78rem] font-semibold text-[#c5cdd6]">{WEAPON.name}</p><p className="num mt-1 leading-none"><span className={cx('text-[2rem] font-bold', p.ammo <= 6 && 'text-accent')}>{p.ammo}</span><span className="text-[1rem] text-[#bfc8d1]"> / {p.reserve}</span></p>{p.reloading > 0 && <div className="ml-auto mt-2 h-1 w-28 overflow-hidden rounded bg-black/60"><i className="block h-full bg-warn" style={{ width: `${(1 - p.reloading) * 100}%` }} /></div>}</div>
      <ul className="absolute right-5 top-4 space-y-1.5">{kills.map((k) => <li key={k.id} className="glass ml-auto flex w-fit items-center gap-2.5 rounded-md border border-white/8 px-3 py-1 text-[0.8rem] font-semibold [animation:slide-in_var(--dur)_var(--ease-ui)]"><span className={TEAM_TONE[k.killerTeam]}>{k.killer}</span>{k.head ? <Skull size="1.05em" className="text-warn" /> : <Crosshair size="1.05em" className="text-dim" />}<span className={TEAM_TONE[k.victimTeam]}>{k.victim}</span></li>)}</ul>
      <Status />
      {perf.showFps && <span className="num absolute left-6 top-4 text-[0.78rem] text-[#cfd6de]">{fps} FPS</span>}
      {!p.alive && <div className="absolute inset-x-0 top-[38%] text-center"><p className="title text-2xl text-accent">Eliminated</p><p className="mt-1 text-[#d5dce3]">Respawning</p></div>}
    </div>
  );
}

/** Stamina, interaction prompt, messages, admin warning and the list of active features. */
function Status() {
  const { stamina, focus, notices, admin } = useGame(), s = useSettings((x) => x.settings), on = activeFeatures(s), playing = useSim((x) => x.controlled);
  return (
    <>
      <div className="absolute bottom-3 left-6 h-[3px] w-52 overflow-hidden rounded bg-black/60"><i className={cx('block h-full transition-[width] duration-200', stamina > 20 ? 'bg-info' : 'bg-warn')} style={{ width: `${stamina}%` }} /></div>
      {playing && focus && <div data-testid="use-prompt" className="glass absolute left-1/2 top-[58%] flex -translate-x-1/2 items-center gap-3 overflow-hidden rounded-md border border-white/12 px-3 py-1.5 text-[0.84rem] font-medium"><span className="kbd">{keyName(s.controls.keys.interact)}</span>{focus.kind === 'item' ? 'Take' : focus.kind === 'door' ? (focus.open ? 'Close' : 'Open') : 'Search'} {focus.name}{focus.progress !== null && <i className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-accent transition-transform duration-200" style={{ transform: `scaleX(${focus.progress})` }} />}</div>}
      <ul className="absolute bottom-20 left-6 space-y-1.5">{notices.map((n) => <li key={n.id} className={cx('glass flex w-fit items-center gap-3 rounded-md border px-3 py-1 text-[0.8rem] font-medium [animation:pop_var(--dur)]', n.kind === 'server' ? 'border-accent/40' : 'border-white/8')}><i className={cx('dot size-1.5', n.kind === 'server' ? 'text-accent' : n.kind === 'loot' ? 'text-warn' : 'text-ok')} />{n.text}{n.note && <span className="num text-warn">{n.note}</span>}</li>)}</ul>
      {s.world.adminAlert && admin.active && <div role="alert" className="glass absolute left-1/2 top-16 flex -translate-x-1/2 items-center gap-2.5 rounded-md border border-warn/45 px-3.5 py-1.5 text-[0.82rem] font-semibold text-warn"><Eye size="1.15em" />{admin.name} is spectating<span className="num text-[#e8dcc0]">{Math.round(admin.distance)} m</span></div>}
      {s.visuals.featureList && on.length > 0 && <ul aria-label="Active features" className="absolute right-0 top-48 text-right text-[0.78rem] font-semibold">{on.map((f) => <li key={f} className="border-r-2 border-accent bg-linear-to-l from-black/55 to-transparent py-[0.12rem] pl-6 pr-3">{f}</li>)}</ul>}
    </>
  );
}

const HINTS: [KeyAction[], string][] = [[['forward', 'left', 'back', 'right'], 'Move'], [['sprint'], 'Sprint'], [['jump'], 'Jump'], [['crouch'], 'Crouch'], [['reload'], 'Reload'], [['thirdPerson'], 'Third person'], [['interact'], 'Interact'], [['panic'], 'Panic key'], [['menu'], 'Menu'], [['mode'], 'Switch mode']];

/** Invitation to take control, shown while nobody steers the operator. */
export function PlayPrompt({ compact }: { compact?: boolean }) {
  const keys = useSettings((s) => s.settings.controls.keys);
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="glass pointer-events-auto rounded-xl border border-white/12 p-5 text-center shadow-2xl [animation:pop_var(--dur)]">
        <Button variant="accent" icon={Gamepad2} className="!h-10 !px-6 !text-[0.95rem]" onClick={() => engine.control()}>Play simulation</Button>
        {!compact && <div className="mt-4 grid grid-cols-2 gap-x-7 gap-y-1.5 text-left text-[0.8rem] text-[#c3cbd5]">{HINTS.filter(([k]) => k[0] !== 'mode' || !useApp.getState().standalone).map(([k, t]) => <span key={t} className="flex items-center justify-between gap-5">{t}<span className="num text-white">{k.map((a) => keyName(keys[a])).join(' ')}</span></span>)}<span className="flex justify-between gap-5">Fire<span className="num text-white">LMB</span></span><span className="flex justify-between gap-5">Aim<span className="num text-white">RMB</span></span></div>}
      </div>
    </div>
  );
}

export function PauseMenu() {
  return (
    <div role="dialog" aria-label="Pause menu" className="absolute inset-0 z-[5000] grid place-items-center bg-[#07090c]/75 [animation:pop_var(--dur)]">
      <div className="panel w-72 p-5 text-center"><LogoMark className="mx-auto h-11" /><h2 className="title mt-3 text-lg">Paused</h2>
        <div className="mt-4 grid gap-2"><Button variant="accent" icon={Play} onClick={() => engine.control()}>Resume</Button><Button icon={RotateCcw} onClick={() => { engine.restart(); engine.control(); }}>Restart</Button>{useApp.getState().standalone ? <Button icon={House} onClick={() => engine.toggleMenu()}>Open menu</Button> : <Button icon={House} onClick={() => { useSim.setState({ pauseMenu: false }); navigate('dashboard'); }}>Dashboard</Button>}</div>
      </div>
    </div>
  );
}
export const usePlaying = (): boolean => { const c = useSim((s) => s.controlled), m = useApp((s) => s.menuOpen); return c && !m; };
