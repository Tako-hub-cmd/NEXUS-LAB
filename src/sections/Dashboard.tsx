import {
  Activity, Bone, Crosshair, CircleDot, Eye, Focus, Heart, Maximize2, MapPin, Pause, Play, Radar, RotateCcw, ScanEye, Scan, Settings as SettingsIcon, Shield, Tag, UserRound, Wind, PersonStanding, Gauge, Zap, MonitorCog, Camera,
} from 'lucide-react';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
import { AimScope, RadarCanvas } from '@/features/shared';
import { LogList } from '@/app/Shell';
import { navigate, useApp, type Section } from '@/store/app';
import { useActiveConfig } from '@/store/configs';
import { useSettings } from '@/store/settings';
import { Group, SCheck, SColor, SSelect, SSlider, SToggle, useSetting } from '@/ui/bound';
import { Button, Tip, Toggle, cx } from '@/ui/controls';
import { LogoMark, Wordmark } from '@/ui/Logo';
import { Panel, StatusBadge } from '@/ui/Panel';
import { Viewport } from '@/ui/views';

function VisualsPanel() {
  const [on, set] = useSetting<boolean>('visuals.enabled');
  return (
    <Panel icon={Eye} title="Visuals" subtitle="Enhance your vision." i={0} body="grid grid-cols-[1fr_1fr_0.92fr] gap-2 p-2.5 max-[899px]:grid-cols-1" action={<label className="flex items-center gap-4 pr-2 text-[#b4bdc8]">Master Switch<Toggle large value={on} onChange={set} label="Visuals master switch" /></label>}>
      <Group title="ESP Features" className="row-span-2">
        <div className="space-y-[0.18rem]">
          <SToggle path="visuals.enabled" label="Player ESP" icon={UserRound} tip="Draws the overlays of all players" /><SToggle path="visuals.box.enabled" label="Bounding Boxes" icon={Scan} /><SToggle path="visuals.skeleton.enabled" label="Skeleton ESP" icon={PersonStanding} tip="Follows the animated bones of each character" />
          <SToggle path="visuals.distance.enabled" label="Distance Indicator" icon={MapPin} /><SToggle path="visuals.name.enabled" label="Name ESP" icon={Tag} /><SToggle path="visuals.name.healthBar" label="Health Bar" icon={Heart} />
        </div>
      </Group>
      <div className="row-span-2 flex min-w-0 flex-col gap-2">
        <Group title="Visual Style" className="flex-1"><SSelect path="visuals.box.style" label="Box Style" /><SColor path="visuals.box.color" label="Box Color" tip="Used while the visibility check is off" /><SSlider path="visuals.box.thickness" label="Box Thickness" /><SSlider path="visuals.box.opacity" label="Opacity" /></Group>
        <Group title="Text Style"><SSlider path="visuals.textSize" label="Font Size" /><SToggle path="visuals.textOutline" label="Text Outline" /></Group>
      </div>
      <Group title="Other Visuals" className="row-span-2">
        <SToggle path="visuals.box.visibilityColor" label="Visibility Check" icon={ScanEye} tip="Colours targets by a real line-of-sight test: green is visible, red is behind cover" />
        <SSelect path="visuals.team" label="Team Filter" /><SSlider path="visuals.maxDistance" label="Max Distance" wide /><SToggle path="visuals.showDead" label="Show Dead" /><SToggle path="visuals.showNpcs" label="Show NPCs" tip="Passive bots that never fight" />
      </Group>
    </Panel>
  );
}

