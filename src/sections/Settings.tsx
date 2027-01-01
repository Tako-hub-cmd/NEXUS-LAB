import { Cpu, Gamepad2, Info, MonitorCog, Palette, RotateCcw, SlidersHorizontal, Trash2, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { keyName, type KeyAction } from '@/core/settings';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
import { FrameGraph } from '@/features/shared';
import { clearConfigs } from '@/store/configs';
import { log } from '@/store/log';
import { bindKey, resetSystemSettings, useSettings } from '@/store/settings';
import { toast } from '@/store/toast';
import { Group, SColor, SSelect, SSlider, SToggle, useSetting } from '@/ui/bound';
import { Button, Segmented, cx } from '@/ui/controls';
import { LogoMark, Wordmark } from '@/ui/Logo';
import { Panel } from '@/ui/Panel';

const KEYS: Record<KeyAction, string> = { forward: 'Move forward', back: 'Move back', left: 'Move left', right: 'Move right', sprint: 'Sprint', jump: 'Jump', crouch: 'Crouch', reload: 'Reload', menu: 'Open menu', radar: 'Toggle radar', esp: 'Toggle ESP', thirdPerson: 'Third person', mode: 'Switch interface mode' };

function KeyBind({ action }: { action: KeyAction }) {
  const code = useSettings((s) => s.settings.controls.keys[action]), [wait, setWait] = useState(false);
  useEffect(() => {
    if (!wait) return;
    const f = (e: KeyboardEvent): void => { e.preventDefault(); e.stopPropagation(); setWait(false); if (e.code === 'Escape' || !e.code) return; const clash = bindKey(action, e.code); if (clash) toast(`${keyName(e.code)} was in use. “${KEYS[clash]}” now uses ${keyName(code)}.`, 'info'); };
    const out = (): void => setWait(false);
    window.addEventListener('keydown', f, true); window.addEventListener('pointerdown', out, true);
    return () => { window.removeEventListener('keydown', f, true); window.removeEventListener('pointerdown', out, true); };
  }, [wait, action, code]);
  return <div className="flex h-9 items-center justify-between"><span className="text-[#c6ced8]">{KEYS[action]}</span><button type="button" data-capture aria-label={`${KEYS[action]}: ${keyName(code)}`} onClick={() => setWait(true)} className={cx('kbd min-w-20 transition-colors', wait && '!border-accent !text-accent')}>{wait ? 'Press a key' : keyName(code)}</button></div>;
}

function Danger({ label, text, onConfirm, icon }: { label: string; text: string; onConfirm: () => void; icon: LucideIcon }) {
  const [ask, set] = useState(false);
  return <div className="flex items-center justify-between gap-4 border-b border-white/5 py-3 last:border-0"><div><p className="font-medium">{label}</p><p className="text-[0.78rem] text-mute">{text}</p></div>{ask ? <div className="flex gap-2"><Button onClick={() => set(false)}>Cancel</Button><Button variant="accent" onClick={() => { set(false); onConfirm(); }}>Confirm</Button></div> : <Button icon={icon} onClick={() => set(true)}>{label}</Button>}</div>;
}

const TABS = { interface: ['Interface', Palette, 'Appearance and motion'], simulation: ['Simulation', MonitorCog, 'World and rendering'], controls: ['Controls', Gamepad2, 'Mouse and shortcuts'], performance: ['Performance', Cpu, 'Presets and monitoring'], application: ['Application', Info, 'Version and data'] } as const;
type T = keyof typeof TABS;

function Performance() {
  const s = useSim(), [q, setQ] = useSetting<string>('simulation.quality'), monitor = useSettings((x) => x.settings.performance.monitor);
  const rows: [string, string][] = [['Frame rate', `${s.fps} FPS`], ['Frame time', `${s.frameMs.toFixed(1)} ms`], ['Simulation step', `${s.stepMs.toFixed(2)} ms`], ['Render submission', `${s.drawMs.toFixed(2)} ms`], ['Draw calls', String(s.calls)], ['Triangles', s.triangles.toLocaleString('en-US')], ['Render resolution', s.resolution || 'No view open']];
  return <><Group title="Quality preset"><Segmented className="my-2" label="Quality preset" value={q as 'low'} onChange={setQ} options={{ low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', ...(q === 'custom' && { custom: 'Custom' }) } as Record<'low', string>} /><p className="pb-1 text-[0.78rem] text-mute">Presets set shadows, resolution and draw distance. Changing one of them switches to Custom.</p></Group><Group title="Monitoring"><SToggle path="performance.showFps" label="Show FPS" /><SToggle path="performance.monitor" label="Performance Monitor" />{monitor && <><FrameGraph className="mt-2 h-20 w-full" /><dl className="mt-2 divide-y divide-white/5">{rows.map(([k, v]) => <div key={k} className="flex justify-between py-1.5"><dt className="text-dim">{k}</dt><dd className="num text-[0.8rem]">{v}</dd></div>)}</dl></>}</Group></>;
}

export default function Settings() {
  const [tab, setTab] = useState<T>('interface'), [title, Icon, sub] = TABS[tab];
  return (
    <div className="grid h-full grid-cols-[14rem_minmax(0,1fr)] gap-4 max-[900px]:h-auto max-[900px]:grid-cols-1">
      <Panel icon={SlidersHorizontal} title="Settings" body="p-2">{(Object.keys(TABS) as T[]).map((t) => { const I = TABS[t][1]; return <button key={t} type="button" aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)} className={cx('t-ui flex h-10 w-full items-center gap-3 rounded-md px-3 font-medium transition-colors', t === tab ? 'bg-accent/15 text-white shadow-[inset_2px_0_0_var(--accent)]' : 'text-dim hover:bg-white/[0.04] hover:text-white')}><I size="1.25em" strokeWidth={1.8} />{TABS[t][0]}</button>; })}</Panel>
      <Panel key={tab} icon={Icon} title={title} subtitle={sub} body="overflow-auto p-3" i={1}>
        <div className="grid max-w-5xl grid-cols-2 items-start gap-3 [--lab:9rem] max-[1100px]:grid-cols-1">
          {tab === 'interface' && <><Group title="Theme"><SSelect path="interface.theme" label="Theme" /><SColor path="interface.accent" label="Accent Color" /><SSlider path="interface.opacity" label="Panel Opacity" /></Group><Group title="Layout and motion"><SSlider path="interface.scale" label="UI Scale" /><SSelect path="interface.motion" label="Animations" /></Group></>}
          {tab === 'simulation' && <><Group title="Graphics"><SSelect path="simulation.quality" label="Graphics Quality" /><SSelect path="simulation.shadows" label="Shadow Quality" /><SSlider path="simulation.resolution" label="Resolution" /><SSlider path="simulation.drawDistance" label="Draw Distance" /><SSlider path="simulation.fov" label="Field of View" /><SToggle path="simulation.unlockFps" label="Unlock FPS" tip="Off limits rendering to 60 frames per second" /></Group><Group title="Bots and rules"><SSlider path="simulation.botCount" label="Bot Count" /><SSlider path="simulation.speed" label="Simulation Speed" /><SToggle path="simulation.hostileFire" label="Bots Shoot" /><SToggle path="simulation.playerDamage" label="Player Damage" /><SToggle path="simulation.respawn" label="Respawn" /><SSlider path="simulation.volume" label="Volume" /></Group></>}
          {tab === 'controls' && <><Group title="Keyboard"><p className="pb-1 text-[0.78rem] text-mute">Click a key, then press the new one. Esc cancels.</p>{(Object.keys(KEYS) as KeyAction[]).map((k) => <KeyBind key={k} action={k} />)}</Group><Group title="Mouse"><SSlider path="controls.sensitivity" label="Sensitivity" /><SSlider path="controls.adsSensitivity" label="Aiming Sensitivity" /><SToggle path="controls.invertY" label="Invert Vertical" /></Group></>}
          {tab === 'performance' && <Performance />}
          {tab === 'application' && <><Group title="Data"><Danger icon={RotateCcw} label="Reset settings" text="Interface, simulation, controls and performance return to defaults." onConfirm={() => { resetSystemSettings(); log('system', 'Settings reset'); toast('Settings reset'); }} /><Danger icon={Trash2} label="Clear configurations" text="Deletes all saved configurations and restores the presets." onConfirm={() => { clearConfigs(); toast('Configurations cleared'); }} /><Danger icon={RotateCcw} label="Restart simulation" text="Resets player, bots and effects." onConfirm={() => engine.restart()} /></Group>
            <Group title="About"><div className="flex items-center gap-4 py-3"><LogoMark className="h-12" /><div><Wordmark className="text-lg" /><p className="num text-[0.8rem] text-dim">Version {__APP_VERSION__}</p></div></div><p className="leading-relaxed text-[#b6c0ca]">NEXUS LAB is an independent simulation and learning platform. It looks like a cheat menu, but every function works only inside its own built-in world. It does not connect to, read from or modify other games, processes or anti-cheat systems.</p><p className="mt-2 pb-2 leading-relaxed text-dim">All data stays in this browser.</p></Group></>}
        </div>
      </Panel>
    </div>
  );
}
