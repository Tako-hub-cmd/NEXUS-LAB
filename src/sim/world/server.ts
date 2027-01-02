import type { StaticGrid } from '../map/StaticGrid';
import type { Player } from './World';
import type { V3 } from './types';

export type Rule = 'Speed' | 'Teleport' | 'Collision' | 'Flight' | 'Step height' | 'Stamina' | 'Fall damage' | 'Shot angle' | 'Damage' | 'Hit timing' | 'Reach' | 'Line of sight' | 'Action time' | 'Item move' | 'Item count';
export type ServerMode = 'trust' | 'log' | 'enforce';
export interface Flag { id: number; rule: Rule; detail: string; at: number; count: number; rejected: boolean }

const MAX_SPEED = 6.1 * 1.12, WINDOW = 0.5;

/**
 * Stand-in for an authoritative game server. It knows only what a server would
 * know: reported positions, shots and actions. In `enforce` it overrides the client.
 */
export class ServerSim {
  mode: ServerMode = 'log';
  readonly flags: Flag[] = [];
  /** 100 is inconspicuous; every violation lowers it, quiet time restores it. */
  trust = 100;
  corrections = 0;
  stamina = 100;
  private readonly valid: V3 = { x: 0, y: 0, z: 0 };
  private readonly start: V3 = { x: 0, y: 0, z: 0 };
  private readonly last: V3 = { x: 0, y: 0, z: 0 };
  private elapsed = 0; private air = 0; private tired = 0; private now = 0; private next = 1; private primed = false;

  /** Accepts a position without checks, e.g. after a respawn. */
  sync(p: V3): void { for (const v of [this.valid, this.start, this.last]) Object.assign(v, { x: p.x, y: p.y, z: p.z }); this.elapsed = this.air = this.tired = 0; this.primed = true; }
  reset(): void { this.flags.length = 0; this.trust = 100; this.corrections = 0; this.stamina = 100; this.primed = false; }

  /** Records a violation. Returns true when the server rejects the action. */
  flag(rule: Rule, detail: string, weight = 4): boolean {
    if (this.mode === 'trust') return false;
    const rejected = this.mode === 'enforce', f = this.flags[0];
    this.trust = Math.max(0, this.trust - weight);
    if (f && f.rule === rule && this.now - f.at < 2.5) { f.count++; f.at = this.now; f.detail = detail; f.rejected = rejected; }
    else { this.flags.unshift({ id: this.next++, rule, detail, at: this.now, count: 1, rejected }); this.flags.length = Math.min(40, this.flags.length); }
    return rejected;
  }

  /** Checks the movement of one step. Returns true when the client was set back. */
  check(g: StaticGrid, p: Player, dt: number): boolean {
    this.now += dt;
    this.trust = Math.min(100, this.trust + dt * 0.4);
    if (!this.primed) { this.sync(p.pos); return false; }
    const q = p.pos, dx = q.x - this.last.x, dy = q.y - this.last.y, dz = q.z - this.last.z, step = Math.hypot(dx, dz), speed = step / dt;
    let bad = false;
    const hit = (rule: Rule, detail: string, weight?: number): void => { bad = this.flag(rule, detail, weight) || bad; };
    if (Math.hypot(dx, dy, dz) > 2) { hit('Teleport', `${Math.hypot(dx, dy, dz).toFixed(1)} m in one step`, 15); if (!bad) this.sync(q); }
    else {
      this.stamina = speed > 4.4 ? Math.max(0, this.stamina - dt * 10) : Math.min(100, this.stamina + dt * 14);
      this.tired = this.stamina === 0 && speed > 4.4 ? this.tired + dt : 0;
      if (this.tired > 1) { hit('Stamina', 'Sprinting with empty stamina'); this.tired = 0; }
      if (dy > 0.62 && p.grounded) hit('Step height', `${dy.toFixed(2)} m ledge in one step`);
      const floor = g.floorAt(q.x, q.z, q.y + 0.05, 0.3);
      this.air = q.y - floor > 0.5 && dy > -0.02 ? this.air + dt : 0;
      if (this.air > 0.9) { hit('Flight', `${(q.y - floor).toFixed(1)} m above ground without falling`); this.air = 0.4; }
      if (g.overlaps(q.x - 0.22, q.y + 0.5, q.z - 0.22, q.x + 0.22, q.y + 1.1, q.z + 0.22)) hit('Collision', 'Position inside solid geometry', 1);
      this.elapsed += dt;
      if (this.elapsed >= WINDOW) {
        const v = Math.hypot(q.x - this.start.x, q.z - this.start.z) / this.elapsed;
        if (v > MAX_SPEED) hit('Speed', `${v.toFixed(1)} m/s, limit ${MAX_SPEED.toFixed(1)}`, 5);
        this.elapsed = 0;
        if (!bad) { Object.assign(this.valid, this.start); Object.assign(this.start, q); }
      }
    }
    if (bad) {
      Object.assign(q, this.valid);
      p.vel.x = p.vel.y = p.vel.z = 0;
      this.corrections++;
      const v = { ...this.valid }; this.sync(v);
      return true;
    }
    Object.assign(this.last, { x: q.x, y: q.y, z: q.z });
    return false;
  }
}
