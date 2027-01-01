import { Crosshair, Gamepad2, House, Play, RotateCcw, Skull } from 'lucide-react';
import { keyName, type KeyAction } from '@/core/settings';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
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
      {perf.showFps && <span className="num absolute left-6 top-4 text-[0.78rem] text-[#cfd6de]">{fps} FPS</span>}
      {!p.alive && <div className="absolute inset-x-0 top-[38%] text-center"><p className="title text-2xl text-accent">Eliminated</p><p className="mt-1 text-[#d5dce3]">Respawning</p></div>}
    </div>
  );
}

const HINTS: [KeyAction[], string][] = [[['forward', 'left', 'back', 'right'], 'Move'], [['sprint'], 'Sprint'], [['jump'], 'Jump'], [['crouch'], 'Crouch'], [['reload'], 'Reload'], [['thirdPerson'], 'Third person'], [['menu'], 'Menu'], [['mode'], 'Switch mode']];

/** Invitation to take control, shown while nobody steers the operator. */
export function PlayPrompt({ compact }: { compact?: boolean }) {
  const keys = useSettings((s) => s.settings.controls.keys);
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="glass pointer-events-auto rounded-xl border border-white/12 p-5 text-center shadow-2xl [animation:pop_var(--dur)]">
        <Button variant="accent" icon={Gamepad2} className="!h-10 !px-6 !text-[0.95rem]" onClick={() => engine.control()}>Play simulation</Button>
        {!compact && <div className="mt-4 grid grid-cols-2 gap-x-7 gap-y-1.5 text-left text-[0.8rem] text-[#c3cbd5]">{HINTS.map(([k, t]) => <span key={t} className="flex items-center justify-between gap-5">{t}<span className="num text-white">{k.map((a) => keyName(keys[a])).join(' ')}</span></span>)}<span className="flex justify-between gap-5">Fire<span className="num text-white">LMB</span></span><span className="flex justify-between gap-5">Aim<span className="num text-white">RMB</span></span></div>}
      </div>
    </div>
  );
}

export function PauseMenu() {
  return (
    <div role="dialog" aria-label="Pause menu" className="absolute inset-0 z-[60] grid place-items-center bg-[#07090c]/75 [animation:pop_var(--dur)]">
      <div className="panel w-72 p-5 text-center"><LogoMark className="mx-auto h-11" /><h2 className="title mt-3 text-lg">Paused</h2>
        <div className="mt-4 grid gap-2"><Button variant="accent" icon={Play} onClick={() => engine.control()}>Resume</Button><Button icon={RotateCcw} onClick={() => { engine.restart(); engine.control(); }}>Restart</Button><Button icon={House} onClick={() => { useSim.setState({ pauseMenu: false }); navigate('dashboard'); }}>Dashboard</Button></div>
      </div>
    </div>
  );
}
export const usePlaying = (): boolean => { const c = useSim((s) => s.controlled), m = useApp((s) => s.menuOpen); return c && !m; };