function Preview() {
  const running = useSim((s) => s.running), p = useSim((s) => s.player);
  return (
    <section className="panel enter relative min-h-72 overflow-hidden" style={{ '--i': 1 } as React.CSSProperties}>
      <Viewport className="absolute inset-0">
        <div className="pointer-events-none absolute inset-x-4 top-3.5 flex justify-between"><span className="flex items-center gap-2 text-[0.94rem] font-semibold [text-shadow:0_1px_4px_#000]"><span className={cx('dot loop size-3', running ? 'text-accent [animation:blink_1.6s_infinite]' : 'text-warn')} />{running ? 'LIVE' : 'PAUSED'}</span><Wordmark className="text-[1.05rem] [filter:drop-shadow(0_1px_3px_#000)]" /></div>
        <button type="button" aria-label="Open live simulation" onClick={() => navigate('live')} className="group absolute inset-0 grid place-items-center"><span className="glass t-ui flex translate-y-1 items-center gap-2.5 rounded-lg border border-white/15 px-4 py-2.5 font-semibold opacity-0 transition-all group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:opacity-100"><Maximize2 size="1.1em" className="text-accent" />Open live simulation</span></button>
        <div className="pointer-events-none absolute bottom-3.5 left-4 flex items-baseline gap-1.5 [text-shadow:0_1px_4px_#000]"><span className="flex gap-[3px] self-center">{[0, 1, 2].map((i) => <i key={i} className="h-4 w-[4.5px] rounded-t-full bg-[#e9edf1]" />)}</span><span className="num ml-1.5 text-[1.4rem] font-bold leading-none">{p.ammo}</span><span className="num text-[0.9rem] text-[#c4ccd5]">/ {p.reserve}</span></div>
        <div className="absolute bottom-3 right-3 flex gap-1.5">
          <Tip text={running ? 'Pause simulation' : 'Start simulation'}><Button className="glass" aria-label={running ? 'Pause simulation' : 'Start simulation'} icon={running ? Pause : Play} onClick={() => engine.setRunning(!running)} /></Tip>
          <Tip text="Restart simulation"><Button className="glass" aria-label="Restart simulation" icon={RotateCcw} onClick={() => engine.restart()} /></Tip>
        </div>
      </Viewport>
    </section>
  );
}

function AimPanel() {
  const [on] = useSetting<boolean>('aim.assist.enabled');
  return (
    <Panel icon={Crosshair} title="Aim Assist" subtitle="Aim with precision." i={2} body="grid grid-cols-[1.15fr_1fr] items-center gap-4 px-4 py-2 pl-5" action={<StatusBadge on={on} tone="text-accent" />}>
      <div><SToggle path="aim.assist.enabled" label="Aim Assist" tip="Demonstration inside the built-in simulation only" /><SSlider path="aim.assist.fov" label="FOV" /><SSlider path="aim.assist.strength" label="Strength" /><SSelect path="aim.assist.region" label="Target Bone" /><SSlider path="aim.assist.smoothness" label="Smoothness" tip="Higher values correct more slowly" /></div>
      <AimScope className="aspect-square max-h-[12.6rem] w-full justify-self-center" />
    </Panel>
  );
}

function RadarPanel() {
  const [on] = useSetting<boolean>('radar.enabled');
  return (
    <Panel icon={Radar} title="Radar" subtitle="Keep track." i={3} body="grid grid-cols-[1.15fr_1fr] items-center gap-5 px-4 py-2" action={<StatusBadge on={on} />}>
      <div className="relative"><RadarCanvas round className={cx('t-ui mx-auto aspect-square max-h-[13rem] w-full transition-opacity', !on && 'opacity-25')} />{!on && <span className="absolute inset-0 grid place-items-center font-semibold text-dim">Radar off</span>}</div>
      <div><SSlider path="radar.range" label="Range" wide /><SSlider path="radar.zoom" label="Zoom" wide /><div className="mt-2 space-y-0.5"><SCheck path="radar.enabled" label="Show Radar" /><SCheck path="radar.friendlies" label="Show Teammates" /><SCheck path="radar.labels" label="Show Names" /><SCheck path="radar.rotate" label="Rotate" /></div></div>
    </Panel>
  );
}

export function NoRecoil({ icon }: { icon?: typeof Wind }) {
  const [mode, set] = useSetting<string>('aim.recoil.mode'), I = icon;
  return <div className="flex h-(--row,2.15rem) items-center justify-between gap-3"><span className="flex items-center gap-3 text-[#c6ced8]">{I && <I size="1.3em" strokeWidth={1.75} className="text-[#aab4bf]" />}Recoil Control</span><Toggle value={mode === 'compensated'} onChange={(v) => set(v ? 'compensated' : 'normal')} label="Recoil Control" /></div>;
}

function MiscPanel() {
  return (
    <Panel icon={SettingsIcon} title="Misc" subtitle="Additional features." i={4} className="overflow-hidden after:pointer-events-none after:absolute after:bottom-0 after:right-0 after:h-16 after:w-40 after:bg-[radial-gradient(100%_100%_at_100%_100%,var(--accent),transparent_70%)] after:opacity-45" body="relative grid grid-cols-[1.6fr_1fr] px-4 py-2.5 pl-5">
      <div className="pr-4 [--lab:8.3rem] [--row:2.05rem]"><NoRecoil icon={Activity} /><SToggle path="aim.recoil.noSpread" label="No Spread" icon={Focus} /><SToggle path="visuals.crosshair.enabled" label="Crosshair" icon={Crosshair} /><SSlider path="simulation.fov" label="FOV Changer" icon={Camera} /><SToggle path="simulation.thirdPerson" label="Third Person" icon={UserRound} /><SToggle path="simulation.unlockFps" label="Unlock FPS" icon={Zap} tip="Off limits rendering to 60 frames per second" /></div>
      <div className="relative -my-2.5 -mr-4 overflow-hidden border-l border-white/5">
        <svg aria-hidden viewBox="0 0 200 270" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full"><path d="M150-10 30 290H210V-10Z" fill="#fff" opacity=".035" />{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M-10 ${40 + i * 9}C40 ${10 + i * 15} 70 ${110 + i * 4} 120 ${60 + i * 12}S190 ${80 + i * 5} 220 ${20 + i * 16}`} fill="none" stroke="#fff" strokeOpacity=".045" />)}</svg>
        <LogoMark mono className="absolute left-1/2 top-1/2 w-[72%] -translate-x-1/2 -translate-y-1/2 opacity-80" />
      </div>
    </Panel>
  );
}

