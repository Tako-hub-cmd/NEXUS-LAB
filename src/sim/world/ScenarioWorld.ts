import { DEG, clamp, damp, lerp, pitchTo, wrap, yawTo } from '../math';
import { StaticGrid } from '../map/StaticGrid';
import type { MapDef } from '../map/types';
import { Bot } from './Bot';
import type { SimEvent, SimWorld, Team, V3, View } from './types';
import { updateVisibility } from './visibility';

/** Keyframe: seconds, x, z and optional flags ('c' crouched). */
export type Key = readonly [t: number, x: number, z: number, flag?: 'c'];
export interface Actor { name: string; path: readonly Key[] }
/** What the reviewed player looks at from `t` on: a fixed point, or a target's live position. */
export type Gaze = readonly [t: number, at: readonly [x: number, y: number, z: number] | { target: number; error?: number }, rate?: number];
export interface Clip {
  id: string;
  duration: number;
  suspect: readonly Key[];
  targets: readonly Actor[];
  gaze: readonly Gaze[];
  /** Spectator camera position and look-at point. */
  camera: { at: [number, number, number]; to: [number, number, number] };
  /** Things an observer should notice, shown as markers on the timeline. */
  marks: readonly { t: number; text: string }[];
}
export interface Track { yaw: Float32Array; pitch: Float32Array; /** Crosshair to nearest opponent, degrees. */ error: Float32Array; /** 1 while that opponent is in line of sight. */ los: Uint8Array; rate: number }

const RATE = 60, EYE = 1.66;

function sample(path: readonly Key[], t: number): { x: number; z: number; vx: number; vz: number; crouch: boolean; dist: number } {
  let dist = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]!, b = path[i + 1]!, d = Math.hypot(b[1] - a[1], b[2] - a[2]);
    if (t < b[0]) {
      const T = b[0] - a[0], u = clamp((t - a[0]) / T, 0, 1);
      return { x: lerp(a[1], b[1], u), z: lerp(a[2], b[2], u), vx: t < a[0] ? 0 : (b[1] - a[1]) / T, vz: t < a[0] ? 0 : (b[2] - a[2]) / T, crouch: a[3] === 'c', dist: dist + d * u };
    }
    dist += d;
  }
  const l = path[path.length - 1]!;
  return { x: l[1], z: l[2], vx: 0, vz: 0, crouch: l[3] === 'c', dist };
}

/** Records the aim of a clip once; afterwards every time can be looked up, so scrubbing is exact. */
export function computeTrack(clip: Clip, grid: StaticGrid): Track {
  const n = Math.ceil(clip.duration * RATE) + 1;
  const t: Track = { yaw: new Float32Array(n), pitch: new Float32Array(n), error: new Float32Array(n), los: new Uint8Array(n), rate: RATE };
  let yaw = 0, pitch = 0, g = 0;
  for (let i = 0; i < n; i++) {
    const time = i / RATE, s = sample(clip.suspect, time), ey = s.crouch ? 1.15 : EYE;
    while (g + 1 < clip.gaze.length && clip.gaze[g + 1]![0] <= time) g++;
    const [, at, rate = 7] = clip.gaze[g]!;
    let p: readonly [number, number, number];
    if ('target' in at) {
      const q = sample(clip.targets[at.target]!.path, time), e = at.error ?? 0;
      p = [q.x + Math.sin(time * 1.7) * e, (q.crouch ? 1.1 : 1.6) + Math.sin(time * 2.3) * e * 0.3, q.z];
    } else p = at;
    const dx = p[0] - s.x, dy = p[1] - ey, dz = p[2] - s.z, k = i ? damp(rate, 1 / RATE) : 1;
    yaw = wrap(yaw + wrap(yawTo(dx, dz) - yaw) * k);
    pitch += (pitchTo(dx, dy, dz) - pitch) * k;
    // Hand tremor keeps the movement human.
    t.yaw[i] = yaw + (Math.sin(time * 5.1) + Math.sin(time * 8.7 + 1)) * 0.0018;
    t.pitch[i] = pitch + Math.sin(time * 6.3 + 2) * 0.0015;
    let best = 180, los = 0;
    for (const a of clip.targets) {
      const q = sample(a.path, time), h = q.crouch ? 1.1 : 1.6, ax = q.x - s.x, ay = h - ey, az = q.z - s.z, len = Math.hypot(ax, ay, az);
      const c = Math.cos(t.pitch[i]!), dot = (-Math.sin(t.yaw[i]!) * c * ax + Math.sin(t.pitch[i]!) * ay - Math.cos(t.yaw[i]!) * c * az) / len;
      const deg = Math.acos(clamp(dot, -1, 1)) / DEG;
      if (deg < best) { best = deg; los = grid.lineOfSight(s.x, ey, s.z, q.x, h, q.z) || grid.lineOfSight(s.x, ey, s.z, q.x, h * 0.65, q.z) ? 1 : 0; }
    }
    t.error[i] = best; t.los[i] = los;
  }
  return t;
}

