import { create } from 'zustand';
import {
  cleanName, parseConfigFile, presetConfigs, readStoredConfigs, serializeConfig, uniqueName, type Config,
} from '@/core/config';
import { defaultProfile, profileOf } from '@/core/settings';
import { readJson, writeJson } from '@/core/storage';
import { setMode, useApp } from './app';
import { log } from './log';
import { applyProfile, getSettings, useSettings } from './settings';

const STORAGE_KEY = 'configs.v1';

interface ConfigState { configs: Config[]; activeId: string }

function load(): ConfigState {
  const raw = readJson(STORAGE_KEY) as { configs?: unknown; activeId?: unknown } | undefined;
  const stored = readStoredConfigs(raw?.configs);
  const configs = stored.length ? stored : presetConfigs(Date.now());
  const activeId = configs.some((c) => c.id === raw?.activeId) ? (raw!.activeId as string) : configs[0]!.id;
  return { configs, activeId };
}

export const useConfigs = create<ConfigState>(load);
useConfigs.subscribe((s) => void writeJson(STORAGE_KEY, { configs: s.configs, activeId: s.activeId }));

const names = (): string[] => useConfigs.getState().configs.map((c) => c.name);
const byId = (id: string): Config | undefined => useConfigs.getState().configs.find((c) => c.id === id);

function add(name: string, base: Pick<Config, 'mode' | 'profile'>): Config {
  const now = Date.now();
  const c: Config = { id: crypto.randomUUID(), name: uniqueName(name, names()), createdAt: now, updatedAt: now, mode: base.mode, profile: structuredClone(base.profile) };
  useConfigs.setState((s) => ({ configs: [...s.configs, c] }));
  return c;
}

/** Saves the current settings under a new name and makes it active. */
export function createConfig(name: string): Config {
  const c = add(cleanName(name) || 'New configuration', { mode: useApp.getState().mode, profile: profileOf(getSettings()) });
  useConfigs.setState({ activeId: c.id });
  log('config', `Configuration "${c.name}" created`);
  return c;
}

export function saveConfig(id: string): void {
  const profile = structuredClone(profileOf(getSettings()));
  const mode = useApp.getState().mode;
  useConfigs.setState((s) => ({
    activeId: id,
    configs: s.configs.map((c) => (c.id === id ? { ...c, mode, profile, updatedAt: Date.now() } : c)),
  }));
  log('config', `Configuration "${byId(id)?.name}" saved`);
}

export function loadConfig(id: string): void {
  const c = byId(id);
  if (!c) return;
  applyProfile(structuredClone(c.profile));
  setMode(c.mode);
  useConfigs.setState({ activeId: id });
  log('config', `Configuration "${c.name}" loaded`);
}

export function renameConfig(id: string, name: string): boolean {
  const clean = cleanName(name);
  if (!clean) return false;
  const others = useConfigs.getState().configs.filter((c) => c.id !== id).map((c) => c.name);
  const final = uniqueName(clean, others);
  useConfigs.setState((s) => ({ configs: s.configs.map((c) => (c.id === id ? { ...c, name: final, updatedAt: Date.now() } : c)) }));
  return true;
}

export function duplicateConfig(id: string): void {
  const c = byId(id);
  if (c) log('config', `Configuration "${add(`${c.name} copy`.slice(0, 32), c).name}" created`);
}

/** The last configuration cannot be deleted, so there is always an active one. */
export function deleteConfig(id: string): boolean {
  const { configs, activeId } = useConfigs.getState();
  if (configs.length <= 1) return false;
  const name = byId(id)?.name;
  const rest = configs.filter((c) => c.id !== id);
  useConfigs.setState({ configs: rest });
  if (activeId === id) loadConfig(rest[0]!.id);
  log('config', `Configuration "${name}" deleted`);
  return true;
}

export const exportConfig = (id: string): { filename: string; text: string } | null => {
  const c = byId(id);
  return c ? { filename: `nexus-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`, text: serializeConfig(c) } : null;
};

export function importConfig(text: string): { name: string } | { errors: string[] } {
  const r = parseConfigFile(text);
  if (!r.ok) return { errors: r.errors };
  const c = add(r.name, r);
  log('config', `Configuration "${c.name}" imported`);
  return { name: c.name };
}

export function resetProfile(): void {
  applyProfile(defaultProfile());
  log('config', 'Current settings reset to defaults');
}

export function clearConfigs(): void {
  const configs = presetConfigs(Date.now());
  useConfigs.setState({ configs, activeId: configs[0]!.id });
  applyProfile(structuredClone(configs[0]!.profile));
  log('config', 'Local configurations cleared, presets restored');
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export const useActiveConfig = (): Config => useConfigs((s) => s.configs.find((c) => c.id === s.activeId) ?? s.configs[0]!);

/** True when the live settings differ from the saved active configuration. */
export function useConfigDirty(): boolean {
  const active = useActiveConfig();
  const mode = useApp((s) => s.mode);
  return useSettings((s) => mode !== active.mode || !same(profileOf(s.settings), active.profile));
}