function StatusPanel() {
  const s = useSim(), mode = useApp((a) => a.mode), cfg = useActiveConfig(), quality = useSettings((x) => x.settings.simulation.quality);
  const alive = s.players.filter((p) => p.alive).length, t = Math.floor(s.time);
  const rows: [string, string, string?][] = [
    ['Application', 'Online', 'text-ok'], ['Simulation', s.running ? 'Running' : 'Paused', s.running ? 'text-ok' : 'text-warn'], ['Interface mode', mode === 'internal' ? 'Internal' : 'External'], ['Loaded map', s.mapName], ['Players', String(s.players.length + 1)], ['Active bots', `${alive} of ${s.players.length}`],
    ['Configuration', cfg.name], ['Graphics', quality[0]!.toUpperCase() + quality.slice(1)], ['Session time', `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`],
  ];
  return (
    <Panel icon={MonitorCog} title="System Status" subtitle="Measured live." i={5} body="px-5 py-3">
      <dl className="grid grid-cols-1 divide-y divide-white/[0.045]">{rows.map(([k, v, tone]) => <div key={k} className="flex items-center justify-between py-[0.42rem]"><dt className="text-dim">{k}</dt><dd className={cx('num flex items-center gap-2 text-[0.8rem] font-medium', tone ?? 'text-[#e8ecf1]')}>{tone && <span className="dot size-[0.4rem]" />}{v}</dd></div>)}</dl>
    </Panel>
  );
}

function ActionsPanel() {
  const running = useSim((s) => s.running);
  const go = (s: Section, label: string, text: string, Icon: typeof Eye) => (
    <button key={s} type="button" onClick={() => navigate(s)} className="well t-ui group flex items-center gap-3.5 px-3.5 py-2.5 text-left transition-all hover:border-accent/40 hover:bg-accent/[0.06]"><Icon size="1.4rem" strokeWidth={1.7} className="t-ui text-[#aab4bf] transition-colors group-hover:text-accent" /><span className="leading-tight"><b className="block font-semibold text-[#e6eaef]">{label}</b><span className="text-[0.76rem] text-mute">{text}</span></span></button>);
  return (
    <Panel icon={Gauge} title="Quick Actions" subtitle="Control the simulation." i={6}>
      <div className="grid grid-cols-3 gap-2"><Button variant="accent" icon={Play} disabled={running} onClick={() => engine.setRunning(true)}>Start</Button><Button icon={Pause} disabled={!running} onClick={() => engine.setRunning(false)}>Pause</Button><Button icon={RotateCcw} onClick={() => engine.restart()}>Restart</Button></div>
      <div className="mt-3 grid grid-cols-2 gap-2">{go('live', 'Live View', 'Play the simulation', CircleDot)}{go('visuals', 'Visuals', 'ESP and overlays', Bone)}{go('radar', 'Radar', 'Enlarged map view', Radar)}{go('detection', 'Detection Lab', 'Scenarios and quiz', Shield)}</div>
    </Panel>
  );
}

export default function Dashboard() {
  return (
    <div className="h-full overflow-y-auto overflow-x-hidden pr-1">
      <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-4 max-[1100px]:grid-cols-1"><VisualsPanel /><Preview /></div>
      <div className="mt-4 grid grid-cols-[1.13fr_1fr_1.12fr] gap-3 max-[1100px]:grid-cols-1"><AimPanel /><RadarPanel /><MiscPanel /></div>
      <div className="mt-4 grid grid-cols-3 gap-3 pb-2 max-[1100px]:grid-cols-1"><StatusPanel /><ActionsPanel /><Panel icon={Activity} title="Activity Log" subtitle="Recorded events of this session." i={7} body="max-h-72 overflow-auto px-5 py-2"><LogList /></Panel></div>
    </div>
  );
}
