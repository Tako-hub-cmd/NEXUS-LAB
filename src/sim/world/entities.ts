import type { NavPoint } from '../ai/NavGrid';
import type { Props } from '../map/types';
import { damp, mulberry, wrap, yawTo, type Rng } from '../math';
import { Rig } from '../Rig';
import { rayCapsule } from './Bot';
import type { Team, V3 } from './types';
import type { World } from './World';

export type ItemCategory = 'weapons' | 'ammo' | 'medical' | 'food' | 'tools' | 'valuables';
export const CATEGORIES: Record<ItemCategory, string> = { weapons: 'Weapons', ammo: 'Ammo', medical: 'Medical', food: 'Food', tools: 'Tools', valuables: 'Valuables' };
export interface ItemDef { name: string; cat: ItemCategory; value: number; max: number }
export interface Stack { def: ItemDef; qty: number }

const I = (cat: ItemCategory, list: [string, number, number?][]): ItemDef[] => list.map(([name, value, max = 1]) => ({ name, cat, value, max }));
export const ITEMS: ItemDef[] = [
  ...I('weapons', [['KR-12 Rifle', 780], ['PD-5 Pistol', 320], ['SR-7 Marksman', 1000], ['Combat Knife', 90]]),
  ...I('ammo', [['5.56 Rounds', 3, 60], ['9 mm Rounds', 2, 50], ['Carbine Magazine', 75, 2]]),
  ...I('medical', [['Bandage', 25, 4], ['Morphine', 180], ['Blood Bag', 240], ['Antibiotics', 130, 2]]),
  ...I('food', [['Canned Beans', 18, 2], ['Water Bottle', 15, 2], ['Apple', 6, 4]]),
  ...I('tools', [['Hatchet', 110], ['Wire Cutters', 95], ['Nails', 4, 40], ['Duct Tape', 60]]),
  ...I('valuables', [['Night Vision', 950], ['GPS Receiver', 520], ['Gold Watch', 410]]),
];
export const stackValue = (s: Stack): number => s.def.value * s.qty;
export const totalValue = (s: readonly Stack[]): number => s.reduce((n, x) => n + stackValue(x), 0);

export type EntityKind = 'infected' | 'animal' | 'vehicle' | 'container' | 'item' | 'door' | 'stash' | 'base';
export const KIND_NAMES: Record<EntityKind, string> = { infected: 'Infected', animal: 'Animal', vehicle: 'Vehicle', container: 'Container', item: 'Item', door: 'Door', stash: 'Stash', base: 'Base' };

export interface Entity {
  readonly id: string;
  readonly kind: EntityKind;
  readonly name: string;
  readonly pos: V3;
  yaw: number;
  /** Body height; labels and boxes use it. */
  readonly height: number;
  readonly radius: number;
  distance: number;
  los: boolean;
  /** Known to the client, i.e. inside the server's relevance range. */
  replicated: boolean;
  item?: Stack;
  contents?: Stack[];
  /** Container or vehicle was searched, or the door is open. */
  open: boolean;
  owner?: Team;
  door?: Props['doors'][number];
  tint?: string;
  life?: Creature;
}

export interface Creature { health: number; alive: boolean; deadFor: number; speed: number; path: NavPoint[]; wait: number; attack: number; chasing: boolean; stride: number; rig: Rig | null }

/** Seconds an interaction takes, as the server expects it. */
export const USE_TIME: Partial<Record<EntityKind, number>> = { item: 0.35, container: 1.6, stash: 2, vehicle: 2.2, door: 0.2 };
const ANIMALS: [string, number, number][] = [['Deer', 1.25, 1.3], ['Boar', 0.8, 1.1], ['Deer', 1.25, 1.3], ['Boar', 0.8, 1.1]];

/** Loot, containers, vehicles, doors and creatures of a map. Uses its own random numbers, so bots behave the same with or without it. */
export class Entities {
  readonly list: Entity[] = [];
  private rng: Rng = mulberry(4711);
  private next = 1;
  private cursor = 0;

  constructor(private readonly w: World) { this.reset(); }

  get(id: string): Entity | undefined { return this.list.find((e) => e.id === id); }

  private add(kind: EntityKind, name: string, pos: V3, o: Partial<Entity> = {}): Entity {
    const e: Entity = { id: `E-${String(this.next++).padStart(2, '0')}`, kind, name, pos: { ...pos }, yaw: 0, height: 0.3, radius: 0.25, distance: 0, los: false, replicated: true, open: false, ...o };
    this.list.push(e);
    return e;
  }

  private stack(cat?: ItemCategory): Stack {
    const pool = cat ? ITEMS.filter((i) => i.cat === cat) : ITEMS, def = pool[Math.floor(this.rng() * pool.length)]!;
    return { def, qty: 1 + Math.floor(this.rng() * def.max) };
  }
  private fill(n: number): Stack[] { return Array.from({ length: n }, () => this.stack()); }

