import { beforeAll, describe, expect, it } from 'vitest';
import { defaultSettings } from '@/core/settings';
import { buildCompound } from '@/sim/map/compound';
import { buildRange } from '@/sim/map/smallMaps';
import { StaticGrid } from '@/sim/map/StaticGrid';
import { moveBody, type Body } from '@/sim/Mover';
import { Pilot, PILOT_SECONDS } from '@/sim/world/Pilot';
import { idleInput } from '@/sim/world/types';
import { World } from '@/sim/world/World';
import { simulateSpray } from '@/sim/Weapon';
import { decode } from '@/sim/net';
import type { Entity } from '@/sim/world/entities';
import type { Settings } from '@/core/settings';

const DT = 1 / 60;
const run = (w: World, s: number, input = idleInput()): void => { for (let i = 0; i < s * 60; i++) w.step(DT, input); };

describe('static grid', () => {
  const g = new StaticGrid([
    { x0: 2, y0: 0, z0: -1, x1: 3, y1: 2, z1: 1, mat: 'concrete' },
    { x0: 5, y0: 0, z0: -1, x1: 5.1, y1: 2, z1: 1, mat: 'fence', porous: true },
  ]);
  it('finds the nearest face and its normal', () => {
    const h = g.raycast(0, 1, 0, 1, 0, 0, 50)!;
    expect(h.t).toBeCloseTo(2);
    expect([h.nx, h.ny, h.nz]).toEqual([-1, 0, 0].map((n) => expect.closeTo(n)));
  });
  it('blocks sight through walls but not over them or through fences', () => {
    expect(g.lineOfSight(0, 1, 0, 4, 1, 0)).toBe(false);
    expect(g.lineOfSight(0, 2.5, 0, 4, 2.5, 0)).toBe(true);
    expect(g.lineOfSight(4, 1, 0, 8, 1, 0)).toBe(true);
  });
  it('stops a body at a wall and at a fence', () => {
    for (const [x, wall] of [[0, 2], [3.5, 5]] as const) {
      const b: Body = { pos: { x, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, height: 1.8, grounded: true };
      for (let i = 0; i < 120; i++) { b.vel.x = 5; moveBody(g, b, DT); }
      expect(b.pos.x).toBeCloseTo(wall - 0.3, 1);
    }
  });
});

describe('compound', () => {
  let w: World;
  beforeAll(() => {
    w = new World(buildCompound(), defaultSettings());
    for (let i = 0; i < 10; i++) w.spawnBot();
  });
  it('connects every waypoint and guard post, including upper floors', () => {
    const start = w.nav.snap(w.map.spawns.player);
    for (const p of [...w.map.waypoints, ...w.map.posts, ...w.map.spawns.ALPHA, ...w.map.spawns.BRAVO]) {
      const s = w.nav.snap(p);
      const label = JSON.stringify({ p, s });
      expect(Math.hypot(s.x - p.x, s.z - p.z), label).toBeLessThan(1.5);
      expect(Math.abs(s.y - (p.y ?? 0)), label).toBeLessThan(0.3);
      expect(w.nav.findPath(start, s), label).not.toBeNull();
    }
  });
  it('keeps bots moving, upright and out of walls for a minute', () => {
    const start = w.bots.map((b) => ({ ...b.pos }));
    const travelled = w.bots.map(() => 0);
    for (let s = 0; s < 60; s++) {
      const before = w.bots.map((b) => ({ ...b.pos }));
      run(w, 1);
      w.bots.forEach((b, i) => { travelled[i]! += Math.hypot(b.pos.x - before[i]!.x, b.pos.z - before[i]!.z); });
      for (const b of w.bots) {
        const r = 0.28;
        expect(w.grid.overlaps(b.pos.x - r, b.pos.y + 0.5, b.pos.z - r, b.pos.x + r, b.pos.y + 1.7, b.pos.z + r), b.id).toBe(false);
        expect(Math.abs(b.pos.x)).toBeLessThan(42);
      }
    }
    expect(start).toHaveLength(10);
    const movers = w.bots.map((b, i) => ({ b, d: travelled[i]! })).filter((m) => m.b.behavior !== 'stationary');
    for (const m of movers) expect(m.d, `${m.b.id} ${m.b.behavior}`).toBeGreaterThan(8);
  });
  it('reports distance and visibility from real geometry', () => {
    const e = w.player.eye;
    for (const b of w.bots) {
      const c = b.rig.joints.chest;
      expect(b.vis.distance).toBeCloseTo(Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z), 3);
      if (b.vis.state === 'visible') expect(b.vis.los).toBe(true);
      if (b.vis.state === 'occluded') expect(b.vis.los).toBe(false);
    }
  });
  it('lets the player walk but not leave the map', () => {
    const z = w.player.pos.z;
    run(w, 1, { ...idleInput(), forward: 1 });
    expect(z - w.player.pos.z).toBeGreaterThan(2.5);
    run(w, 20, { ...idleInput(), right: -1, sprint: true });
    expect(w.player.pos.x).toBeGreaterThan(-42);
  });
  it('is unaffected by bot management side effects', () => {
    const b = w.spawnBot({ team: 'ALPHA', behavior: 'passive' });
    w.setTeam(b.id, 'BRAVO');
    w.setBehavior(b.id, 'combat');
    expect(w.bot(b.id)).toMatchObject({ team: 'BRAVO', behavior: 'combat' });
    expect(w.removeBot(b.id)).toBe(true);
    expect(w.bot(b.id)).toBeUndefined();
  });
});

