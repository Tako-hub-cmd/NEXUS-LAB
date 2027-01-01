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