  /** Random walkable spot, `roof` asks for one inside a building. */
  private spot(roof: boolean | null): V3 {
    const n = this.w.nav;
    let p = { x: 0, y: 0, z: 0 };
    for (let k = 0; k < 60; k++) {
      const i = n.reachable[Math.floor(this.rng() * n.reachable.length)]!;
      p = { x: n.x[i]!, y: n.y[i]!, z: n.z[i]! };
      const inside = this.w.grid.raycast(p.x, p.y + 1, p.z, 0, 1, 0, 12) !== null;
      if ((roof === null || inside === roof) && !this.list.some((e) => Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 1.4)) break;
    }
    return p;
  }

  /** Puts everything back to its starting state. The layout is the same every time. */
  reset(): void {
    for (const e of this.list) if (e.door) e.door.box.open = false;
    this.list.length = 0;
    this.next = 1;
    this.rng = mulberry(4711);
    const p = this.w.map.props;
    if (!p) return;
    for (const b of p.bases) this.add('base', b.name, { x: b.x, y: 0, z: b.z }, { owner: b.owner, radius: b.r, height: 3 });
    for (const d of p.doors) this.add('door', 'Door', d, { door: d, height: d.h, radius: d.w / 2, yaw: d.alongX ? 0 : Math.PI / 2 });
    for (const v of p.vehicles) this.add('vehicle', v.name, { x: v.x, y: 0, z: v.z }, { yaw: v.alongX ? Math.PI / 2 : 0, tint: v.tint, height: 1.65, radius: 1.5, contents: this.fill(3) });
    for (const s of p.stashes) this.add('stash', 'Buried Stash', { x: s.x, y: 0, z: s.z }, { contents: [this.stack('valuables'), ...this.fill(3)], height: 0.2, radius: 0.4 });
    for (let i = 0; i < 9; i++) this.add('container', i % 3 ? 'Supply Crate' : 'Medical Crate', this.spot(i % 4 !== 0), { yaw: Math.floor(this.rng() * 4) * (Math.PI / 2), contents: i % 3 ? this.fill(3) : [this.stack('medical'), this.stack('medical')], height: 0.5, radius: 0.4 });
    for (let i = 0; i < 34; i++) { const s = this.stack(); this.add('item', s.def.name, this.spot(i % 3 !== 0), { item: s, yaw: this.rng() * 6.28, height: 0.18, radius: 0.18 }); }
    for (let i = 0; i < 6; i++) this.creature('infected', 'Infected', 1.75, 0.85, new Rig(40 + i));
    for (const [n, h, v] of ANIMALS) this.creature('animal', n, h, v, null);
  }

  private creature(kind: 'infected' | 'animal', name: string, height: number, speed: number, rig: Rig | null): void {
    const e = this.add(kind, name, this.spot(false), { height, radius: kind === 'animal' ? 0.5 : 0.3, yaw: this.rng() * 6.28 });
    e.life = { health: kind === 'infected' ? 80 : 60, alive: true, deadFor: -1, speed, path: [], wait: this.rng() * 4, attack: 0, chasing: false, stride: 0, rig };
    this.pose(e, 0, 0);
  }

  step(dt: number): void {
    const w = this.w, p = w.player;
    for (const e of this.list) {
      e.distance = Math.hypot(e.pos.x - p.eye.x, e.pos.y + e.height / 2 - p.eye.y, e.pos.z - p.eye.z);
      e.replicated = e.distance <= w.relevance;
      if (e.life) this.stepCreature(e, e.life, dt);
      else if (e.door) this.stepDoor(e);
    }
    // Line of sight changes slowly, a few entities per step are enough.
    for (let i = 0; i < 6 && this.list.length; i++) { const e = this.list[this.cursor++ % this.list.length]!; e.los = this.sees(e); }
  }

  sees(e: Entity): boolean {
    const o = this.w.player.eye, y = e.pos.y + Math.max(0.12, e.height * 0.7), dx = e.pos.x - o.x, dy = y - o.y, dz = e.pos.z - o.z, l = Math.hypot(dx, dy, dz) || 1;
    // Doors and vehicles are solid themselves, so the ray may end on their own surface.
    const hit = this.w.grid.raycast(o.x, o.y, o.z, dx / l, dy / l, dz / l, l);
    return !hit || hit.t > l - (e.kind === 'vehicle' ? 2.3 : e.kind === 'door' ? 0.35 : 0.1);
  }