describe('range', () => {
  const make = (edit: (s: ReturnType<typeof defaultSettings>) => void = () => {}): World => {
    const s = defaultSettings();
    edit(s);
    const w = new World(buildRange(), s);
    for (let i = 0; i < 4; i++) w.spawnBot();
    w.step(DT);
    return w;
  };
  const face = (w: World, j: 'head' | 'chest' = 'chest'): void => {
    const e = w.player.eye, p = w.bots[0]!.rig.joints[j];
    w.player.yaw = Math.atan2(-(p.x - e.x), -(p.z - e.z));
    w.player.pitch = Math.atan2(p.y - e.y, Math.hypot(p.x - e.x, p.z - e.z));
  };
  it('kills a target with aimed shots and uses ammunition', () => {
    const w = make();
    for (let i = 0; i < 90 && w.bots[0]!.alive; i++) { face(w); w.step(DT, { ...idleInput(), ads: true, fire: i > 20 }); }
    expect(w.bots[0]!.alive).toBe(false);
    expect(w.player.weapon.ammo).toBeLessThan(30);
  });
  it('fires the trigger demonstration only after the configured delay', () => {
    const w = make((s) => { s.aim.trigger = { enabled: true, delay: 200 }; });
    for (let i = 0; i < 40; i++) { face(w); w.step(DT); }
    const e = w.aim.trigger.log[0]!;
    expect(e.fired).not.toBeNull();
    expect((e.fired! - e.entered) * 1000).toBeGreaterThanOrEqual(199);
    expect((e.fired! - e.entered) * 1000).toBeLessThan(240);
  });
  it('tracks measurably better with assistance, using identical target motion', () => {
    const w = make();
    const p = new Pilot(w.bots[0]!.id, w);
    w.pilot = p;
    run(w, PILOT_SECONDS * 2 + 0.5);
    expect(p.phase).toBe('done');
    expect(w.pilot).toBeNull();
    expect(p.results.manual.samples.length).toBeGreaterThan(150);
    expect(p.results.assisted.mean).toBeLessThan(p.results.manual.mean * 0.6);
  });
  it('reduces recoil in compensated mode', () => {
    const peak = (c: number): number => Math.max(...simulateSpray(c).map((s) => s.pitch));
    expect(peak(0)).toBeGreaterThan(6);
    expect(peak(0.85)).toBeCloseTo(peak(0) * 0.15, 1);
  });
});

