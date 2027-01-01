import type { StaticGrid } from '../map/StaticGrid';
import type { MapDef, Point } from '../map/types';
import type { Rng } from '../math';

const CELL = 0.5;
const CLEAR = 1.78;
const STEP = 0.46;
const RADIUS = 0.31;
const DIRS: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];

export interface NavPoint { x: number; y: number; z: number }

/**
 * Layered walk grid generated from the map boxes, so stairs, upper floors and
 * platforms need no hand-placed navigation data.
 */
export class NavGrid {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  /** Nodes reachable from the spawn area. */
  readonly reachable: Int32Array;
  private readonly links: Int32Array;
  private readonly cellStart: Int32Array;
  private readonly w: number;
  private readonly h: number;
  private readonly ox: number;
  private readonly oz: number;
  private readonly g: Float32Array;
  private readonly from: Int32Array;
  private readonly seen: Int32Array;
  private readonly done: Int32Array;
  private run = 0;

  constructor(map: MapDef, grid: StaticGrid) {
    const { bounds } = map;
    this.ox = bounds.x0;
    this.oz = bounds.z0;
    this.w = Math.ceil((bounds.x1 - bounds.x0) / CELL);
    this.h = Math.ceil((bounds.z1 - bounds.z0) / CELL);
    const xs: number[] = [], ys: number[] = [], zs: number[] = [];
    this.cellStart = new Int32Array(this.w * this.h + 1);
    for (let j = 0; j < this.h; j++)
      for (let i = 0; i < this.w; i++) {
        this.cellStart[j * this.w + i] = xs.length;
        const x = this.ox + (i + 0.5) * CELL, z = this.oz + (j + 0.5) * CELL;
        const tops = new Set<number>([0]);
        grid.query(x - 0.01, -1, z - 0.01, x + 0.01, 8, z + 0.01, (b) => { tops.add(b.y1); });
        for (const top of [...tops].sort((a, b) => a - b)) {
          if (grid.overlaps(x - 0.01, top + 0.03, z - 0.01, x + 0.01, top + CLEAR, z + 0.01)) continue;
          if (grid.overlaps(x - RADIUS, top + STEP, z - RADIUS, x + RADIUS, top + CLEAR, z + RADIUS)) continue;
          xs.push(x); ys.push(top); zs.push(z);
        }
      }
    const n = xs.length;
    this.cellStart[this.w * this.h] = n;
    this.x = Float32Array.from(xs);
    this.y = Float32Array.from(ys);
    this.z = Float32Array.from(zs);
    this.links = new Int32Array(n * 8).fill(-1);
    for (let d = 0; d < 8; d++)
      for (let a = 0; a < n; a++) {
        const [dx, dz] = DIRS[d]!;
        const t = this.step(a, dx, dz);
        // Diagonals only where both straight neighbours are walkable, so no corner cutting.
        if (t >= 0 && (d < 4 || (this.step(a, dx, 0) >= 0 && this.step(a, 0, dz) >= 0))) this.links[a * 8 + d] = t;
      }
    this.g = new Float32Array(n);
    this.from = new Int32Array(n);
    this.seen = new Int32Array(n);
    this.done = new Int32Array(n);
    this.reachable = this.flood(this.nearestRaw(map.spawns.player.x, 0, map.spawns.player.z));
  }

  private step(a: number, dx: number, dz: number): number {
    const i = Math.floor((this.x[a]! - this.ox) / CELL) + dx, j = Math.floor((this.z[a]! - this.oz) / CELL) + dz;
    return this.nodeIn(i, j, this.y[a]!, STEP);
  }

  private nodeIn(i: number, j: number, y: number, tol: number): number {
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return -1;
    const c = j * this.w + i;
    let best = -1, bd = tol;
    for (let k = this.cellStart[c]!; k < this.cellStart[c + 1]!; k++) {
      const d = Math.abs(this.y[k]! - y);
      if (d <= bd) { bd = d; best = k; }
    }
    return best;
  }

  private flood(start: number): Int32Array {
    if (start < 0) return new Int32Array();
    const mark = new Uint8Array(this.x.length);
    const q = [start];
    mark[start] = 1;
    for (let h = 0; h < q.length; h++)
      for (let d = 0; d < 8; d++) {
        const t = this.links[q[h]! * 8 + d]!;
        if (t >= 0 && !mark[t]) { mark[t] = 1; q.push(t); }
      }
    this.isReachable = mark;
    return Int32Array.from(q);
  }
  private isReachable = new Uint8Array();

