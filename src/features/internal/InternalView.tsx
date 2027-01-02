import { AppWindow, Layers, Maximize2, Minimize2, MonitorPlay, PanelsTopLeft, Radar, Video } from 'lucide-react';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
import { Hud, PauseMenu, PlayPrompt } from '@/features/Hud';
import { RadarCanvas } from '@/features/shared';
import { setMenuOpen, setMode, useApp, type Mode } from '@/store/app';
import { setSetting, useSettings } from '@/store/settings';
import { Button, Segmented, Tip, cx } from '@/ui/controls';
import { FloatingWindow } from '@/ui/FloatingWindow';
import { Viewport } from '@/ui/views';
import { InternalMenu } from './InternalMenu';
import { CaptureFeed } from './live';

export const ModeSwitch = ({ className }: { className?: string }) => {
  const mode = useApp((s) => s.mode);
  return <Segmented<Mode> className={cx('w-60', className)} label="Interface mode" value={mode} onChange={(m) => { engine.release(); setMode(m); }} options={{ internal: <><Layers size="1.1em" />Internal</>, external: <><AppWindow size="1.1em" />External</> }} />;
};

export function RadarWindow({ desktop, hidden, onMinimize }: { desktop?: boolean; hidden?: boolean; onMinimize?: () => void }) {
  const big = useApp((s) => s.radarExpanded);
  return (
    <FloatingWindow key={big ? 'big' : 'small'} id={`${desktop ? 'ext' : 'int'}-radar${big ? '-big' : ''}`} title="Radar" icon={Radar} chrome={desktop ? 'desktop' : 'overlay'} hidden={hidden} min={{ w: 180, h: 200 }} onMinimize={onMinimize} onClose={() => setSetting('radar.enabled', false)}
      initial={(w, h) => { if (big) { const s = Math.min(w, h) * 0.8; return { x: (w - s) / 2, y: (h - s) / 2, w: s, h: s }; } const s = Math.max(200, h * 0.27); return desktop ? { x: w * 0.01, y: h * 0.65, w: w * 0.22, h: h * 0.33 } : { x: 20, y: 46, w: s, h: s + 44 }; }}
      actions={<Tip text={big ? 'Normal size' : 'Enlarge'}><button type="button" aria-label="Toggle radar size" onClick={() => useApp.setState({ radarExpanded: !big })} className="btn btn-ghost !h-7 !w-7 !p-0">{big ? <Minimize2 size="1.05em" /> : <Maximize2 size="1.05em" />}</button></Tip>}>
      <RadarCanvas className="absolute inset-0 h-full w-full" />
    </FloatingWindow>
  );
}

export function Internal({ standalone }: { standalone?: boolean }) {
  const menu = useApp((s) => s.menuOpen), radar = useSettings((s) => s.settings.radar.enabled), feed = useApp((s) => s.captureFeed), { controlled, pauseMenu } = useSim();
  return (
    <div className="panel relative h-full !overflow-hidden">
      <Viewport className="absolute inset-0" opts={{ playable: true }}>
        <Hud />
        {radar && <RadarWindow />}
        {feed && <FloatingWindow id="capture" title="Capture feed" icon={Video} min={{ w: 220, h: 160 }} onClose={() => useApp.setState({ captureFeed: false })} initial={(_, h) => ({ x: 20, y: h * 0.5, w: 340, h: 236 })}><CaptureFeed className="absolute inset-0 h-full w-full" /></FloatingWindow>}
        {menu && !controlled && <div aria-hidden className="pointer-events-none absolute inset-0 bg-[#07090c]/45 [animation:pop_var(--dur)]" />}
        {!controlled && !menu && !pauseMenu && <PlayPrompt />}
        {menu && !controlled && <InternalMenu />}
        {!controlled && <div className="absolute left-1/2 top-3 z-[5] flex -translate-x-1/2 gap-2">{!standalone && <ModeSwitch className="glass" />}{menu && <Button icon={MonitorPlay} variant="accent" onClick={() => { setMenuOpen(false); engine.control(); }}>Play</Button>}{!menu && <Button icon={PanelsTopLeft} onClick={() => setMenuOpen(true)}>Open menu</Button>}</div>}
        {pauseMenu && <PauseMenu />}
      </Viewport>
    </div>
  );
}
