import { create } from 'zustand';
import { readJson, writeJson } from '@/core/storage';
import { log } from './log';

export const SECTIONS = ['dashboard', 'live', 'visuals', 'radar', 'aim', 'players', 'configs', 'detection', 'settings'] as const;
export type Section = (typeof SECTIONS)[number];
export type Mode = 'internal' | 'external';

interface AppState {
  section: Section;
  mode: Mode;
  /** Internal overlay menu visibility. */
  menuOpen: boolean;
  /** Entity highlighted in the 3D view, on the radar and in the player table. */
  selectedId: string | null;
  radarExpanded: boolean;
  /** Last page of the internal menu. */
  menuPage: { tab: string; sub: Record<string, string> };
  captureFeed: boolean;
  /** Internal menu without the rest of the platform. */
  standalone: boolean;
}

const isSection = (v: string): v is Section => (SECTIONS as readonly string[]).includes(v);
const fromHash = (): Section => {
  const h = typeof location === 'undefined' ? '' : location.hash.replace(/^#\/?/, '');
  return isSection(h) ? h : 'dashboard';
};

export const useApp = create<AppState>(() => ({
  section: fromHash(),
  mode: readJson('mode.v1') === 'external' ? 'external' : 'internal',
  menuOpen: true,
  selectedId: null,
  radarExpanded: false,
  menuPage: { tab: 'visuals', sub: {} },
  captureFeed: false,
  standalone: false,
}));

export function navigate(section: Section): void {
  if (useApp.getState().standalone) return;
  if (typeof location !== 'undefined' && location.hash !== `#/${section}`) location.hash = `/${section}`;
  useApp.setState({ section });
}

export function setMode(mode: Mode): void {
  if (useApp.getState().mode === mode || useApp.getState().standalone) return;
  useApp.setState({ mode });
  writeJson('mode.v1', mode);
  log('system', `Switched to ${mode} mode`);
}

export const select = (id: string | null): void => useApp.setState({ selectedId: id });
export const setMenuOpen = (menuOpen: boolean): void => useApp.setState({ menuOpen });

if (typeof window !== 'undefined') window.addEventListener('hashchange', () => useApp.setState({ section: fromHash() }));
