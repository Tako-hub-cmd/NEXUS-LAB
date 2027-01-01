import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { clamp, lerp, mulberry, smooth } from '@/sim/math';

const N = 512;
export interface Surface { map: Texture; normal: Texture; /** World size of one tile in metres. */ size: number }

/** Tileable value noise with `p` cells per tile. */
function noise(seed: number, p: number): (u: number, v: number) => number {
  const r = mulberry(seed), g = Float32Array.from({ length: p * p }, r);
  return (u, v) => {
    const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y), a = smooth(x - i), b = smooth(y - j);
    const at = (m: number, n: number): number => g[(((n % p) + p) % p) * p + (((m % p) + p) % p)]!;
    return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b);
  };
}
const fbm = (seed: number, p: number, oct = 5): ((u: number, v: number) => number) => {
  const l = Array.from({ length: oct }, (_, i) => noise(seed + i * 17, p * 2 ** i));
  return (u, v) => l.reduce((s, f, i) => s + (f(u, v) - 0.5) / 2 ** i, 0) * 0.5 + 0.5;
};

/** `fn` returns brightness, warmth shift and height for every texel; the normal map follows from the height. */
function bake(size: number, strength: number, fn: (u: number, v: number) => [number, number, number]): Surface {
  const color = new ImageData(N, N), normal = new ImageData(N, N), h = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x, [l, w, ht] = fn(x / N, y / N), c = clamp(l, 0, 1) * 255;
      h[i] = ht;
      color.data.set([c * (1 + w), c * (1 + w * 0.15), c * (1 - w), 255], i * 4);
    }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x, at = (a: number, b: number): number => h[((b + N) % N) * N + ((a + N) % N)]!;
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, k = 127.5 / Math.hypot(dx, dy, 1);
      normal.data.set([127.5 + dx * k, 127.5 + dy * k, 127.5 + k, 255], i * 4);
    }
  const make = (d: ImageData, srgb: boolean): Texture => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    c.getContext('2d')!.putImageData(d, 0, 0);
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { map: make(color, true), normal: make(normal, false), size };
}

const line = (v: number, n: number, w: number): number => {
  const f = Math.abs(((v * n + 0.5) % 1) - 0.5) / n;
  return 1 - smooth(f / w);
};

