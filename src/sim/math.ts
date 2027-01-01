export const DEG = Math.PI / 180;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };
/** Frame-rate independent blend factor. */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
/** Wraps an angle to (-PI, PI]. */
export function wrap(a: number): number {
  const t = (a + Math.PI) % (Math.PI * 2);
  return (t <= 0 ? t + Math.PI * 2 : t) - Math.PI;
}
/** Yaw 0 looks along -z; positive yaw turns left. Matches a three.js camera with YXZ order. */
export const yawTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
export const pitchTo = (dx: number, dy: number, dz: number): number => Math.atan2(dy, Math.hypot(dx, dz));
export function dirFrom<T extends { x: number; y: number; z: number }>(yaw: number, pitch: number, out: T): T {
  const c = Math.cos(pitch);
  out.x = -Math.sin(yaw) * c;
  out.y = Math.sin(pitch);
  out.z = -Math.cos(yaw) * c;
  return out;
}

export type Rng = () => number;
export function mulberry(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
