import { clamp, damp, wrap, yawTo, pitchTo } from '../math';
import { moveBody } from '../Mover';
import type { Bot } from './Bot';
import type { V3 } from './types';
import type { World } from './World';

const SIGHT = 48;
const HALF_FOV = 1.15;
const WALK = 1.55, JOG = 3.6, RUN = 4.8;

export interface Threat { id: string; eye: V3; chest: V3; alive: boolean }

function findThreat(w: World, b: Bot): Threat | null {
  let best: Threat | null = null, bd = SIGHT;
  for (const t of w.threatsOf(b)) {
    const dx = t.chest.x - b.pos.x, dz = t.chest.z - b.pos.z, d = Math.hypot(dx, dz);
    const near = d < 4 || t.id === b.ai.targetId;
    if (d >= bd || (!near && Math.abs(wrap(yawTo(dx, dz) - b.yaw)) > HALF_FOV)) continue;
    const e = b.eye;
    if (!w.grid.lineOfSight(e.x, e.y, e.z, t.eye.x, t.eye.y, t.eye.z) && !w.grid.lineOfSight(e.x, e.y, e.z, t.chest.x, t.chest.y, t.chest.z)) continue;
    bd = d; best = t;
  }
  return best;
}

/** A spot nearby from which the threat cannot see a crouched body. */
function findCover(w: World, b: Bot, from: V3): V3 | null {
  let best: V3 | null = null, score = Infinity;
  for (let i = 0; i < 14; i++) {
    const n = w.nav.randomNear(b.pos.x, b.pos.z, 11, w.rng);
    if (n < 0) continue;
    const p = w.nav.point(n);
    if (w.grid.lineOfSight(from.x, from.y, from.z, p.x, p.y + 0.95, p.z)) continue;
    const s = Math.hypot(p.x - b.pos.x, p.z - b.pos.z) + Math.abs(p.y - b.pos.y) * 3;
    if (s < score) { score = s; best = p; }
  }
  return best;
}

const goTo = (w: World, b: Bot, p: V3): boolean => {
  const path = w.requestPath(b.pos, p);
  if (path) b.ai.path = path;
  return !!path;
};

function wander(w: World, b: Bot, dt: number): void {
  const ai = b.ai;
  if (ai.path.length) {
    b.action = 'Patrolling';
    return;
  }
  if (ai.wait > 0) {
    ai.wait -= dt;
    b.action = 'Holding';
    return;
  }
  const p = w.map.waypoints[Math.floor(w.rng() * w.map.waypoints.length)];
  if (p && goTo(w, b, w.nav.snap(p))) ai.wait = 0.8 + w.rng() * 3.5;
  else ai.wait = 0.4;
}

function shoot(w: World, b: Bot, t: Threat, dt: number): void {
  const ai = b.ai;
  ai.cooldown -= dt;
  if (!w.settings.hostileFire || ai.sawFor < 0.55 || ai.cooldown > 0) return;
  if (ai.burst <= 0) ai.burst = 2 + Math.floor(w.rng() * 4);
  w.botFire(b, t);
  ai.burst--;
  ai.cooldown = ai.burst > 0 ? 0.11 : 0.7 + w.rng() * 1.1;
}

