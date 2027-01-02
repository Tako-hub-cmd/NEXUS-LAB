import { getAt, leafAt } from '@/core/schema';
import { settingsSchema, type SettingPath } from '@/core/settings';
import { KIND_NAMES, type EntityKind } from '@/sim/world/entities';
import type { Behavior, Team } from '@/sim/world/types';
import { getSettings, setSetting } from '@/store/settings';
import { engine } from './Engine';

interface Cmd { args: string; help: string; run: (a: string[]) => string[] }
const f = (n: number): string => n.toFixed(1);
const fail = (t: string): never => { throw new Error(t); };

/** Commands of the script console. They call the engine directly; no code is evaluated. */
export const COMMANDS: Record<string, Cmd> = {
  help: { args: '', help: 'List all commands', run: () => Object.entries(COMMANDS).map(([n, c]) => `${`${n} ${c.args}`.padEnd(26)} ${c.help}`) },
  players: { args: '', help: 'Players known to the client', run: () => engine.compound.bots.filter((b) => b.replicated).map((b) => `${b.id}  ${b.name.padEnd(9)} ${b.team.padEnd(6)} ${String(b.health).padStart(3)} HP  ${f(b.vis.distance).padStart(5)} m  ${b.weapon}`) },
  entities: { args: '[kind]', help: 'Entities by kind', run: ([k]) => {
    const l = engine.compound.entities.list;
    if (!k) return (Object.keys(KIND_NAMES) as EntityKind[]).map((x) => `${x.padEnd(10)} ${l.filter((e) => e.kind === x).length}`);
    if (!(k in KIND_NAMES)) fail(`Unknown kind: ${k}`);
    return l.filter((e) => e.kind === k).sort((a, b) => a.distance - b.distance).slice(0, 12).map((e) => `${e.id}  ${e.name.padEnd(18)} ${f(e.distance)} m`);
  } },
  entity: { args: '<id>', help: 'Fields of one entity', run: ([id = '']) => {
    const w = engine.compound, b = w.bot(id.toUpperCase()), e = w.entities.get(id.toUpperCase());
    if (b) return [`Bot ${b.id} "${b.name}"`, `  pos     ${f(b.pos.x)} ${f(b.pos.y)} ${f(b.pos.z)}`, `  team    ${b.team}`, `  health  ${b.health}`, `  weapon  ${b.weapon}`, `  action  ${b.action}`, `  visible ${b.vis.state}`];
    if (e) return [`${KIND_NAMES[e.kind]} ${e.id} "${e.name}"`, `  pos     ${f(e.pos.x)} ${f(e.pos.y)} ${f(e.pos.z)}`, `  dist    ${f(e.distance)} m`, ...(e.life ? [`  health  ${e.life.health}`] : []), ...(e.contents ? [`  items   ${e.contents.map((i) => `${i.def.name} x${i.qty}`).join(', ') || 'none'}`] : [])];
    return fail(`No entity with id ${id || '?'}`);
  } },
  tp: { args: '<x> <z> | <id>', help: 'Move the operator', run: (a) => {
    const w = engine.compound, t = w.bot((a[0] ?? '').toUpperCase())?.pos ?? w.entities.get((a[0] ?? '').toUpperCase())?.pos, x = Number(a[0]), z = Number(a[1]);
    if (!t && (a.length < 2 || !Number.isFinite(x) || !Number.isFinite(z))) fail('Usage: tp <x> <z> or tp <id>');
    w.teleport(t ?? { x, y: 0, z });
    return [`Operator at ${f(w.player.pos.x)} ${f(w.player.pos.y)} ${f(w.player.pos.z)}`];
  } },
  spawn: { args: '[team] [behavior]', help: 'Add a bot', run: ([t, b]) => {
    const team = t?.toUpperCase(), n = engine.compound.bots.length;
    if (team && team !== 'ALPHA' && team !== 'BRAVO') fail('Team must be alpha or bravo');
    if (b && !['patrol', 'combat', 'passive', 'stationary'].includes(b)) fail('Behavior must be patrol, combat, passive or stationary');
    if (n >= 20) fail('Bot limit reached (20)');
    engine.spawnBot(team as Team | undefined, b as Behavior | undefined);
    return [`Spawned ${engine.compound.bots.at(-1)!.name}`];
  } },
  remove: { args: '<id>', help: 'Remove a bot', run: ([id = '']) => { const b = engine.compound.bot(id.toUpperCase()) ?? fail(`No bot with id ${id || '?'}`); engine.removeBot(b.id); return [`Removed ${b.name}`]; } },
  get: { args: '<path>', help: 'Read a setting', run: ([p = '']) => { leaf(p); return [`${p} = ${String(getAt(getSettings(), p))}`]; } },
  set: { args: '<path> <value>', help: 'Change a setting', run: ([p = '', v = '']) => {
    const l = leaf(p), n = Number(v);
    const val = l.k === 'bool' ? (/^(on|true|1)$/.test(v) ? true : /^(off|false|0)$/.test(v) ? false : fail('Use on or off')) : l.k === 'num' ? (v !== '' && n >= l.min && n <= l.max ? n : fail(`Range is ${l.min} to ${l.max}`)) : l.k === 'enum' ? (Object.hasOwn(l.opts, v) ? v : fail(`Options: ${Object.keys(l.opts).join(', ')}`)) : l.k === 'color' && /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : fail('This setting cannot be changed here');
    setSetting(p as SettingPath, val as never);
    return [`${p} = ${String(val)}`];
  } },
  flags: { args: '', help: 'Violations seen by the server', run: () => { const l = engine.compound.server.flags; return l.length ? l.slice(0, 12).map((x) => `${x.rule.padEnd(14)} x${String(x.count).padEnd(4)} ${x.detail}`) : ['No violations']; } },
  restart: { args: '', help: 'Restart the simulation', run: () => { engine.restart(); return ['Simulation restarted']; } },
};

function leaf(p: string): ReturnType<typeof leafAt> {
  let n: unknown = settingsSchema;
  for (const k of p.split('.')) n = n && typeof n === 'object' && Object.hasOwn(n, k) ? (n as Record<string, unknown>)[k] : undefined;
  return n && typeof (n as { k?: unknown }).k === 'string' ? leafAt(settingsSchema, p) : fail(`Unknown setting: ${p || '?'}`);
}

export function execute(line: string): { ok: boolean; out: string[] } {
  const [name = '', ...args] = line.trim().split(/\s+/), c = Object.hasOwn(COMMANDS, name.toLowerCase()) ? COMMANDS[name.toLowerCase()] : undefined;
  if (!c) return { ok: false, out: [`Unknown command: ${name}. Type help.`] };
  try { return { ok: true, out: c.run(args) }; } catch (e) { return { ok: false, out: [(e as Error).message] }; }
}