describe('player damage', () => {
  const fight = (damage: boolean): { downs: number; respawns: number; lowest: number } => {
    const d = defaultSettings(), w = new World(buildCompound(), { ...d, simulation: { ...d.simulation, playerDamage: damage } } as never);
    for (let i = 0; i < 10; i++) w.spawnBot();
    w.playerControlled = true;
    const r = { downs: 0, respawns: 0, lowest: 100 };
    for (let i = 0; i < 60 * 60; i++) {
      // Every three seconds, stand in the open five metres in front of an enemy.
      if (i % 180 === 0 && w.player.alive) for (const b of w.bots.filter((x) => x.alive && x.team !== w.player.team && x.behavior === 'combat')) {
        const x = b.pos.x - Math.sin(b.yaw) * 5, z = b.pos.z - Math.cos(b.yaw) * 5;
        if (w.grid.overlaps(x - 0.4, b.pos.y + 0.3, z - 0.4, x + 0.4, b.pos.y + 1.8, z + 0.4) || !w.grid.lineOfSight(b.pos.x, b.pos.y + 1.6, b.pos.z, x, b.pos.y + 1.6, z)) continue;
        w.player.pos.x = x; w.player.pos.y = b.pos.y; w.player.pos.z = z; break;
      }
      w.step(DT, idleInput()); r.lowest = Math.min(r.lowest, w.player.health);
      for (const e of w.events) { if (e.type === 'playerDown') r.downs++; if (e.type === 'playerRespawn') r.respawns++; }
      w.events.length = 0;
    }
    return r;
  };
  it('bots can eliminate the player, who then returns', () => { const r = fight(true); expect(r.lowest).toBeLessThan(100); expect(r.downs).toBeGreaterThan(0); expect(r.respawns).toBeGreaterThan(0); });
  it('the player stays unharmed when damage is off', () => { expect(fight(false)).toEqual({ downs: 0, respawns: 0, lowest: 100 }); });
});

