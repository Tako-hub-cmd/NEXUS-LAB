import { DEG, damp } from './math';

export const WEAPON = { name: 'NX-4 Carbine', rpm: 720, magazine: 30, reserve: 150, reload: 2.1, damage: 27, range: 220, velocity: 380 };
export const DAMAGE_MULT = { head: 4, body: 1, limb: 0.65 } as const;

/** Deterministic spray pattern in degrees for the n-th shot of a burst. */
export function recoilKick(n: number): { pitch: number; yaw: number } {
  return {
    pitch: n === 0 ? 0.42 : 0.72 * Math.exp(-n / 13) + 0.14,
    yaw: Math.sin(n * 0.52 + 0.4) * Math.min(1, n / 7) * 0.42,
  };
}

/** View offset caused by recoil, in degrees. Shared by the weapon, the recoil graph and the tests. */
export class Recoil {
  pitch = 0;
  yaw = 0;
  private shots = 0;
  private idle = 1;
  private tp = 0;
  private ty = 0;

  /** `compensation` 0..1 is the share of every kick that is counter-steered away. */
  fire(compensation: number): void {
    const k = recoilKick(this.shots++);
    this.tp += k.pitch * (1 - compensation);
    this.ty += k.yaw * (1 - compensation);
    this.idle = 0;
  }

  update(dt: number): void {
    this.idle += dt;
    if (this.idle > 0.16) {
      const r = damp(7, dt);
      this.tp -= this.tp * r;
      this.ty -= this.ty * r;
      if (this.idle > 0.3) this.shots = 0;
    }
    const f = damp(28, dt);
    this.pitch += (this.tp - this.pitch) * f;
    this.yaw += (this.ty - this.yaw) * f;
  }

  reset(): void { this.pitch = this.yaw = this.tp = this.ty = this.shots = 0; }
}

export interface RecoilSample { t: number; pitch: number; yaw: number; shot: boolean }

/** Runs the real recoil model for a full magazine and a second of recovery. */
export function simulateSpray(compensation: number, shots = WEAPON.magazine): RecoilSample[] {
  const r = new Recoil();
  const dt = 1 / 120, interval = 60 / WEAPON.rpm;
  const out: RecoilSample[] = [];
  let fired = 0;
  for (let t = 0; t < shots * interval + 0.9; t += dt) {
    const shot = fired < shots && t >= fired * interval - 1e-9;
    if (shot) { r.fire(compensation); fired++; }
    r.update(dt);
    out.push({ t, pitch: r.pitch, yaw: r.yaw, shot });
  }
  return out;
}

export class Weapon {
  ammo = WEAPON.magazine;
  reserve = WEAPON.reserve;
  reloading = 0;
  cooldown = 0;
  /** 0..1 aim-down-sights blend. */
  ads = 0;
  /** Counts shots, so the view model can react to each one. */
  fired = 0;
  readonly recoil = new Recoil();

  get canFire(): boolean { return this.cooldown <= 0 && this.reloading <= 0 && this.ammo > 0; }

  startReload(): boolean {
    if (this.reloading > 0 || this.ammo >= WEAPON.magazine || this.reserve <= 0) return false;
    this.reloading = WEAPON.reload;
    return true;
  }

  fire(compensation: number): void {
    this.ammo--;
    this.fired++;
    this.cooldown = 60 / WEAPON.rpm;
    this.recoil.fire(compensation);
  }

  /** Cone half-angle in radians; the first aimed shot is precise. */
  spread(speed: number): number {
    return ((1 - this.ads) * (0.55 + speed * 0.16) + this.ads * (0.03 + speed * 0.05)) * DEG;
  }

  update(dt: number, ads: boolean): void {
    this.cooldown -= dt;
    this.ads += ((ads && this.reloading <= 0 ? 1 : 0) - this.ads) * damp(15, dt);
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        const n = Math.min(WEAPON.magazine - this.ammo, this.reserve);
        this.ammo += n;
        this.reserve -= n;
      }
    }
    this.recoil.update(dt);
  }

  refill(): void {
    this.ammo = WEAPON.magazine;
    this.reserve = WEAPON.reserve;
    this.reloading = 0;
    this.recoil.reset();
  }
}