  private stepDoor(e: Entity): void {
    const near = (q: V3, r: number): boolean => Math.abs(q.y - e.pos.y) < 1.2 && Math.hypot(q.x - e.pos.x, q.z - e.pos.z) < r, b = e.door!.box;
    // Bots and creatures push doors open and let them fall shut; the operator uses the interaction key.
    const pushed = this.w.bots.some((o) => near(o.pos, 1.5)) || this.list.some((o) => o.life && near(o.pos, 1.3));
    const inside = near(this.w.player.pos, e.radius + 0.35);
    if (pushed || e.open) b.open = true;
    else if (!inside) b.open = false;
  }

  toggleDoor(e: Entity): void { e.open = !e.open; }

  private stepCreature(e: Entity, c: Creature, dt: number): void {
    const w = this.w, p = w.player;
    if (!c.alive) {
      c.deadFor += dt;
      if (c.deadFor > 20) { c.alive = true; c.deadFor = -1; c.health = e.kind === 'infected' ? 80 : 60; c.path = []; Object.assign(e.pos, this.spot(false)); }
      this.pose(e, 0, dt);
      return;
    }
    const d = Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z);
    c.attack -= dt; c.wait -= dt;
    const hunt = e.kind === 'infected' && w.playerControlled && p.alive && w.settings.hostileFire && d < (c.chasing ? 16 : 9) && e.los && Math.abs(p.pos.y - e.pos.y) < 1.5;
    if (hunt !== c.chasing) { c.chasing = hunt; c.wait = 0; c.path = []; }
    if (hunt && d < 1.25) {
      c.path = [];
      e.yaw = yawTo(p.pos.x - e.pos.x, p.pos.z - e.pos.z);
      if (c.attack <= 0) { c.attack = 1.3; w.hurtPlayer(8, e.id); }
    } else if (!c.path.length && c.wait <= 0) {
      const a = w.nav.snap(e.pos), t = hunt ? w.nav.snap(p.pos) : this.nearby(e.pos);
      c.path = (t && w.requestPath(a, t)) || [];
      c.wait = hunt ? 0.3 : 2 + this.rng() * 6;
    }
    const speed = hunt ? 3.1 : c.speed;
    let left = speed * dt, moved = 0;
    while (left > 0 && c.path.length) {
      const q = c.path[0]!, dx = q.x - e.pos.x, dz = q.z - e.pos.z, l = Math.hypot(dx, dz);
      if (l > 0.05) e.yaw += wrap(yawTo(dx, dz) - e.yaw) * damp(9, dt);
      const s = Math.min(left, l);
      if (l > 1e-4) { e.pos.x += (dx / l) * s; e.pos.z += (dz / l) * s; e.pos.y += (q.y - e.pos.y) * (s / l); }
      moved += s; left -= s;
      if (l <= s + 1e-4) { e.pos.y = q.y; c.path.shift(); if (hunt && moved > 0.4) break; } else break;
    }
    if (hunt && c.wait <= 0) c.path = [];
    this.pose(e, dt > 0 ? moved / dt : 0, dt);
  }

  private nearby(p: V3): V3 | null {
    const n = this.w.nav;
    for (let k = 0; k < 24; k++) {
      const i = n.reachable[Math.floor(this.rng() * n.reachable.length)]!, d = Math.hypot(n.x[i]! - p.x, n.z[i]! - p.z);
      if (d > 4 && d < 18) return { x: n.x[i]!, y: n.y[i]!, z: n.z[i]! };
    }
    return null;
  }

  private pose(e: Entity, speed: number, dt: number): void {
    const c = e.life!;
    c.stride += speed * dt;
    if (!c.rig) return;
    c.rig.root.position.set(e.pos.x, e.pos.y, e.pos.z);
    c.rig.root.rotation.y = e.yaw;
    c.rig.update(dt, { forward: speed, right: 0, aiming: false, aimPitch: 0, headYaw: 0, crouch: false, dead: c.deadFor });
  }

  hitTest(o: V3, d: V3, max: number): { t: number; e: Entity; head: boolean } | null {
    let best: { t: number; e: Entity; head: boolean } | null = null;
    for (const e of this.list) {
      if (!e.life?.alive) continue;
      const p = e.pos, r = e.radius, t = rayCapsule(o, d, { x: p.x, y: p.y + r, z: p.z }, { x: p.x, y: p.y + e.height - r, z: p.z }, r);
      if (t !== null && t < (best?.t ?? max)) best = { t, e, head: o.y + d.y * t > p.y + e.height * 0.82 };
    }
    return best;
  }

  hurt(e: Entity, n: number): boolean {
    const c = e.life!;
    c.health = Math.max(0, c.health - Math.round(n));
    if (c.health) return false;
    c.alive = false; c.deadFor = 0; c.path = [];
    return true;
  }

  remove(e: Entity): void { const i = this.list.indexOf(e); if (i >= 0) this.list.splice(i, 1); }
}