  private nearestRaw(x: number, y: number, z: number, filter = false): number {
    const i = Math.floor((x - this.ox) / CELL), j = Math.floor((z - this.oz) / CELL);
    let best = -1, bd = Infinity;
    for (let r = 0; r <= 6 && best < 0; r++)
      for (let dj = -r; dj <= r; dj++)
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const ci = i + di, cj = j + dj;
          if (ci < 0 || cj < 0 || ci >= this.w || cj >= this.h) continue;
          const c = cj * this.w + ci;
          for (let k = this.cellStart[c]!; k < this.cellStart[c + 1]!; k++) {
            if (filter && !this.isReachable[k]) continue;
            const d = Math.hypot(this.x[k]! - x, this.z[k]! - z) + Math.abs(this.y[k]! - y) * 2;
            if (d < bd) { bd = d; best = k; }
          }
        }
    return best;
  }

  /** Nearest reachable node, or -1. */
  nearest(x: number, y: number, z: number): number { return this.nearestRaw(x, y, z, true); }

  point(n: number): NavPoint { return { x: this.x[n]!, y: this.y[n]!, z: this.z[n]! }; }

  snap(p: Point): NavPoint {
    const n = this.nearest(p.x, p.y ?? 0, p.z);
    return n >= 0 ? this.point(n) : { x: p.x, y: p.y ?? 0, z: p.z };
  }

  randomNear(x: number, z: number, r: number, rng: Rng): number {
    for (let i = 0; i < 12; i++) {
      const a = rng() * 6.283, d = Math.sqrt(rng()) * r;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      const n = this.nodeIn(Math.floor((px - this.ox) / CELL), Math.floor((pz - this.oz) / CELL), 0, 4);
      if (n >= 0 && this.isReachable[n]) return n;
    }
    return -1;
  }

  /** A* with octile heuristic. Returns smoothed world points, or null when no route exists. */
  findPath(a: NavPoint, b: NavPoint): NavPoint[] | null {
    const s = this.nearest(a.x, a.y, a.z), t = this.nearest(b.x, b.y, b.z);
    if (s < 0 || t < 0) return null;
    const run = ++this.run;
    const { x, y, z, g, from, seen, done, links } = this;
    const hx = x[t]!, hy = y[t]!, hz = z[t]!;
    const est = (n: number): number => {
      const dx = Math.abs(x[n]! - hx), dz = Math.abs(z[n]! - hz);
      return Math.max(dx, dz) + 0.414 * Math.min(dx, dz) + Math.abs(y[n]! - hy);
    };
    const heap: number[] = [], key: number[] = [];
    const push = (n: number, k: number): void => {
      let i = heap.length;
      heap.push(n); key.push(k);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (key[p]! <= k) break;
        heap[i] = heap[p]!; key[i] = key[p]!; i = p;
      }
      heap[i] = n; key[i] = k;
    };
    const pop = (): number => {
      const top = heap[0]!, n = heap.pop()!, k = key.pop()!;
      const len = heap.length;
      if (len) {
        let i = 0;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= len) break;
          if (c + 1 < len && key[c + 1]! < key[c]!) c++;
          if (key[c]! >= k) break;
          heap[i] = heap[c]!; key[i] = key[c]!; i = c;
        }
        heap[i] = n; key[i] = k;
      }
      return top;
    };
    seen[s] = run; g[s] = 0; from[s] = -1;
    push(s, est(s));
    while (heap.length) {
      const n = pop();
      if (n === t) break;
      if (done[n] === run) continue;
      done[n] = run;
      for (let d = 0; d < 8; d++) {
        const m = links[n * 8 + d]!;
        if (m < 0 || done[m] === run) continue;
        let free = 0;
        for (let e = 0; e < 4; e++) if (links[m * 8 + e]! >= 0) free++;
        const cost = g[n]! + (d < 4 ? CELL : CELL * 1.414) + Math.abs(y[m]! - y[n]!) * 0.5 + (4 - free) * 0.12;
        if (seen[m] !== run || cost < g[m]!) {
          seen[m] = run; g[m] = cost; from[m] = n;
          push(m, cost + est(m));
        }
      }
    }
    if (seen[t] !== run) return null;
    const nodes: number[] = [];
    for (let n = t; n >= 0; n = from[n]!) nodes.push(n);
    nodes.reverse();
    const out: NavPoint[] = [];
    let i = 0;
    while (i < nodes.length - 1) {
      let j = Math.min(nodes.length - 1, i + 24);
      while (j > i + 1 && !this.walkable(nodes[i]!, nodes[j]!)) j--;
      out.push(this.point(nodes[j]!));
      i = j;
    }
    return out.length ? out : [this.point(t)];
  }

  /** True when the straight line between two nodes stays on connected floor with side clearance. */
  private walkable(a: number, b: number): boolean {
    const ax = this.x[a]!, az = this.z[a]!, dx = this.x[b]! - ax, dz = this.z[b]! - az;
    const len = Math.hypot(dx, dz);
    const n = Math.ceil(len / 0.2);
    let y = this.y[a]!;
    const px = (-dz / (len || 1)) * 0.2, pz = (dx / (len || 1)) * 0.2;
    for (let i = 1; i <= n; i++) {
      const x = ax + (dx * i) / n, z = az + (dz * i) / n;
      let next = -1;
      for (const s of [-1, 1, 0]) {
        next = this.nodeIn(Math.floor((x + px * s - this.ox) / CELL), Math.floor((z + pz * s - this.oz) / CELL), y, STEP);
        if (next < 0) return false;
      }
      y = this.y[next]!;
    }
    return Math.abs(y - this.y[b]!) < 0.05;
  }
}