/** Share of the hidden time in which the crosshair stayed close to an opponent, in percent. */
export function hiddenTracking(t: Track, limit = 4): { seconds: number; share: number } {
  let hidden = 0, on = 0;
  for (let i = 0; i < t.error.length; i++) if (!t.los[i]) { hidden++; if (t.error[i]! < limit) on++; }
  return { seconds: on / t.rate, share: hidden ? (on / hidden) * 100 : 0 };
}

/** Playback world for recorded situations: every pose is a pure function of time. */
export class ScenarioWorld implements SimWorld {
  readonly grid: StaticGrid;
  readonly bots: Bot[] = [];
  readonly aim = null;
  readonly events: SimEvent[] = [];
  readonly viewerTeam: Team = 'ALPHA';
  aspect = 16 / 9;
  t = 0;
  speed = 1;
  playing = false;
  cam: 'pov' | 'spectator' = 'pov';
  clip: Clip | null = null;
  track: Track | null = null;
  private readonly cached = new Map<Clip, Track>();
  private readonly eye: V3 = { x: 0, y: EYE, z: 0 };
  private readonly look: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, fov: 56 };

  constructor(readonly map: MapDef) { this.grid = new StaticGrid(map.boxes); }

  get viewerId(): string | null { return this.cam === 'pov' ? 'S-00' : null; }
  get viewer(): { pos: V3; yaw: number } { return this.bots[0] ?? { pos: this.eye, yaw: 0 }; }

  /** Aim and visibility of a clip over its whole length, computed once. */
  trackOf(clip: Clip): Track {
    let t = this.cached.get(clip);
    if (!t) this.cached.set(clip, (t = computeTrack(clip, this.grid)));
    return t;
  }

  load(clip: Clip): void {
    if (this.clip === clip) return;
    this.clip = clip;
    this.track = this.trackOf(clip);
    this.bots.length = 0;
    this.bots.push(new Bot('S-00', 'Reviewed player', 'ALPHA', 'patrol', 1), ...clip.targets.map((a, i) => new Bot(`T-0${i + 1}`, a.name, 'BRAVO', 'patrol', i + 2)));
    this.seek(0);
  }

  seek(t: number): void {
    if (!this.clip || !this.track) return;
    this.t = clamp(t, 0, this.clip.duration);
    const i = Math.min(this.track.yaw.length - 1, Math.round(this.t * this.track.rate));
    this.bots.forEach((b, n) => {
      const s = sample(n ? this.clip!.targets[n - 1]!.path : this.clip!.suspect, this.t);
      Object.assign(b.pos, { x: s.x, y: 0, z: s.z });
      Object.assign(b.vel, { x: s.vx, y: 0, z: s.vz });
      b.crouching = s.crouch;
      b.aiming = n === 0 || Math.hypot(s.vx, s.vz) < 2.5;
      if (n === 0) { b.yaw = this.track!.yaw[i]!; b.pitch = this.track!.pitch[i]!; }
      else {
        const me = this.bots[0]!.pos, moving = Math.hypot(s.vx, s.vz) > 0.2;
        b.yaw = moving ? yawTo(s.vx, s.vz) : yawTo(me.x - s.x, me.z - s.z);
      }
      b.syncRoot();
      b.rig.settle(b.rigInput(), (s.dist / 1.6) * Math.PI * 2);
    });
    const p = this.bots[0]!;
    this.eye.x = p.pos.x; this.eye.z = p.pos.z; this.eye.y = p.crouching ? 1.15 : EYE;
    const v = this.view(this.look);
    for (const b of this.bots.slice(1)) updateVisibility(this.grid, b, this.eye, v, this.aspect);
    p.vis.distance = Math.hypot(v.x - p.pos.x, v.z - p.pos.z);
    p.vis.los = true; p.vis.state = this.cam === 'pov' ? 'offscreen' : 'visible';
  }

  step(dt: number): void {
    if (!this.clip) return;
    if (this.playing) {
      this.t += dt * this.speed;
      if (this.t >= this.clip.duration) { this.t = this.clip.duration; this.playing = false; }
    }
    this.seek(this.t);
  }

  view(out: View): View {
    const b = this.bots[0];
    out.roll = 0; out.fov = 56;
    if (this.cam === 'pov' && b) {
      Object.assign(out, this.eye); out.yaw = b.yaw; out.pitch = b.pitch;
    } else {
      const c = this.clip?.camera ?? { at: [0, 9, 14], to: [0, 0, 0] };
      out.x = c.at[0]!; out.y = c.at[1]!; out.z = c.at[2]!;
      const dx = c.to[0]! - out.x, dy = c.to[1]! - out.y, dz = c.to[2]! - out.z;
      out.yaw = yawTo(dx, dz); out.pitch = pitchTo(dx, dy, dz);
    }
    return out;
  }
}
