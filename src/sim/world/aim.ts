import type { AimSettings } from '@/core/settings';
import { DEG, clamp, damp, pitchTo, wrap, yawTo } from '../math';
import type { Bot } from './Bot';
import type { Team, V3 } from './types';

export interface TriggerEvent { target: string; entered: number; fired: number | null }

/** Live state of the aim demonstrations. Written by the world step, read by overlay and UI. */
export interface AimState {
  targetId: string | null;
  /** Angle between crosshair and aim point in degrees. */
  error: number;
  point: V3;
  active: boolean;
  lockedFor: number;
  /** Target of the last redirected shot. */
  silentId: string | null;
  trigger: { state: 'off' | 'idle' | 'detected' | 'fired'; targetId: string | null; progress: number; log: TriggerEvent[] };
}

export const createAimState = (): AimState => ({
  targetId: null, error: 0, point: { x: 0, y: 0, z: 0 }, active: false, lockedFor: 0, silentId: null,
  trigger: { state: 'off', targetId: null, progress: 0, log: [] },
});

export function aimPoint(b: Bot, region: AimSettings['assist']['region'], out: V3): V3 {
  const j = b.rig.joints;
  if (region === 'head') return Object.assign(out, { x: j.head.x, y: j.head.y, z: j.head.z });
  const a = region === 'upper' ? j.neck : j.chest, c = region === 'upper' ? j.chest : j.pelvis;
  out.x = (a.x + c.x) / 2; out.y = (a.y + c.y) / 2; out.z = (a.z + c.z) / 2;
  return out;
}

export function angleTo(eye: V3, yaw: number, pitch: number, p: V3): { dy: number; dp: number; deg: number } {
  const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z;
  const y = wrap(yawTo(dx, dz) - yaw), q = pitchTo(dx, dy, dz) - pitch;
  const len = Math.hypot(dx, dy, dz) || 1, c = Math.cos(pitch);
  const dot = (-Math.sin(yaw) * c * dx + Math.sin(pitch) * dy - Math.cos(yaw) * c * dz) / len;
  return { dy: y, dp: q, deg: Math.acos(clamp(dot, -1, 1)) / DEG };
}

/** Shifts a point to where the target will be when the bullet arrives. */
export function leadPoint(b: Bot, eye: V3, speed: number, p: V3): void {
  const t = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) / speed;
  p.x += b.vel.x * t; p.z += b.vel.z * t;
}

/** Maps the 1..100 strength slider to a correction rate per second. */
export const assistRate = (strength: number): number => 0.5 + 21.5 * (strength / 100) ** 1.7;

interface AssistContext { bots: readonly Bot[]; team: Team; eye: V3; yaw: number; pitch: number; firing: boolean; ads: boolean; only?: string; /** 0 for immediate hits. */ bulletSpeed?: number }

const tmp: V3 = { x: 0, y: 0, z: 0 };

/** Picks a target and returns the view correction for this step in radians. */
export function stepAssist(s: AimState, cfg: AimSettings['assist'], ctx: AssistContext, dt: number): { yaw: number; pitch: number } {
  const none = { yaw: 0, pitch: 0 };
  s.active = false;
  if (!cfg.enabled) {
    s.targetId = null;
    return none;
  }
  s.lockedFor += dt * 1000;
  let best: Bot | null = null, score = Infinity, current: Bot | null = null;
  for (const b of ctx.bots) {
    if (!b.alive || !b.replicated || b.team === ctx.team || (ctx.only && b.id !== ctx.only) || (cfg.visibleOnly && !b.vis.los)) continue;
    const a = angleTo(ctx.eye, ctx.yaw, ctx.pitch, aimPoint(b, cfg.region, tmp));
    if (a.deg > cfg.fov) continue;
    if (b.id === s.targetId) current = b;
    const v = cfg.priority === 'crosshair' ? a.deg : cfg.priority === 'distance' ? b.vis.distance : b.health + a.deg * 0.01;
    if (v < score) { score = v; best = b; }
  }
  // Keep the current target until the switch delay has passed.
  const target = current && s.lockedFor < cfg.switchDelay ? current : best;
  if (target?.id !== s.targetId) {
    s.targetId = target?.id ?? null;
    s.lockedFor = 0;
  }
  if (!target) return none;
  aimPoint(target, cfg.region, s.point);
  if (cfg.prediction && ctx.bulletSpeed) leadPoint(target, ctx.eye, ctx.bulletSpeed, s.point);
  const a = angleTo(ctx.eye, ctx.yaw, ctx.pitch, s.point);
  s.error = a.deg;
  s.active = cfg.activation === 'always' || (cfg.activation === 'ads' ? ctx.ads : ctx.firing);
  if (!s.active) return none;
  const k = damp(assistRate(cfg.strength) / cfg.smoothness, dt);
  return { yaw: a.dy * k, pitch: a.dp * k };
}

/** Returns true in the step in which the demonstration fires. */
export function stepTrigger(s: AimState, cfg: AimSettings['trigger'], under: Bot | null, now: number): boolean {
  const t = s.trigger;
  if (!cfg.enabled) {
    t.state = 'off'; t.targetId = null; t.progress = 0;
    return false;
  }
  if (!under) {
    t.state = 'idle'; t.targetId = null; t.progress = 0;
    return false;
  }
  if (t.targetId !== under.id) {
    t.targetId = under.id;
    t.state = 'detected';
    t.log = [{ target: under.name, entered: now, fired: null }, ...t.log].slice(0, 12);
  }
  const e = t.log[0]!;
  const since = (now - e.entered) * 1000;
  t.progress = cfg.delay ? clamp(since / cfg.delay, 0, 1) : 1;
  if (since < cfg.delay) return false;
  if (e.fired === null) t.log = [{ ...e, fired: now }, ...t.log.slice(1)];
  t.state = 'fired';
  return true;
}
