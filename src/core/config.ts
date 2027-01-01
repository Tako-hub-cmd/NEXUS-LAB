import { parse } from './schema';
import { defaultProfile, profileSchema, type Profile } from './settings';

/** A saved configuration: a named profile plus the interface mode it was made for. */
export interface Config {
  id: string;
  name: string;
  mode: 'internal' | 'external';
  createdAt: number;
  updatedAt: number;
  profile: Profile;
}

export const CONFIG_FORMAT = 'nexus-lab-config';
export const CONFIG_VERSION = 1;
export const MAX_NAME = 32;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const cleanName = (v: unknown): string =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NAME) : '';

export function uniqueName(base: string, taken: readonly string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) {
    const suffix = ` ${i}`;
    const name = base.slice(0, MAX_NAME - suffix.length) + suffix;
    if (!used.has(name.toLowerCase())) return name;
  }
}

export const serializeConfig = (c: Config): string =>
  JSON.stringify({ format: CONFIG_FORMAT, version: CONFIG_VERSION, name: c.name, mode: c.mode, profile: c.profile }, null, 2);

export type ImportResult =
  | { ok: true; name: string; mode: Config['mode']; profile: Profile }
  | { ok: false; errors: string[] };

/** Strict parser for imported files: anything out of schema rejects the whole file. */
export function parseConfigFile(text: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['The file is not valid JSON.'] };
  }
  if (!isRecord(data) || data.format !== CONFIG_FORMAT) return { ok: false, errors: ['This is not a NEXUS LAB configuration file.'] };
  if (data.version !== CONFIG_VERSION) return { ok: false, errors: [`Unsupported configuration version: ${String(data.version)}.`] };
  const name = cleanName(data.name);
  const errors: string[] = [];
  if (!name) errors.push('name must be a non-empty text');
  if (data.mode !== 'internal' && data.mode !== 'external') errors.push('mode must be internal or external');
  if (!isRecord(data.profile)) errors.push('profile is missing');
  const parsed = parse(profileSchema, data.profile);
  if (isRecord(data.profile)) errors.push(...parsed.errors);
  return errors.length ? { ok: false, errors } : { ok: true, name, mode: data.mode as Config['mode'], profile: parsed.value };
}

/** Lenient reader for our own persisted data: repairs what it can, drops the rest. */
export function readStoredConfigs(data: unknown): Config[] {
  if (!Array.isArray(data)) return [];
  const out: Config[] = [];
  for (const c of data) {
    if (!isRecord(c) || typeof c.id !== 'string' || !cleanName(c.name) || out.some((o) => o.id === c.id)) continue;
    out.push({
      id: c.id,
      name: cleanName(c.name),
      mode: c.mode === 'external' ? 'external' : 'internal',
      createdAt: Number(c.createdAt) || 0,
      updatedAt: Number(c.updatedAt) || 0,
      profile: parse(profileSchema, c.profile).value,
    });
  }
  return out;
}

export function presetConfigs(now: number): Config[] {
  const make = (id: string, name: string, mode: Config['mode'], edit: (p: Profile) => void): Config => {
    const profile = defaultProfile();
    edit(profile);
    return { id, name, mode, createdAt: now, updatedAt: now, profile };
  };
  return [
    make('default', 'Default', 'internal', () => {}),
    make('internal', 'Internal', 'internal', (p) => {
      p.visuals.visibility.silhouette = true;
      p.visuals.skeleton.enabled = true;
      p.aim.assist.enabled = true;
    }),
    make('external', 'External', 'external', (p) => {
      p.visuals.box.style = 'outlined';
      p.radar.labels = true;
      p.radar.range = 45;
    }),
    make('visual-only', 'Visual Only', 'internal', (p) => {
      p.visuals.box.style = 'filled';
      p.visuals.name.showHealth = true;
      p.radar.enabled = false;
    }),
    make('radar-focus', 'Radar Focus', 'external', (p) => {
      p.visuals.enabled = false;
      p.radar.labels = true;
      p.radar.range = 60;
    }),
    make('training', 'Training', 'internal', (p) => {
      p.visuals.visibleOnly = true;
      p.visuals.box.style = 'full';
      p.visuals.visibility.offscreen = false;
      p.radar.enabled = false;
    }),
  ];
}
