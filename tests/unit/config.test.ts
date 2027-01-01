import { describe, expect, it } from 'vitest';
import { parseConfigFile, presetConfigs, readStoredConfigs, serializeConfig, uniqueName } from '@/core/config';
import { parse, setAt } from '@/core/schema';
import { defaultSettings, settingsSchema } from '@/core/settings';

describe('configuration files', () => {
  const presets = presetConfigs(1);
  it('survive an export and import round trip', () => {
    for (const c of presets) expect(parseConfigFile(serializeConfig(c))).toEqual({ ok: true, name: c.name, mode: c.mode, profile: c.profile });
  });
  it('are rejected with a reason when values are out of schema', () => {
    const bad = JSON.parse(serializeConfig(presets[0]!));
    bad.profile.visuals.maxDistance = 9000;
    bad.profile.visuals.box.color = 'red';
    const r = parseConfigFile(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toEqual([expect.stringContaining('visuals.maxDistance'), expect.stringContaining('visuals.box.color')]);
    for (const t of ['nope', '[]', '{"format":"other"}', '{"format":"nexus-lab-config","version":9}']) expect(parseConfigFile(t).ok).toBe(false);
  });
  it('ignore prototype keys', () => {
    const r = parse(settingsSchema, JSON.parse('{"interface":{"theme":"constructor"},"__proto__":{"x":1}}'));
    expect(r.value).toEqual(defaultSettings());
    expect(r.errors).toHaveLength(1);
  });
  it('are repaired when stored data is damaged', () => {
    const stored = readStoredConfigs([{ id: 'a', name: 'A', profile: { visuals: { enabled: 'x' } } }, { id: 'a', name: 'dup' }, 5]);
    expect(stored).toHaveLength(1);
    expect(stored[0]!.profile).toEqual(presets[0]!.profile);
  });
  it('get unique names', () => expect(uniqueName('Default', ['default', 'Default 2'])).toBe('Default 3'));
});

it('setAt copies only the changed branch', () => {
  const a = defaultSettings(), b = setAt(a, 'visuals.box.opacity', 50);
  expect(b.visuals.box.opacity).toBe(50);
  expect(a.visuals.box.opacity).toBe(95);
  expect(b.radar).toBe(a.radar);
});
