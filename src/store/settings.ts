import { create } from 'zustand';
import { getAt, parse, setAt, type ValueAt } from '@/core/schema';
import {
  QUALITY_KEYS, QUALITY_PRESETS, defaultSettings, settingsSchema,
  type KeyAction, type Profile, type SettingPath, type Settings,
} from '@/core/settings';
import { debounce, readJson, writeJson } from '@/core/storage';
import { log } from './log';

const STORAGE_KEY = 'settings.v1';

interface SettingsState { settings: Settings }

export const useSettings = create<SettingsState>(() => ({
  settings: parse(settingsSchema, readJson(STORAGE_KEY)).value,
}));

/** Non-reactive read, used by the engine every frame. */
export const getSettings = (): Settings => useSettings.getState().settings;

export function setSetting<P extends SettingPath>(path: P, value: ValueAt<Settings, P>): void {
  const prev = getSettings();
  if (getAt(prev, path) === value) return;
  let next = setAt(prev, path, value);
  if (path === 'simulation.quality' && value !== 'custom') {
    const preset = QUALITY_PRESETS[value as keyof typeof QUALITY_PRESETS];
    next = { ...next, simulation: { ...next.simulation, ...preset } };
  } else if (QUALITY_KEYS.includes(path)) {
    next = setAt(next, 'simulation.quality', 'custom');
  }
  useSettings.setState({ settings: next });
}

export const toggleSetting = (path: SettingPath): void => {
  const v = getAt(getSettings(), path);
  if (typeof v === 'boolean') setSetting(path, !v as never);
};

/** Binds a key; if another action already uses it, the two swap. */
export function bindKey(action: KeyAction, code: string): KeyAction | null {
  const s = getSettings();
  const keys = { ...s.controls.keys };
  const clash = (Object.keys(keys) as KeyAction[]).find((k) => k !== action && keys[k] === code) ?? null;
  if (clash) keys[clash] = keys[action];
  keys[action] = code;
  useSettings.setState({ settings: { ...s, controls: { ...s.controls, keys } } });
  return clash;
}

export const applyProfile = (p: Profile): void => useSettings.setState((s) => ({ settings: { ...s.settings, ...p } }));

/** Resets browser-level settings only; the loaded profile is kept. */
export function resetSystemSettings(): void {
  const d = defaultSettings();
  useSettings.setState((s) => ({
    settings: { ...d, visuals: s.settings.visuals, radar: s.settings.radar, aim: s.settings.aim },
  }));
}

const persist = debounce(() => writeJson(STORAGE_KEY, getSettings()), 200);
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => writeJson(STORAGE_KEY, getSettings()));

const logVisual = debounce(() => log('visual', 'Visual settings changed'), 700);
const logAim = debounce(() => log('visual', 'Aim settings changed'), 700);

useSettings.subscribe(({ settings: a }, { settings: b }) => {
  persist();
  if (a.visuals.enabled !== b.visuals.enabled) log('visual', `Player ESP ${a.visuals.enabled ? 'enabled' : 'disabled'}`);
  else if (a.visuals !== b.visuals) logVisual();
  if (a.radar.enabled !== b.radar.enabled) log('visual', `Radar ${a.radar.enabled ? 'activated' : 'deactivated'}`);
  if (a.aim !== b.aim) logAim();
  if (a.simulation.quality !== b.simulation.quality) log('system', `Graphics quality set to ${a.simulation.quality}`);
});
