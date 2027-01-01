import { MonitorSmartphone, X } from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
import AimLab from '@/sections/AimLab';
import Configs from '@/sections/Configs';
import Dashboard from '@/sections/Dashboard';
import Detection from '@/sections/Detection';
import Live from '@/sections/Live';
import Players from '@/sections/Players';
import RadarPage from '@/sections/RadarPage';
import Settings from '@/sections/Settings';
import Visuals from '@/sections/Visuals';
import { useApp, type Section } from '@/store/app';
import { log } from '@/store/log';
import { useSettings } from '@/store/settings';
import { useMedia } from '@/ui/hooks';
import { BootScreen, BottomBar, ExitScreen, Sidebar, Toasts, TopBar } from './Shell';

function useTheme(): void {
  const ui = useSettings((s) => s.settings.interface);
  useEffect(() => {
    const r = document.documentElement;
    r.dataset.theme = ui.theme; r.dataset.motion = ui.motion;
    r.style.setProperty('--accent', ui.accent); r.style.setProperty('--ui-scale', String(ui.scale / 100)); r.style.setProperty('--panel-a', `${ui.opacity}%`);
  }, [ui]);
}

const PAGES: Record<Section, ComponentType> = { dashboard: Dashboard, live: Live, visuals: Visuals, radar: RadarPage, aim: AimLab, players: Players, configs: Configs, detection: Detection, settings: Settings };

export function App() {
  useTheme();
  const ready = useSim((s) => s.boot.done), section = useApp((s) => s.section), [ended, setEnded] = useState(false), small = useMedia('(max-width: 899px)'), [notice, setNotice] = useState(true), Page = PAGES[section];
  useEffect(() => void engine.boot(), []);
  if (!ready) return <BootScreen />;
  if (ended) return <ExitScreen onResume={() => { setEnded(false); engine.setRunning(true); log('system', 'Session started'); }} />;
  return (
    <div className="relative flex h-full flex-col">
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: 'linear-gradient(180deg,#080a0d66,#080a0dcc 45%,#080a0df2),var(--backdrop)' }} />
      <TopBar onExit={() => { engine.setRunning(false); setEnded(true); }} />
      {small && notice && <div className="relative z-10 mx-2.5 mt-2 flex items-center gap-3 rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-[0.84rem]"><MonitorSmartphone size="1.3em" className="shrink-0 text-warn" /><span className="flex-1">Simplified view. Playing the simulation needs a desktop with keyboard and mouse.</span><button type="button" aria-label="Dismiss" onClick={() => setNotice(false)}><X size="1.2em" /></button></div>}
      <div className="relative z-10 flex min-h-0 flex-1 gap-4 px-2.5 pb-3 pt-3 max-[899px]:gap-2.5"><Sidebar compact={small || section === 'live'} /><main key={section} className="min-h-0 min-w-0 flex-1 max-[1100px]:overflow-y-auto"><Page /></main></div>
      {!small && <BottomBar />}<Toasts />
    </div>
  );
}
