import type { Box, Decor, Lamp, MaterialId } from './types';

export interface Opening { at: number; width: number; sill?: number; top?: number; window?: boolean }
type Extra = Partial<Pick<Box, 'tint' | 'uv' | 'ghost' | 'hidden' | 'porous'>>;

export const CONTAINER = { L: 6.1, W: 2.44, H: 2.6 };
const STEP = { rise: 0.2, run: 0.3 };

/** Helper vocabulary for describing maps in metres. x = east, z = south, y = up. */
export class MapBuilder {
  readonly boxes: Box[] = [];
  readonly decor: Decor[] = [];
  readonly lamps: Lamp[] = [];
  readonly trees: { x: number; z: number; h: number }[] = [];
  readonly grass: { x0: number; z0: number; x1: number; z1: number; n: number }[] = [];
  private seed = 7;

  /** Deterministic pseudo random number so the map is identical on every load. */
  rnd(a = 0, b = 1): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return a + (b - a) * (this.seed / 2147483647);
  }

  box(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, mat: MaterialId, extra: Extra = {}): void {
    this.boxes.push({
      x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1, mat, ...extra,
    });
  }

  /** Wall along x or z with openings. `at` is the distance from the start to the centre of the opening. */
  wall(x0: number, z0: number, x1: number, z1: number, y: number, h: number, mat: MaterialId, openings: Opening[] = [], t = 0.25, tint?: string): void {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const len = alongX ? x1 - x0 : z1 - z0;
    const seg = (a: number, b: number, ya: number, yb: number, m: MaterialId = mat, thick = t, tn = tint): void => {
      if (b - a < 0.01 || yb - ya < 0.01) return;
      if (alongX) this.box(x0 + a, z0 - thick / 2, x0 + b, z0 + thick / 2, ya, yb, m, { tint: tn });
      else this.box(x0 - thick / 2, z0 + a, x0 + thick / 2, z0 + b, ya, yb, m, { tint: tn });
    };
    let cur = 0;
    for (const o of [...openings].sort((p, q) => p.at - q.at)) {
      const a = o.at - o.width / 2, b = o.at + o.width / 2;
      const sill = o.sill ?? 0, top = o.top ?? 2.2;
      seg(cur, a, y, y + h);
      seg(a, b, y, y + sill);
      seg(a, b, y + top, y + h);
      if (o.window) this.windowFrame(x0, z0, alongX, a, b, y + sill, y + top, t);
      cur = b;
    }
    seg(cur, len, y, y + h);
  }

  private windowFrame(x0: number, z0: number, alongX: boolean, a: number, b: number, y0: number, y1: number, t: number): void {
    const f = 0.06;
    const put = (p: number, q: number, ya: number, yb: number, d: number, mat: MaterialId, tint?: string): void => {
      if (alongX) this.box(x0 + p, z0 - d, x0 + q, z0 + d, ya, yb, mat, { ghost: true, tint });
      else this.box(x0 - d, z0 + p, x0 + d, z0 + q, ya, yb, mat, { ghost: true, tint });
    };
    const d = t / 2 + 0.03;
    put(a, b, y0 - 0.02, y0 + f, d + 0.05, 'concrete');
    put(a, b, y1 - f, y1, d, 'metal', '#3b4249');
    put(a, a + f, y0, y1, d, 'metal', '#3b4249');
    put(b - f, b, y0, y1, d, 'metal', '#3b4249');
    put((a + b) / 2 - 0.02, (a + b) / 2 + 0.02, y0, y1, 0.03, 'metal', '#3b4249');
    // Some panes survived.
    if (this.rnd() > 0.45) put(a + f, (a + b) / 2, y0 + f, y1 - f, 0.006, 'glass');
    if (this.rnd() > 0.7) put((a + b) / 2, b - f, y0 + f, y1 - f, 0.006, 'glass');
  }

  /** Straight stairs. `dir` is the direction of ascent; (x, z) is the lower left corner of the footprint. */
  stairs(x: number, z: number, width: number, y: number, rise: number, dir: '+x' | '-x' | '+z' | '-z', mat: MaterialId = 'concrete'): number {
    const n = Math.round(rise / STEP.rise);
    const run = n * STEP.run;
    for (let i = 0; i < n; i++) {
      const a = i * STEP.run, b = a + STEP.run + (i < n - 1 ? 0.02 : 0);
      const y0 = mat === 'grating' ? y + (i + 1) * STEP.rise - 0.08 : Math.max(y, y + (i - 2) * STEP.rise), y1 = y + (i + 1) * STEP.rise;
      if (dir === '+x') this.box(x + a, z, x + b, z + width, y0, y1, mat);
      if (dir === '-x') this.box(x + run - b, z, x + run - a, z + width, y0, y1, mat);
      if (dir === '+z') this.box(x, z + a, x + width, z + b, y0, y1, mat);
      if (dir === '-z') this.box(x, z + run - b, x + width, z + run - a, y0, y1, mat);
    }
    return run;
  }

  railing(x0: number, z0: number, x1: number, z1: number, y: number): void {
    const t = 0.025;
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const len = alongX ? x1 - x0 : z1 - z0;
    this.box(x0 - t, z0 - t, x1 + t, z1 + t, y, y + 1.05, 'metal', { hidden: true, porous: true });
    for (const h of [0.5, 1.0]) this.box(x0 - t, z0 - t, x1 + t, z1 + t, y + h, y + h + 0.05, 'metal', { ghost: true, tint: '#8a7433' });
    for (let d = 0; d <= len + 0.01; d += len / Math.max(1, Math.round(len / 1.5))) {
      const px = alongX ? x0 + d : x0, pz = alongX ? z0 : z0 + d;
      this.box(px - t, pz - t, px + t, pz + t, y, y + 1.05, 'metal', { ghost: true, tint: '#8a7433' });
    }
  }

  /** Shipping container, closed or with both ends open. */
  container(x: number, z: number, alongX: boolean, y: number, tint: string, open = false): void {
    const { L, W, H } = CONTAINER;
    const x1 = x + (alongX ? L : W), z1 = z + (alongX ? W : L);
    const frame = '#4a4f55';
    if (open) {
      const t = 0.08;
      this.box(x, z, x1, z1, y, y + 0.14, 'wood', { tint: '#6d5f4e' });
      this.box(x, z, x1, z1, y + H - t, y + H, 'corrugated', { tint });
      if (alongX) {
        this.box(x, z, x1, z + t, y, y + H - t, 'corrugated', { tint });
        this.box(x, z1 - t, x1, z1, y, y + H - t, 'corrugated', { tint });
      } else {
        this.box(x, z, x + t, z1, y, y + H - t, 'corrugated', { tint });
        this.box(x1 - t, z, x1, z1, y, y + H - t, 'corrugated', { tint });
      }
    } else {
      this.box(x, z, x1, z1, y, y + H, 'corrugated', { tint });
      // Door bars on one end.
      for (const k of [0.3, 0.45, 0.55, 0.7]) {
        if (alongX) this.box(x1, z + W * k - 0.02, x1 + 0.05, z + W * k + 0.02, y + 0.1, y + H - 0.1, 'metal', { ghost: true, tint: '#9aa0a6' });
        else this.box(x + W * k - 0.02, z1, x + W * k + 0.02, z1 + 0.05, y + 0.1, y + H - 0.1, 'metal', { ghost: true, tint: '#9aa0a6' });
      }
    }
    const e = 0.07;
    for (const [px, pz] of [[x, z], [x1, z], [x, z1], [x1, z1]] as const)
      this.box(px - e, pz - e, px + e, pz + e, y, y + H + 0.02, 'metal', { ghost: true, tint: frame });
    for (const py of [y + 0.03, y + H - 0.03]) {
      this.box(x, z - e / 2, x1, z + e / 2, py - e, py + e, 'metal', { ghost: true, tint: frame });
      this.box(x, z1 - e / 2, x1, z1 + e / 2, py - e, py + e, 'metal', { ghost: true, tint: frame });
      this.box(x - e / 2, z, x + e / 2, z1, py - e, py + e, 'metal', { ghost: true, tint: frame });
      this.box(x1 - e / 2, z, x1 + e / 2, z1, py - e, py + e, 'metal', { ghost: true, tint: frame });
    }
  }

  crate(x: number, z: number, size = 1.1, y = 0, tint = '#8a7355'): void {
    this.box(x - size / 2, z - size / 2, x + size / 2, z + size / 2, y, y + size, 'wood', { uv: 'fit', tint });
  }

  ammoBox(x: number, z: number, alongX = true, y = 0): void {
    const w = alongX ? 0.9 : 0.45, d = alongX ? 0.45 : 0.9;
    this.box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + 0.4, 'metal', { tint: '#4b5540' });
  }

  /** Concrete traffic barrier. */
  barrier(x: number, z: number, alongX: boolean, len = 2.4): void {
    const put = (half: number, y0: number, y1: number): void =>
      alongX
        ? this.box(x - len / 2, z - half, x + len / 2, z + half, y0, y1, 'concrete')
        : this.box(x - half, z - len / 2, x + half, z + len / 2, y0, y1, 'concrete');
    put(0.3, 0, 0.22);
    put(0.2, 0.22, 0.5);
    put(0.12, 0.5, 1.0);
  }

  sandbags(x0: number, z0: number, x1: number, z1: number, h = 1.0): void {
    this.box(x0, z0, x1, z1, 0, h, 'sandbag', { hidden: true });
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const rows = Math.round(h / 0.2);
    for (let r = 0; r < rows; r++) {
      const n = Math.max(1, Math.round(len / 0.55));
      for (let i = 0; i < n; i++) {
        const off = r % 2 ? 0.25 : 0;
        const p = Math.min(len - 0.26, Math.max(0.26, (i + 0.5) * (len / n) + off - 0.12));
        this.decor.push({
          shape: 'box', mat: 'sandbag', w: 0.56, h: 0.21, d: 0.42,
          x: alongX ? x0 + p : (x0 + x1) / 2, z: alongX ? (z0 + z1) / 2 : z0 + p, y: r * 0.2 + 0.1,
          ry: (alongX ? 0 : Math.PI / 2) + this.rnd(-0.09, 0.09), rz: this.rnd(-0.05, 0.05), tint: this.rnd() > 0.5 ? '#8c8062' : '#7c7156',
        });
      }
    }
  }

  drum(x: number, z: number, tint = '#5d4a3a', y = 0): void {
    this.box(x - 0.28, z - 0.28, x + 0.28, z + 0.28, y, y + 0.9, 'rust', { hidden: true });
    this.decor.push({ shape: 'cylinder', mat: 'rust', tint, x, y: y + 0.45, z, w: 0.3, h: 0.9, d: 0.3 });
    for (const r of [0.02, 0.3, 0.6, 0.88]) this.decor.push({ shape: 'cylinder', mat: 'rust', tint, x, y: y + r, z, w: 0.315, h: 0.035, d: 0.315 });
  }

  pallet(x: number, z: number, ry = 0): void {
    for (let i = 0; i < 5; i++) {
      const o = (i - 2) * 0.24;
      this.decor.push({ shape: 'box', mat: 'wood', tint: '#85745c', x: x + o * Math.cos(ry), z: z - o * Math.sin(ry), y: 0.11, w: 0.15, h: 0.025, d: 1.15, ry });
    }
    this.decor.push({ shape: 'box', mat: 'wood', tint: '#6b5c48', x, z, y: 0.05, w: 1.1, h: 0.09, d: 0.1, ry });
  }

  rubble(x: number, z: number, r: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = this.rnd(0, 6.28), d = Math.sqrt(this.rnd()) * r, s = this.rnd(0.06, 0.28);
      this.decor.push({
        shape: 'box', mat: this.rnd() > 0.3 ? 'concrete' : 'rust', x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: s * 0.25,
        w: s, h: s * 0.6, d: s * this.rnd(0.6, 1.3), ry: this.rnd(0, 3), rx: this.rnd(-0.3, 0.3),
      });
    }
  }

  fence(x0: number, z0: number, x1: number, z1: number, h = 2.4, y = 0): void {
    const t = 0.02;
    this.box(x0 - t, z0 - t, x1 + t, z1 + t, y, y + h, 'fence', { porous: true });
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const n = Math.max(1, Math.round(len / 3));
    for (let i = 0; i <= n; i++) {
      const p = (i * len) / n;
      this.decor.push({ shape: 'cylinder', mat: 'metal', tint: '#70777d', x: alongX ? Math.min(x0, x1) + p : x0, z: alongX ? z0 : Math.min(z0, z1) + p, y: y + h / 2, w: 0.035, h, d: 0.035 });
    }
    for (const k of [0.03, h - 0.03]) this.box(x0 - 0.02, z0 - 0.02, x1 + 0.02, z1 + 0.02, y + k - 0.02, y + k + 0.02, 'metal', { ghost: true, tint: '#70777d' });
  }

  /** Ceiling or wall light: an emissive fixture plus a light used by the bake. */
  lamp(x: number, y: number, z: number, power = 1, color = '#ffd9a0', range = 11): void {
    this.lamps.push({ x, y: y - 0.12, z, color, power, range });
    this.box(x - 0.6, z - 0.08, x + 0.6, z + 0.08, y - 0.05, y, 'emissive', { ghost: true, tint: color });
    this.box(x - 0.66, z - 0.13, x + 0.66, z + 0.13, y, y + 0.05, 'metal', { ghost: true, tint: '#555b61' });
  }

  streetLamp(x: number, z: number, dx: number, dz: number, power = 1.7): void {
    this.box(x - 0.1, z - 0.1, x + 0.1, z + 0.1, 0, 5.6, 'metal', { hidden: true });
    this.decor.push({ shape: 'cylinder', mat: 'metal', tint: '#555c62', x, z, y: 2.8, w: 0.07, h: 5.6, d: 0.07 });
    this.decor.push({ shape: 'cylinder', mat: 'concrete', x, z, y: 0.2, w: 0.22, h: 0.4, d: 0.22 });
    this.box(x - 0.04 + Math.min(0, dx), z - 0.04 + Math.min(0, dz), x + 0.04 + Math.max(0, dx), z + 0.04 + Math.max(0, dz), 5.5, 5.58, 'metal', { ghost: true, tint: '#555c62' });
    const lx = x + dx, lz = z + dz;
    this.box(lx - 0.25, lz - 0.16, lx + 0.25, lz + 0.16, 5.44, 5.56, 'metal', { ghost: true, tint: '#40464c' });
    this.box(lx - 0.2, lz - 0.11, lx + 0.2, lz + 0.11, 5.41, 5.44, 'emissive', { ghost: true, tint: '#ffcf8e' });
    this.lamps.push({ x: lx, y: 5.3, z: lz, color: '#ffc27a', power, range: 13 });
  }

  tree(x: number, z: number, h: number, solid = false): void {
    this.trees.push({ x, z, h });
    if (solid) this.box(x - 0.16, z - 0.16, x + 0.16, z + 0.16, 0, 3, 'wood', { hidden: true });
  }

  /** Irregular rows of pines just outside a rectangle. */
  forest(x0: number, z0: number, x1: number, z1: number, rows: number, gap = 5): void {
    for (let r = 0; r < rows; r++) {
      const d = 4 + r * 6;
      for (let x = x0 - d; x <= x1 + d; x += gap) for (const z of [z0 - d, z1 + d]) this.tree(x + this.rnd(-2, 2), z + this.rnd(-2.5, 2.5), this.rnd(9, 17));
      for (let z = z0 - d; z <= z1 + d; z += gap) for (const x of [x0 - d, x1 + d]) this.tree(x + this.rnd(-2.5, 2.5), z + this.rnd(-2, 2), this.rnd(9, 17));
    }
  }

  /** Thin painted or paved area on the ground. */
  slab(x0: number, z0: number, x1: number, z1: number, mat: MaterialId, level = 1, tint?: string): void {
    this.box(x0, z0, x1, z1, -0.05, level * 0.012, mat, { ghost: true, tint });
  }

  stripes(x0: number, z0: number, x1: number, z1: number, n: number, tint = '#b8993e'): void {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 0.5) / n;
      if (alongX) this.slab(x0 + (x1 - x0) * a, z0, x0 + (x1 - x0) * b, z1, 'paint', 4, tint);
      else this.slab(x0, z0 + (z1 - z0) * a, x1, z0 + (z1 - z0) * b, 'paint', 4, tint);
    }
  }
}