/** Runs perception, decisions, steering and animation of one bot for one step. */
export function stepBot(w: World, b: Bot, dt: number): void {
  const ai = b.ai;
  if (!b.alive) {
    b.deadFor += dt;
    b.action = 'Down';
    b.vel.x = b.vel.z = 0;
    b.rig.update(dt, b.rigInput());
    if (w.settings.respawn && b.deadFor > 6) w.respawnBot(b);
    return;
  }
  let speed = WALK, faceYaw: number | null = null, facePitch = 0, threat: Threat | null = null;
  const fights = b.behavior !== 'passive' && b.behavior !== 'strafe';

  if (b.behavior === 'strafe') {
    stepStrafe(w, b, dt);
    return;
  }

  if (fights) {
    ai.sense -= dt;
    if (ai.sense <= 0) {
      ai.sense = 0.18 + w.rng() * 0.08;
      const seen = findThreat(w, b);
      if (seen) {
        if (seen.id !== ai.targetId) ai.sawFor = 0;
        ai.targetId = seen.id;
        ai.lastSeen = { x: seen.chest.x, y: seen.chest.y, z: seen.chest.z };
        ai.forgetIn = 4;
      } else ai.targetId = null;
    }
    threat = ai.targetId ? w.threat(ai.targetId) : null;
    if (!threat?.alive) { threat = null; ai.targetId = null; }
  }

  b.crouching = false;
  if (threat) {
    ai.sawFor += dt;
    const e = b.eye;
    const dx = threat.chest.x - e.x, dy = threat.chest.y - e.y, dz = threat.chest.z - e.z;
    faceYaw = yawTo(dx, dz);
    facePitch = pitchTo(dx, dy, dz);
    b.aiming = true;
    b.action = 'Engaging';
    if (b.behavior === 'combat') {
      ai.coverIn -= dt;
      speed = JOG;
      if (ai.coverIn <= 0) {
        ai.coverIn = 2.6 + w.rng() * 2.5;
        const c = findCover(w, b, threat.eye);
        if (c) goTo(w, b, c);
      }
      if (ai.path.length) b.action = 'Moving to cover';
    } else ai.path = [];
    if (Math.abs(wrap(faceYaw - b.yaw)) < 0.12) shoot(w, b, threat, dt);
  } else if (ai.lastSeen && ai.forgetIn > 0) {
    ai.forgetIn -= dt;
    b.aiming = true;
    b.action = 'Searching';
    if (b.behavior === 'combat') {
      speed = JOG;
      if (!ai.path.length) {
        // Crouch in cover for a moment, then push to the last known position.
        if (ai.forgetIn > 2.4) { b.crouching = true; b.action = 'In cover'; } else goTo(w, b, ai.lastSeen);
      }
    }
    if (!ai.path.length) faceYaw = yawTo(ai.lastSeen.x - b.pos.x, ai.lastSeen.z - b.pos.z);
  } else {
    ai.lastSeen = null;
    b.aiming = false;
    if (b.behavior === 'stationary') {
      ai.home ??= w.postFor(b);
      if (Math.hypot(ai.home.x - b.pos.x, ai.home.z - b.pos.z) > 0.8 && !ai.path.length) goTo(w, b, ai.home);
      b.action = ai.path.length ? 'Returning to post' : 'Guarding';
      if (!ai.path.length) faceYaw = ai.home.yaw + Math.sin(w.time * 0.5 + b.ai.lane) * 0.7;
    } else {
      if (b.behavior === 'combat') speed = 2.6;
      wander(w, b, dt);
      if (!ai.path.length) faceYaw = b.yaw + Math.sin(w.time * 0.8 + b.ai.lane) * 0.02;
    }
  }

  // Steering along the path.
  let wx = 0, wz = 0;
  const next = ai.path[0];
  if (next) {
    const dx = next.x - b.pos.x, dz = next.z - b.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.3) ai.path.shift();
    else { wx = (dx / d) * speed; wz = (dz / d) * speed; }
  }
  for (const o of w.bots) {
    if (o === b || !o.alive) continue;
    const dx = b.pos.x - o.pos.x, dz = b.pos.z - o.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.8 && Math.abs(b.pos.y - o.pos.y) < 1.5) {
      const k = ((0.8 - d) * 3) / (d || 1);
      wx += dx * k + dz * k * 0.5; wz += dz * k - dx * k * 0.5;
    }
  }
  const k = damp(9, dt);
  b.vel.x += (wx - b.vel.x) * k;
  b.vel.z += (wz - b.vel.z) * k;
  const ox = b.pos.x, oz = b.pos.z;
  moveBody(w.grid, b, dt);
  if (next) {
    const moved = Math.hypot(b.pos.x - ox, b.pos.z - oz);
    ai.stuck = moved < speed * dt * 0.25 ? ai.stuck + dt : 0;
    if (ai.stuck > 0.8) { ai.path = []; ai.stuck = 0; ai.wait = 0.2; }
  }

  const mv = Math.hypot(b.vel.x, b.vel.z);
  if (faceYaw === null && mv > 0.3) faceYaw = yawTo(b.vel.x, b.vel.z);
  if (faceYaw !== null) b.yaw = wrap(b.yaw + wrap(faceYaw - b.yaw) * damp(threat ? 9 : 6, dt));
  b.pitch += (clamp(facePitch, -0.9, 0.9) - b.pitch) * damp(8, dt);
  b.syncRoot();
  b.rig.update(dt, b.rigInput(mv < 0.3 && !threat ? Math.sin(w.time * 0.6 + ai.lane) * 0.5 : 0));
}

/** Target dummy for the range. Position is a pure function of the target clock, so runs are comparable. */
function stepStrafe(w: World, b: Bot, dt: number): void {
  const k = b.ai.lane;
  const home = b.ai.home!;
  const at = (t: number): number => home.x + Math.sin(t * (0.55 + k * 0.11) + k) * 1.7 + Math.sin(t * (1.3 + k * 0.17)) * 0.8;
  const t = w.targetClock;
  b.vel.x = clamp((at(t) - at(t - 1 / 60)) * 60, -RUN, RUN);
  b.pos.x = at(t); b.pos.y = home.y; b.pos.z = home.z;
  b.yaw = Math.PI;
  b.aiming = true;
  b.action = 'Strafing';
  b.syncRoot();
  b.rig.update(dt, b.rigInput());
}
