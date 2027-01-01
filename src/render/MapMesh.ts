import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector2, Vector3, type Material,
} from 'three';
import type { StaticGrid } from '@/sim/map/StaticGrid';
import type { Box, Decor, MapDef, MaterialId } from '@/sim/map/types';
import { mulberry } from '@/sim/math';
import { fenceTexture, grassTexture, pineTexture, surfaces, type Surface } from './textures';

/** Shared switch: 1 uses the sun visibility baked per vertex instead of the shadow map. */
export const bakedSun = { value: 0 };
const cache = new Map<string, Surface>();
const surface = (id: string): Surface => {
  let s = cache.get(id);
  if (!s) cache.set(id, (s = surfaces[id]!()));
  return s;
};

const SURFACE: Partial<Record<MaterialId, [string, number, number]>> = {
  concrete: ['concrete', 0.92, 0], concreteDark: ['concrete', 0.85, 0], plaster: ['plaster', 0.95, 0], corrugated: ['corrugated', 0.62, 0.25],
  metal: ['metal', 0.5, 0.45], rust: ['rust', 0.8, 0.2], asphalt: ['asphalt', 0.82, 0], gravel: ['gravel', 1, 0], wood: ['wood', 0.9, 0],
  sandbag: ['sandbag', 1, 0], grating: ['metal', 0.6, 0.5], paint: ['concrete', 0.85, 0],
};
const TINT: Partial<Record<MaterialId, string>> = { concreteDark: '#7c8084', grating: '#6b7278', concrete: '#c9cac6' };

