import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useTheme } from '@/app/theme';
import { BootScreen, Toasts } from '@/app/Shell';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
import { Internal } from '@/features/internal/InternalView';
import { useApp } from '@/store/app';
import '@/styles/index.css';

useApp.setState({ section: 'live', mode: 'internal', standalone: true });

/** The internal menu and its simulation without the rest of the platform. */
function Standalone() {
  useTheme();
  const ready = useSim((s) => s.boot.done);
  useEffect(() => void engine.boot(), []);
  return ready ? <div className="relative h-full"><Internal standalone /><Toasts /></div> : <BootScreen />;
}

createRoot(document.getElementById('root')!).render(<Standalone />);