describe('internal features and the simulated server', () => {
  const make = (edit: (s: Settings) => void = () => {}, bots = 0): World => {
    const s = structuredClone(defaultSettings()); edit(s);
    const w = new World(buildCompound(), s);
    for (let i = 0; i < bots; i++) w.spawnBot();
    w.playerControlled = true;
    run(w, 0.2);
    return w;
  };
  const rules = (w: World): string[] => w.server.flags.map((f) => f.rule);
  const walk = { ...idleInput(), forward: 1, sprint: true };
  /** Puts the operator `d` metres from an entity, looking at it. */
  const face = (w: World, e: Entity, d: number): boolean => {
    for (let a = 0; a < 6.28; a += 0.3) {
      const x = e.pos.x + Math.cos(a) * d, z = e.pos.z + Math.sin(a) * d;
      if (w.grid.overlaps(x - 0.35, e.pos.y + 0.2, z - 0.35, x + 0.35, e.pos.y + 1.8, z + 0.35) || Math.abs(w.grid.floorAt(x, z, e.pos.y + 0.3) - e.pos.y) > 0.1) continue;
      Object.assign(w.player.pos, { x, y: e.pos.y, z }); w.player.settleEye(false, 1); w.server.sync(w.player.pos);
      const o = w.player.eye, dx = e.pos.x - o.x, dz = e.pos.z - o.z;
      w.player.yaw = Math.atan2(-dx, -dz); w.player.pitch = Math.atan2(e.pos.y + e.height / 2 - o.y, Math.hypot(dx, dz));
      w.entities.step(0);
      if (w.entities.sees(e)) return true;
    }
    return false;
  };

  it('raises no flags for ordinary play', () => {
    const w = make();
    for (let i = 0; i < 20; i++) { run(w, 1, { ...walk, jump: i % 3 === 0, lookX: 0.004 }); run(w, 0.3, { ...idleInput(), right: 1 }); }
    expect(rules(w)).toEqual([]);
  });
  it('sprinting drains stamina unless it is infinite', () => {
    const a = make(), b = make((s) => { s.movement.stamina = true; });
    run(a, 4, walk); run(b, 4, walk);
    expect(a.player.stamina).toBeLessThan(70); expect(b.player.stamina).toBe(100);
  });
  it('speed works while logged and is undone when enforced', () => {
    const dist = (mode: 'log' | 'enforce', on: boolean): [number, string[]] => { const w = make((s) => { s.movement.speed = on; s.movement.speedFactor = 3; s.server.mode = mode; }), z = w.player.pos.z; for (let i = 0; i < 60 && !w.server.corrections; i++) w.step(DT, walk); return [z - w.player.pos.z, rules(w)]; };
    const plain = dist('log', false), fast = dist('log', true), held = dist('enforce', true);
    expect(plain[1]).toEqual([]); expect(fast[0]).toBeGreaterThan(plain[0] * 1.3); expect(fast[1]).toContain('Speed'); expect(held[1]).toContain('Speed'); expect(held[0]).toBeLessThan(0.5);
  });
  it('noclip passes walls and leaves the player in a valid place afterwards', () => {
    const w = make((s) => { s.movement.noclip = true; });
    Object.assign(w.player.pos, { x: -24, y: 0, z: -7 }); w.player.yaw = 0; w.server.sync(w.player.pos);
    run(w, 0.55, { ...idleInput(), forward: 1 });
    expect(w.player.pos.z).toBeLessThan(-9.5); expect(rules(w)).toContain('Collision');
    w.movement = { ...w.movement, noclip: false }; run(w, 0.5);
    const p = w.player.pos; expect(w.grid.overlaps(p.x - 0.28, p.y + 0.1, p.z - 0.28, p.x + 0.28, p.y + 1.7, p.z + 0.28)).toBe(false);
  });
  it('flying holds the height and is noticed', () => {
    const w = make((s) => { s.movement.fly = true; });
    run(w, 0.6, { ...idleInput(), jump: true }); run(w, 0.5); const y = w.player.pos.y; run(w, 1.5);
    expect(y).toBeGreaterThan(1.5); expect(w.player.pos.y).toBeCloseTo(y, 1); expect(rules(w)).toContain('Flight');
  });
  it('fast climb walks onto a crate that normally blocks', () => {
    const top = (climb: boolean): number => { const w = make((s) => { s.movement.climb = climb; }); Object.assign(w.player.pos, { x: 4.5, y: 0, z: -15 }); w.player.yaw = 0; w.server.sync(w.player.pos); let y = 0; for (let i = 0; i < 50; i++) { w.step(DT, { ...idleInput(), forward: 1 }); y = Math.max(y, w.player.pos.y); } return y; };
    expect(top(false)).toBeLessThan(0.3); expect(top(true)).toBeGreaterThan(1.2);
  });
  it('falling hurts unless switched off', () => {
    const hp = (off: boolean, mode: 'log' | 'enforce' = 'log'): number => { const w = make((s) => { s.movement.noFall = off; s.server.mode = mode; }); w.player.pos.y = 7; w.player.grounded = false; w.server.sync(w.player.pos); run(w, 1.6); return w.player.health; };
    expect(hp(false)).toBeLessThan(80); expect(hp(true)).toBe(100); expect(hp(true, 'enforce')).toBeLessThan(80);
  });
  it('items, containers and doors can be used from nearby', () => {
    const w = make();
    for (const kind of ['item', 'container', 'door'] as const) {
      const e = w.entities.list.find((x) => x.kind === kind && face(w, x, 1.3))!; expect(e, kind).toBeDefined();
      const n = w.inventory.reduce((s, i) => s + i.qty, 0); w.step(DT); expect(w.focus?.id, kind).toBe(e.id);
      w.startUse(); run(w, 2);
      if (kind === 'door') expect(e.door!.box.open).toBe(true); else expect(w.inventory.reduce((s, i) => s + i.qty, 0)).toBeGreaterThan(n);
    }
    expect(rules(w)).toEqual([]);
  });
  it('extended reach works until the server enforces its limit', () => {
    for (const mode of ['log', 'enforce'] as const) {
      const w = make((s) => { s.interact.extended = true; s.interact.reach = 8; s.server.mode = mode; }), e = w.entities.list.find((x) => x.kind === 'item' && face(w, x, 5))!;
      w.step(DT); expect(w.focus?.kind).toBe('item'); w.startUse(); run(w, 1); expect(e).toBeDefined();
      expect(w.inventory.length).toBe(mode === 'log' ? 1 : 0); expect(rules(w)).toContain('Reach');
    }
  });
  it('pulls items and duplicates stacks only without enforcement', () => {
    for (const mode of ['log', 'enforce'] as const) {
      const w = make((s) => { s.server.mode = mode; s.interact.pullRadius = 60; }), n = w.pullItems(() => true); w.entities.step(0);
      if (mode === 'log') expect(n).toBeGreaterThan(5); else expect(n).toBe(0);
      w.inventory.push({ def: w.entities.list.find((e) => e.item)!.item!.def, qty: 2 }); expect(w.dupe()!.ok).toBe(mode === 'log'); expect(w.inventory[0]!.qty).toBe(mode === 'log' ? 4 : 2);
    }
  });
  it('silent aim hits beside the crosshair without turning the view', () => {
    const shoot = (on: boolean, mode: 'log' | 'enforce'): { hit: boolean; turned: number; rules: string[] } => {
      const w = make((s) => { s.aim.silent = { enabled: on, fov: 15, hitChance: 100, visibleOnly: true }; s.server.mode = mode; s.simulation.hostileFire = false; });
      const b = w.spawnBot({ team: 'BRAVO', behavior: 'stationary' }); b.place({ x: -3, y: 0, z: 14 }, 0); b.ai.home = { x: -3, y: 0, z: 14, yaw: 0 }; run(w, 0.3);
      const e = w.player.eye, j = b.rig.joints.head; w.player.yaw = Math.atan2(-(j.x - e.x), -(j.z - e.z)) + 0.14; w.player.pitch = 0;
      const yaw = w.player.yaw; w.step(DT, { ...idleInput(), fire: true }); run(w, 0.3); return { hit: b.health < 100, turned: Number(Math.abs(w.player.yaw - yaw).toFixed(9)), rules: rules(w) };
    };
    expect(shoot(false, 'log')).toMatchObject({ hit: false }); expect(shoot(true, 'log')).toEqual({ hit: true, turned: 0, rules: ['Shot angle'] }); expect(shoot(true, 'enforce').hit).toBe(false);
  });
  it('bullets need flight time, instant hit does not', () => {
    const steps = (instant: boolean): number => {
      const w = make((s) => { s.aim.damage.instantHit = instant; s.aim.recoil.noSpread = true; s.simulation.hostileFire = false; }); const b = w.spawnBot({ team: 'BRAVO', behavior: 'stationary' }); b.place({ x: -3, y: 0, z: 2 }, 0); b.ai.home = { x: -3, y: 0, z: 2, yaw: 0 }; run(w, 0.3);
      const e = w.player.eye, c = b.rig.joints.chest; w.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z)); w.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
      for (let i = 1; i < 30; i++) { w.step(DT, { ...idleInput(), fire: i === 1 }); if (b.health < 100) return i; } return 99;
    };
    expect(steps(true)).toBe(1); expect(steps(false)).toBeGreaterThan(3); expect(steps(false)).toBeLessThan(10);
  });
  it('hides players beyond the data range and describes the rest in packets', () => {
    const w = make((s) => { s.server.relevance = 30; }, 10); w.net.capture = true; run(w, 0.5);
    const known = w.bots.filter((b) => b.replicated); expect(known.length).toBeLessThan(10); for (const b of w.bots) expect(b.replicated).toBe(b.vis.distance <= 30);
    const p = w.net.packets.find((x) => x.type === 1)!, r = decode(p.bytes)[0]!; expect(r.x).toBeCloseTo(w.player.pos.x, 2); expect(r.z).toBeCloseTo(w.player.pos.z, 2);
    for (const q of w.net.packets.filter((x) => x.type === 2)) for (const row of decode(q.bytes)) expect(w.bot(`N-${String(row.id).padStart(2, '0')}`)).toBeDefined();
  });
  it('teleports stay inside the map', () => {
    const w = make(), b = w.map.bounds;
    for (const [x, z] of [[999, 999], [-999, 0], [0, -999], [-22, 16]] as const) { w.teleport({ x, y: 0, z }); const p = w.player.pos; expect(p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1).toBe(true); expect(w.grid.overlaps(p.x - 0.25, p.y + 0.3, p.z - 0.25, p.x + 0.25, p.y + 1.7, p.z + 0.25)).toBe(false); }
  });
  it('creatures move on walkable ground and can be eliminated', () => {
    const w = make(), c = w.entities.list.filter((e) => e.life), from = c.map((e) => ({ ...e.pos })); run(w, 40);
    expect(c.filter((e, i) => Math.hypot(e.pos.x - from[i]!.x, e.pos.z - from[i]!.z) > 1.5).length).toBeGreaterThan(5);
    for (const e of c) expect(w.grid.overlaps(e.pos.x - 0.05, e.pos.y + 0.5, e.pos.z - 0.05, e.pos.x + 0.05, e.pos.y + 1, e.pos.z + 0.05), e.id).toBe(false);
    expect(w.entities.hurt(c[0]!, 500)).toBe(true); expect(c[0]!.life!.alive).toBe(false);
  });
});
