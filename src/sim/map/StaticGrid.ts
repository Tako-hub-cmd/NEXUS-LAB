import type { Box } from './types';

export interface RayHit { t: number; nx: number; ny: number; nz: number; box: Box | null }

const CELL = 4;

/**
 * Spatial hash over the static map boxes. All collision, line-of-sight and
 * bullet queries of the application go through this class.
 */
export class StaticGrid {
  readonly boxes: readonly Box[];
  private readonly cells: Int32Array[];
  private readonly x0: number;
  private readonly z0: number;
  private readonly nx: number;
  private readonly nz: number;
  private readonly stamp: Int32Array;
  private tick = 0;

  constructor(boxes: readonly Box[]) {
    this.boxes = boxes.filter((b) => !b.ghost);
    let x0 = 0, z0 = 0, x1 = 1, z1 = 1;
    for (const b of this.boxes) {
      x0 = Math.min(x0, b.x0); z0 = Math.min(z0, b.z0);
      x1 = Math.max(x1, b.x1); z1 = Math.max(z1, b.z1);
    }
    this.x0 = x0 - 1;
    this.z0 = z0 - 1;
    this.nx = Math.ceil((x1 + 1 - this.x0) / CELL);
    this.nz = Math.ceil((z1 + 1 - this.z0) / CELL);
    this.stamp = new Int32Array(this.boxes.length);
    const lists: number[][] = Array.from({ length: this.nx * this.nz }, () => []);
    this.boxes.forEach((b, i) => {
      for (let cz = this.cz(b.z0); cz <= this.cz(b.z1); cz++)
        for (let cx = this.cx(b.x0); cx <= this.cx(b.x1); cx++) lists[cz * this.nx + cx]!.push(i);
    });
    this.cells = lists.map((l) => Int32Array.from(l));
  }

  private cx(x: number): number { return Math.min(this.nx - 1, Math.max(0, Math.floor((x - this.x0) / CELL))); }
  private cz(z: number): number { return Math.min(this.nz - 1, Math.max(0, Math.floor((z - this.z0) / CELL))); }

  /** Calls `fn` for every box overlapping the volume; stops when it returns true. */
  query(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, fn: (b: Box) => boolean | void): void {
    const tick = ++this.tick;
    for (let cz = this.cz(z0), cz1 = this.cz(z1); cz <= cz1; cz++)
      for (let cx = this.cx(x0), cx1 = this.cx(x1); cx <= cx1; cx++)
        for (const i of this.cells[cz * this.nx + cx]!) {
          if (this.stamp[i] === tick) continue;
          this.stamp[i] = tick;
          const b = this.boxes[i]!;
          if (!b.open && b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0 && b.z0 < z1 && b.z1 > z0 && fn(b)) return;
        }
  }

  overlaps(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    let hit = false;
    this.query(x0, y0, z0, x1, y1, z1, () => (hit = true));
    return hit;
  }

  /** Nearest hit along a normalized direction, including the ground plane at y = 0. */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): RayHit | null {
    const hit = this.trace(ox, oy, oz, dx, dy, dz, max, false);
    if (dy < -1e-6 && oy > 0) {
      const t = -oy / dy;
      if (t < (hit?.t ?? max)) return { t, nx: 0, ny: 1, nz: 0, box: null };
    }
    return hit;
  }

  /** True if nothing opaque stands between the two points. */
  lineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    return len < 1e-4 || this.trace(ax, ay, az, dx / len, dy / len, dz / len, len, true) === null;
  }

  private trace(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, any: boolean): RayHit | null {
    const tick = ++this.tick;
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    // 2D DDA over the hash cells.
    let gx = Math.floor((ox - this.x0) / CELL), gz = Math.floor((oz - this.z0) / CELL);
    const sx = dx >= 0 ? 1 : -1, sz = dz >= 0 ? 1 : -1;
    const tdx = Math.abs(CELL * ix), tdz = Math.abs(CELL * iz);
    let tx = (this.x0 + (gx + (sx > 0 ? 1 : 0)) * CELL - ox) * ix;
    let tz = (this.z0 + (gz + (sz > 0 ? 1 : 0)) * CELL - oz) * iz;
    let best = max;
    let out: RayHit | null = null;
    let enter = 0;
    while (enter <= best) {
      if (gx >= 0 && gz >= 0 && gx < this.nx && gz < this.nz) {
        for (const i of this.cells[gz * this.nx + gx]!) {
          if (this.stamp[i] === tick) continue;
          this.stamp[i] = tick;
          const b = this.boxes[i]!;
          if (b.porous || b.open) continue;
          const ax = (b.x0 - ox) * ix, bx = (b.x1 - ox) * ix;
          const ay = (b.y0 - oy) * iy, by = (b.y1 - oy) * iy;
          const az = (b.z0 - oz) * iz, bz = (b.z1 - oz) * iz;
          const nx = Math.min(ax, bx), ny = Math.min(ay, by), nz = Math.min(az, bz);
          const t0 = Math.max(nx, ny, nz);
          const t1 = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz));
          if (t1 < Math.max(t0, 0) || t0 >= best || t0 < 0) continue;
          best = t0;
          out = { t: t0, nx: t0 === nx ? -sx : 0, ny: t0 === ny && t0 !== nx ? -Math.sign(dy) : 0, nz: t0 === nz && t0 !== nx && t0 !== ny ? -sz : 0, box: b };
          if (any) return out;
        }
      } else if ((gx < 0 && sx < 0) || (gz < 0 && sz < 0) || (gx >= this.nx && sx > 0) || (gz >= this.nz && sz > 0)) break;
      if (tx < tz) { enter = tx; tx += tdx; gx += sx; } else { enter = tz; tz += tdz; gz += sz; }
    }
    return out;
  }

  /** Highest walkable surface at or below `y` under a point. */
  floorAt(x: number, z: number, y: number, r = 0.01): number {
    let top = 0;
    this.query(x - r, -1, z - r, x + r, y + 1, z + r, (b) => {
      if (b.y1 <= y && b.y1 > top) top = b.y1;
    });
    return top;
  }
}
