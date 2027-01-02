import type { NavPoint } from '../ai/NavGrid';
import { HITBOXES, Rig, type HitPart } from '../Rig';
import type { Body } from '../Mover';
import type { Behavior, Team, V3, VisState } from './types';

export const CALLSIGNS = ['Kestrel', 'Vektor', 'Halden', 'Brandt', 'Corso', 'Mirek', 'Osprey', 'Dragan', 'Lennox', 'Tarn', 'Sable', 'Ivo', 'Renko', 'Falk', 'Castor', 'Nyx', 'Jarek', 'Volk', 'Eskil', 'Maro'];

const WEAPONS = ['NX-4 Carbine', 'KR-12 Rifle', 'MP-9 Compact', 'SR-7 Marksman', 'PD-5 Pistol'];

export class Bot implements Body {
  readonly weapon: string;
  /** The client has received this player's state. */
  replicated = true;
  readonly pos: V3 = { x: 0, y: 0, z: 0 };
  readonly vel: V3 = { x: 0, y: 0, z: 0 };
  readonly rig: Rig;
  height = 1.8;
  grounded = true;
  yaw = 0;
  pitch = 0;
  health = 100;
  alive = true;
  deadFor = -1;
  aiming = false;
  crouching = false;
  /** Human readable current action for tables. */
  action = 'Idle';
  /** Sky visibility 0..1, used to light the character like its surroundings. */
  ambient = 1;
  readonly vis: { state: VisState; los: boolean; distance: number } = { state: 'offscreen', los: false, distance: 0 };
  readonly ai = {
    path: [] as NavPoint[],
    wait: 0,
    sense: 0,
    targetId: null as string | null,
    lastSeen: null as V3 | null,
    sawFor: 0,
    forgetIn: 0,
    burst: 0,
    cooldown: 0,
    coverIn: 2,
    home: null as (V3 & { yaw: number }) | null,
    stuck: 0,
    lane: 0,
  };

  constructor(readonly id: string, public name: string, public team: Team, public behavior: Behavior, seed: number) {
    this.rig = new Rig(seed);
    this.weapon = WEAPONS[(seed * 7) % WEAPONS.length]!;
  }

  get eye(): V3 { return this.rig.joints.head; }

  place(p: V3, yaw = this.yaw): void {
    Object.assign(this.pos, p);
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.yaw = yaw;
    this.ai.path = [];
    this.ai.targetId = null;
    this.ai.lastSeen = null;
    this.ai.wait = 0;
    this.syncRoot();
    this.rig.update(0, this.rigInput());
  }

  syncRoot(): void {
    this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.rig.root.rotation.y = this.yaw;
  }

  rigInput(headYaw = 0): Parameters<Rig['update']>[1] {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return {
      forward: -this.vel.x * s - this.vel.z * c, right: this.vel.x * c - this.vel.z * s,
      aiming: this.aiming, aimPitch: this.pitch, headYaw, crouch: this.crouching, dead: this.deadFor,
    };
  }

  /** Distance along the ray to the first hitbox, or null. */
  hitTest(o: V3, d: V3, max: number): { t: number; part: HitPart } | null {
    const cx = this.pos.x - o.x, cy = this.pos.y + 0.9 - o.y, cz = this.pos.z - o.z;
    const along = cx * d.x + cy * d.y + cz * d.z;
    if (along < -1.3 || cx * cx + cy * cy + cz * cz - along * along > 1.7) return null;
    let best: { t: number; part: HitPart } | null = null;
    for (const h of HITBOXES) {
      const t = rayCapsule(o, d, this.rig.joints[h.a], this.rig.joints[h.b], h.r);
      if (t !== null && t <= (best?.t ?? max)) best = { t, part: h.part };
    }
    return best;
  }
}

/** Entry distance of a ray into a capsule, by stepping the closest-point equation. */
export function rayCapsule(o: V3, d: V3, a: V3, b: V3, r: number): number | null {
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
  const wx = o.x - a.x, wy = o.y - a.y, wz = o.z - a.z;
  const uu = ux * ux + uy * uy + uz * uz, ud = ux * d.x + uy * d.y + uz * d.z;
  const uw = ux * wx + uy * wy + uz * wz, dw = d.x * wx + d.y * wy + d.z * wz;
  const den = uu - ud * ud;
  let s = uu < 1e-9 ? 0 : den > 1e-9 ? (uw - ud * dw) / den : 0;
  s = s < 0 ? 0 : s > 1 ? 1 : s;
  const t = s * ud - dw;
  if (t < 0) return null;
  const px = wx + d.x * t - ux * s, py = wy + d.y * t - uy * s, pz = wz + d.z * t - uz * s;
  const q = px * px + py * py + pz * pz;
  return q <= r * r ? Math.max(0, t - Math.sqrt(r * r - q)) : null;
}
