import { useEffect } from 'react';
import { useSettings } from '@/store/settings';

export function useTheme(): void {
  const ui = useSettings((s) => s.settings.interface);
  useEffect(() => {
    const r = document.documentElement;
    r.dataset.theme = ui.theme; r.dataset.motion = ui.motion;
    r.style.setProperty('--accent', ui.accent); r.style.setProperty('--ui-scale', String(ui.scale / 100)); r.style.setProperty('--panel-a', `${ui.opacity}%`);
  }, [ui]);
}