function material(id: MaterialId): Material {
  if (id === 'emissive') return new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  if (id === 'glass') return new MeshStandardMaterial({ color: '#5d6b74', transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.6 });
  if (id === 'fence') return new MeshStandardMaterial({ map: fenceTexture(), alphaTest: 0.35, side: DoubleSide, roughness: 0.6, metalness: 0.4 });
  const [s, roughness, metalness] = SURFACE[id]!;
  const { map, normal } = surface(s);
  const m = new MeshStandardMaterial({ map, normalMap: normal, normalScale: new Vector2(0.9, 0.9), roughness, metalness, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBakedSun = bakedSun;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 bake;\nattribute float sunlit;\nvarying vec4 vBake;\nvarying float vSun;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBake = bake;\nvSun = sunlit;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uBakedSun;\nvarying vec4 vBake;\nvarying float vSun;')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vBake.a;
        reflectedLight.indirectSpecular *= vBake.a;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vBake.rgb;
        reflectedLight.directDiffuse *= mix(1.0, vSun, uBakedSun);
        reflectedLight.directSpecular *= mix(1.0, vSun, uBakedSun);`);
  };
  return m;
}

/** Growing vertex buffers of one material. */
class Batch {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = [];
  get count(): number { return this.pos.length / 3; }

  quad(o: Vector3, a: Vector3, b: Vector3, n: Vector3, tint: Color, uv: (p: Vector3, s: number, t: number) => [number, number], cell: number): void {
    const la = a.length(), lb = b.length(), na = Math.max(1, Math.min(60, Math.round(la / cell))), nb = Math.max(1, Math.min(60, Math.round(lb / cell)));
    const base = this.count, p = new Vector3();
    for (let j = 0; j <= nb; j++)
      for (let i = 0; i <= na; i++) {
        p.copy(o).addScaledVector(a, i / na).addScaledVector(b, j / nb);
        this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(tint.r, tint.g, tint.b);
        this.uv.push(...uv(p, i / na, j / nb));
      }
    for (let j = 0; j < nb; j++)
      for (let i = 0; i < na; i++) { const k = base + j * (na + 1) + i; this.idx.push(k, k + 1, k + na + 1, k + 1, k + na + 2, k + na + 1); }
  }

  box(b: Box, tint: Color, size: number): void {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0, big = Math.max(w, h, d), cell = big > 200 ? 20 : big < 1.6 ? 9 : 1.35;
    const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z), fit = b.uv === 'fit';
    const face = (o: Vector3, a: Vector3, e: Vector3, n: Vector3, f: (p: Vector3) => [number, number]): void =>
      this.quad(o, a, e, n, tint, (p, s, t) => (fit ? [s, t] : f(p)), cell);
    const s = 1 / size;
    face(V(b.x0, b.y0, b.z1), V(w, 0, 0), V(0, h, 0), V(0, 0, 1), (p) => [p.x * s, p.y * s]);
    face(V(b.x1, b.y0, b.z0), V(-w, 0, 0), V(0, h, 0), V(0, 0, -1), (p) => [-p.x * s, p.y * s]);
    face(V(b.x1, b.y0, b.z1), V(0, 0, -d), V(0, h, 0), V(1, 0, 0), (p) => [-p.z * s, p.y * s]);
    face(V(b.x0, b.y0, b.z0), V(0, 0, d), V(0, h, 0), V(-1, 0, 0), (p) => [p.z * s, p.y * s]);
    face(V(b.x0, b.y1, b.z1), V(w, 0, 0), V(0, 0, -d), V(0, 1, 0), (p) => [p.x * s, -p.z * s]);
    if (b.y0 > 0.05) face(V(b.x0, b.y0, b.z0), V(w, 0, 0), V(0, 0, d), V(0, -1, 0), (p) => [p.x * s, p.z * s]);
  }

  shape(g: BufferGeometry, m: Matrix4, tint: Color): void {
    g.applyMatrix4(m);
    const base = this.count, { position, normal, uv } = g.attributes;
    for (let i = 0; i < position!.count; i++) {
      this.pos.push(position!.getX(i), position!.getY(i), position!.getZ(i)); this.nor.push(normal!.getX(i), normal!.getY(i), normal!.getZ(i));
      this.uv.push(uv!.getX(i), uv!.getY(i)); this.col.push(tint.r, tint.g, tint.b);
    }
    for (let i = 0; i < g.index!.count; i++) this.idx.push(base + g.index!.getX(i));
    g.dispose();
  }
}

const HEMI = Array.from({ length: 10 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 10), a = i * 2.39996;
  return new Vector3(r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a));
});

/** Bakes sky occlusion, lamp light and sun visibility with the same rays the simulation uses. */
async function bakeLight(b: Batch, map: MapDef, grid: StaticGrid, tick: () => Promise<void>): Promise<{ bake: Float32Array; sun: Float32Array }> {
  const n = b.count, bake = new Float32Array(n * 4), sun = new Float32Array(n);
  const sd = new Vector3(...map.sky.sunDir).normalize(), up = new Vector3(0, 1, 0), nor = new Vector3(), q = new Quaternion(), d = new Vector3();
  const lamps = map.lamps.map((l) => ({ ...l, c: new Color(l.color) }));
  for (let i = 0; i < n; i++) {
    nor.set(b.nor[i * 3]!, b.nor[i * 3 + 1]!, b.nor[i * 3 + 2]!);
    const x = b.pos[i * 3]! + nor.x * 0.04, y = Math.max(0.03, b.pos[i * 3 + 1]! + nor.y * 0.04), z = b.pos[i * 3 + 2]! + nor.z * 0.04;
    q.setFromUnitVectors(up, nor);
    let open = 0;
    for (const h of HEMI) {
      d.copy(h).applyQuaternion(q);
      const hit = grid.raycast(x, y, z, d.x, d.y, d.z, 12);
      open += hit ? Math.min(0.8, hit.t / 15) : 1;
    }
    bake[i * 4 + 3] = 0.2 + 0.8 * (open / HEMI.length) ** 1.15;
    sun[i] = nor.dot(sd) > 0 && grid.lineOfSight(x, y, z, x + sd.x * 60, y + sd.y * 60, z + sd.z * 60) ? 1 : 0;
    for (const l of lamps) {
      d.set(l.x - x, l.y - y, l.z - z);
      const r = d.length();
      if (r > l.range) continue;
      const cos = nor.dot(d) / r;
      if (cos <= 0 || !grid.lineOfSight(x, y, z, l.x, l.y, l.z)) continue;
      const k = (l.power * cos * (1 - r / l.range) ** 2 * 3.4) / (1 + r * r * 0.16);
      bake[i * 4] += l.c.r * k; bake[i * 4 + 1] += l.c.g * k; bake[i * 4 + 2] += l.c.b * k;
    }
    if (i % 600 === 0) await tick();
  }
  return { bake, sun };
}

const shapeOf = (d: Decor): BufferGeometry =>
  d.shape === 'cylinder' ? new CylinderGeometry(d.w, d.w, d.h, 18) : d.shape === 'cone' ? new ConeGeometry(d.w, d.h, 22) : new BoxGeometry(d.w, d.h, d.d);

function crossed(w: number, h: number): BufferGeometry {
  const b = new Batch(), m = new Matrix4(), c = new Color('#fff');
  for (const a of [0, Math.PI / 2]) b.shape(new PlaneGeometry(w, h).translate(0, h / 2, 0), m.makeRotationY(a), c);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(b.pos), 3));
  // Upward normals light foliage evenly from both sides.
  g.setAttribute('normal', new BufferAttribute(Float32Array.from(b.pos, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new BufferAttribute(Float32Array.from(b.uv), 2));
  g.setIndex(b.idx);
  return g;
}

function vegetation(map: MapDef, grid: StaticGrid, root: Group): void {
  const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0), rnd = mulberry(77);
  for (let v = 0; v < 2; v++) {
    const list = map.trees.filter((_, i) => i % 2 === v);
    if (!list.length) continue;
    const mesh = new InstancedMesh(crossed(0.5, 1), new MeshStandardMaterial({ map: pineTexture(v + 3), alphaTest: 0.4, side: DoubleSide, roughness: 1 }), list.length);
    list.forEach((t, i) => mesh.setMatrixAt(i, m.compose(p.set(t.x, -0.1, t.z), q.setFromAxisAngle(up, rnd() * 3), s.set(t.h * (0.85 + rnd() * 0.3), t.h, t.h))));
    root.add(mesh);
  }
  const spots: Matrix4[] = [], paved = map.boxes.filter((b) => b.y1 < 0.3 && b.mat !== 'gravel');
  for (const g of map.grass) for (let i = 0; i < g.n; i++) {
    const x = g.x0 + rnd() * (g.x1 - g.x0), z = g.z0 + rnd() * (g.z1 - g.z0);
    if (grid.overlaps(x - 0.3, 0, z - 0.3, x + 0.3, 3, z + 0.3) || grid.raycast(x, 0.5, z, 0, 1, 0, 14) || paved.some((b) => x > b.x0 - 0.2 && x < b.x1 + 0.2 && z > b.z0 - 0.2 && z < b.z1 + 0.2)) continue;
    const k = 0.45 + rnd() * 0.7;
    spots.push(new Matrix4().compose(p.set(x, -0.02, z), q.setFromAxisAngle(up, rnd() * 3), s.set(k, k * 0.8, k)));
  }
  if (spots.length) {
    const mesh = new InstancedMesh(crossed(1, 0.5), new MeshStandardMaterial({ map: grassTexture(), alphaTest: 0.3, side: DoubleSide, roughness: 1 }), spots.length);
    spots.forEach((t, i) => mesh.setMatrixAt(i, t));
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}

/** Turns a map definition into a handful of merged, lit meshes. */
export async function buildMapMesh(map: MapDef, grid: StaticGrid, progress: (f: number) => void): Promise<Group> {
  const root = new Group(), batches = new Map<MaterialId, Batch>();
  const batch = (id: MaterialId): Batch => {
    let b = batches.get(id);
    if (!b) batches.set(id, (b = new Batch()));
    return b;
  };
  const tint = (id: MaterialId, t?: string): Color => new Color(t ?? TINT[id] ?? '#ffffff');
  for (const b of map.boxes) if (!b.hidden) batch(b.mat).box(b, tint(b.mat, b.tint), b.mat === 'fence' ? 0.16 : SURFACE[b.mat] ? surface(SURFACE[b.mat]![0]).size : 1);
  const e = new Euler(), q = new Quaternion(), m = new Matrix4(), one = new Vector3(1, 1, 1);
  for (const d of map.decor) batch(d.mat).shape(shapeOf(d), m.compose(new Vector3(d.x, d.y, d.z), q.setFromEuler(e.set(d.rx ?? 0, d.ry ?? 0, d.rz ?? 0)), one), tint(d.mat, d.tint));
  const { x0, z0, x1, z1 } = map.bounds, size = surface('gravel').size;
  const ground = (ax: number, az: number, bx: number, bz: number, cell: number): void =>
    batch(map.ground).quad(new Vector3(ax, 0, bz), new Vector3(bx - ax, 0, 0), new Vector3(0, 0, az - bz), new Vector3(0, 1, 0), tint(map.ground), (p) => [p.x / size, -p.z / size], cell);
  ground(x0, z0, x1, z1, 1.4);
  if (map.trees.length) {
    const F = 90;
    ground(x0 - F, z0 - F, x1 + F, z0, 15); ground(x0 - F, z1, x1 + F, z1 + F, 15); ground(x0 - F, z0, x0, z1, 15); ground(x1, z0, x1 + F, z1, 15);
  }

  const lit = [...batches].filter(([id]) => SURFACE[id]);
  const total = lit.reduce((n, [, b]) => n + b.count, 0);
  let done = 0, last = performance.now();
  const tick = async (): Promise<void> => {
    done += 600;
    if (performance.now() - last < 24) return;
    progress(Math.min(1, done / total));
    await new Promise((r) => setTimeout(r));
    last = performance.now();
  };
  for (const [id, b] of batches) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(Float32Array.from(b.pos), 3));
    g.setAttribute('normal', new BufferAttribute(Float32Array.from(b.nor), 3));
    g.setAttribute('uv', new BufferAttribute(Float32Array.from(b.uv), 2));
    g.setAttribute('color', new BufferAttribute(Float32Array.from(b.col), 3));
    g.setIndex(b.idx);
    if (SURFACE[id]) {
      const l = await bakeLight(b, map, grid, tick);
      g.setAttribute('bake', new BufferAttribute(l.bake, 4));
      g.setAttribute('sunlit', new BufferAttribute(l.sun, 1));
    }
    const mesh = new Mesh(g, material(id));
    mesh.castShadow = id !== 'glass' && id !== 'emissive' && id !== 'paint' && id !== map.ground;
    mesh.receiveShadow = id !== 'emissive';
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
  }
  vegetation(map, grid, root);
  progress(1);
  return root;
}