export const surfaces: Record<string, () => Surface> = {
  concrete: () => {
    const a = fbm(1, 4), b = fbm(9, 32, 3), s = fbm(5, 3);
    return bake(3, 5, (u, v) => {
      const seam = Math.max(line(u, 1, 0.006), line(v, 2, 0.006));
      const hole = Math.hypot(((u * 2 + 0.5) % 1) - 0.5, ((v * 2 + 0.25) % 1) - 0.5) < 0.016 ? 1 : 0;
      const stain = smooth((s(u, v * 0.3) - 0.5) * 4);
      const l = 0.62 + (a(u, v) - 0.5) * 0.3 + (b(u, v) - 0.5) * 0.16 - stain * 0.09 - seam * 0.24 - hole * 0.3;
      return [l, 0.02 + stain * 0.03, a(u, v) * 0.5 + b(u, v) * 0.4 - seam * 0.7 - hole];
    });
  },
  plaster: () => {
    const a = fbm(21, 3), b = fbm(29, 48, 2), c = fbm(33, 5, 4);
    return bake(4, 4, (u, v) => {
      const peel = smooth((c(u, v) - 0.6) * 12);
      return [0.68 + (a(u, v) - 0.5) * 0.3 + (b(u, v) - 0.5) * 0.08 - peel * 0.26, 0.03, b(u, v) * 0.25 - peel * 0.8];
    });
  },
  corrugated: () => {
    const a = fbm(41, 4), r = fbm(47, 6), s = fbm(49, 24, 2);
    return bake(2, 9, (u, v) => {
      const w = Math.sin(u * Math.PI * 2 * 8), rust = smooth((r(u, v * 0.6) - 0.6) * 9);
      return [0.66 + w * 0.05 + (a(u, v) - 0.5) * 0.3 - rust * 0.3 + (s(u, v) - 0.5) * 0.08, rust * 0.28, smooth(w * 1.4 + 0.5) * 2.4 - rust * 0.2];
    });
  },
  metal: () => {
    const a = fbm(61, 5), s = fbm(63, 40, 2);
    return bake(1.5, 2, (u, v) => [0.68 + (a(u, v) - 0.5) * 0.3 + (s(u, v) - 0.5) * 0.12, 0, s(u, v) * 0.3]);
  },
  rust: () => {
    const a = fbm(71, 5), b = fbm(73, 20, 3);
    return bake(1.5, 4, (u, v) => { const k = smooth((a(u, v) - 0.5) * 5); return [0.72 - k * 0.3 + (b(u, v) - 0.5) * 0.3, k * 0.22, b(u, v) * 0.7]; });
  },
  asphalt: () => {
    const a = fbm(81, 3), g = noise(83, 220), c = fbm(87, 5, 5);
    return bake(4, 4, (u, v) => {
      const crack = 1 - smooth(Math.abs(c(u, v) - 0.5) * 55), wet = smooth((a(u, v) - 0.52) * 5);
      return [0.27 + (a(u, v) - 0.5) * 0.14 + (g(u, v) - 0.5) * 0.14 - crack * 0.13 - wet * 0.05, 0.01, g(u, v) * 0.5 - crack];
    });
  },
  gravel: () => {
    const a = fbm(91, 4), g = noise(93, 150), m = fbm(97, 3, 4), f = noise(99, 60);
    return bake(4, 6, (u, v) => {
      const moss = smooth((m(u, v) - 0.45) * 5);
      return [0.36 + (a(u, v) - 0.5) * 0.28 + (g(u, v) - 0.5) * 0.2 - moss * 0.07, 0.13 - moss * 0.05, g(u, v) * 0.6 + f(u, v) * 0.6 + a(u, v)];
    });
  },
  wood: () => {
    const a = fbm(101, 3), g = noise(103, 90);
    return bake(1.1, 5, (u, v) => {
      const gap = line(v, 6, 0.008), edge = Math.max(line(u, 1, 0.07), line(v, 1, 0.07)) > 0.4 ? 0.12 : 0, grain = g(u * 0.08, v) - 0.5;
      return [0.66 + (a(u, v) - 0.5) * 0.22 + grain * 0.24 - gap * 0.34 + edge, 0.06, edge * 5 - gap * 1.6 + grain * 0.4];
    });
  },
  sandbag: () => {
    const a = fbm(111, 4);
    return bake(0.6, 4, (u, v) => { const w = Math.sin(u * 300) * Math.sin(v * 300); return [0.64 + (a(u, v) - 0.5) * 0.3 + w * 0.05, 0.05, w * 0.3 + a(u, v) * 1.5]; });
  },
};

function paint(w: number, h: number, fn: (c: CanvasRenderingContext2D) => void): Texture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  fn(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export const fenceTexture = (): Texture => {
  const t = paint(64, 64, (c) => {
    c.strokeStyle = '#a4abb0'; c.lineWidth = 3.4;
    for (const o of [-64, 0, 64]) { c.beginPath(); c.moveTo(o, 0); c.lineTo(o + 64, 64); c.moveTo(o + 64, 0); c.lineTo(o, 64); c.stroke(); }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
};

export const pineTexture = (seed: number): Texture => paint(256, 512, (c) => {
  const r = mulberry(seed);
  c.fillStyle = '#2b2620'; c.fillRect(124, 60, 8, 452);
  for (let y = 490; y > 14; y -= 5) {
    const k = (y - 8) / 490, w = 8 + k ** 0.8 * 108 * (0.75 + r() * 0.35);
    if (y > 440 && r() > 0.35) continue;
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const len = w * (0.55 + r() * 0.5), l = 22 + r() * 24;
      c.strokeStyle = `rgb(${l * 0.72},${l},${l * 0.78})`; c.lineWidth = 1 + r() * 2.4;
      c.beginPath(); c.moveTo(128, y - 8); c.quadraticCurveTo(128 + s * len * 0.6, y - 4, 128 + s * len, y + 8 + r() * 12); c.stroke();
    }
  }
});

export const grassTexture = (): Texture => paint(128, 64, (c) => {
  const r = mulberry(4);
  for (let i = 0; i < 70; i++) {
    const x = 8 + r() * 112, h = 20 + r() * 42, l = 55 + r() * 45;
    c.strokeStyle = `rgb(${l * 0.98},${l * 0.94},${l * 0.6})`; c.lineWidth = 1 + r() * 1.3;
    c.beginPath(); c.moveTo(x, 64); c.quadraticCurveTo(x + (r() - 0.5) * 10, 64 - h * 0.6, x + (r() - 0.5) * 30, 64 - h); c.stroke();
  }
});

export const radialTexture = (inner: string, outer: string): Texture => paint(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});
