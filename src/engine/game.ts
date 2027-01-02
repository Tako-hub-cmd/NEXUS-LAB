import { create } from 'zustand';
import type { Stack, EntityKind } from '@/sim/world/entities';
import type { Flag } from '@/sim/world/server';
import type { World } from '@/sim/world/World';

export interface EntityRow { id: string; kind: EntityKind; name: string; distance: number; los: boolean; open: boolean; known: boolean; item: Stack | null; contents: Stack[] | null; health: number | null; alive: boolean }
export interface Notice { id: number; at: number; text: string; kind: 'loot' | 'server' | 'info'; note?: string }

/** Low-frequency copy of entities, inventory and server state for React. */
export const useGame = create<{
  entities: EntityRow[]; inventory: Stack[]; stamina: number; speed: number; height: number; flags: Flag[]; trust: number; corrections: number; now: number;
  focus: { name: string; kind: EntityKind; open: boolean; progress: number | null } | null; admin: { active: boolean; name: string; distance: number; in: number }; notices: Notice[];
}>(() => ({ entities: [], inventory: [], stamina: 100, speed: 0, height: 0, flags: [], trust: 100, corrections: 0, now: 0, focus: null, admin: { active: false, name: '', distance: 0, in: 0 }, notices: [] }));

let id = 1, clock = 0;
export function notice(text: string, kind: Notice['kind'], note?: string): void {
  useGame.setState((s) => {
    // Repeated server messages refresh the last one instead of stacking up.
    const last = s.notices.at(-1);
    if (last?.text === text && kind === 'server') return { notices: [...s.notices.slice(0, -1), { ...last, at: clock }] };
    return { notices: [...s.notices.slice(-4), { id: id++, at: clock, text, kind, ...(note && { note }) }] };
  });
}

export function publish(w: World, time: number): void {
  clock = time;
  const p = w.player, f = w.focus, a = w.admin;
  useGame.setState((s) => ({
    entities: w.entities.list.map((e) => ({ id: e.id, kind: e.kind, name: e.name, distance: e.distance, los: e.los, open: e.open, known: e.replicated, item: e.item ?? null, contents: e.contents ? [...e.contents] : null, health: e.life?.health ?? null, alive: e.life?.alive ?? true })),
    inventory: w.inventory.map((i) => ({ ...i })), stamina: p.stamina, speed: Math.hypot(p.vel.x, p.vel.z), height: p.pos.y, flags: w.server.flags.map((x) => ({ ...x })), trust: w.server.trust, corrections: w.server.corrections, now: w.time,
    focus: f ? { name: f.name, kind: f.kind, open: f.open, progress: w.use ? 1 - Math.max(0, w.use.left) / w.use.total : null } : null,
    admin: { active: a.active, name: a.name, distance: a.distance, in: 0 }, notices: s.notices.filter((n) => time - n.at < 3.5),
  }));
}
