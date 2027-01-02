import { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Euler, Group, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, RingGeometry, Vector3, type Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { damp } from '@/sim/math';
import type { Entity, ItemCategory } from '@/sim/world/entities';
import type { World } from '@/sim/world/World';
import { CharacterMesh } from './characters';

type P = { g: BufferGeometry; c: string; at?: [number, number, number]; rot?: [number, number, number] };
const rb = (w: number, h: number, d: number, r = 0.25): BufferGeometry => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r);
const wheel = (): BufferGeometry => new CylinderGeometry(0.36, 0.36, 0.24, 18);

/** One geometry with vertex colours, so every prop is a single draw call. */
function merge(parts: P[]): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], m = new Matrix4(), q = new Quaternion(), one = new Vector3(1, 1, 1);
  for (const p of parts) {
    const g = p.g.applyMatrix4(m.compose(new Vector3(...(p.at ?? [0, 0, 0])), q.setFromEuler(new Euler(...(p.rot ?? [0, 0, 0]))), one)), base = pos.length / 3, c = new Color(p.c), a = g.attributes.position!, n = g.attributes.normal!;
    for (let i = 0; i < a.count; i++) { pos.push(a.getX(i), a.getY(i), a.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
    for (let i = 0; i < (g.index?.count ?? a.count); i++) idx.push(base + (g.index?.getX(i) ?? i));
    g.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setAttribute('normal', new BufferAttribute(Float32Array.from(nor), 3)); g.setAttribute('color', new BufferAttribute(Float32Array.from(col), 3)); g.setIndex(idx);
  return g;
}

const R = Math.PI / 2;
const ITEM: Record<ItemCategory, () => P[]> = {
  weapons: () => [{ g: rb(0.7, 0.07, 0.05), c: '#1c1f22', at: [0, 0.06, 0] }, { g: rb(0.2, 0.1, 0.045), c: '#5b4630', at: [-0.3, 0.05, 0] }, { g: rb(0.05, 0.05, 0.16), c: '#1c1f22', at: [0.02, 0.05, 0.08] }],
  ammo: () => [{ g: rb(0.24, 0.14, 0.16), c: '#5a6138', at: [0, 0.07, 0] }, { g: rb(0.25, 0.03, 0.17), c: '#c9a23a', at: [0, 0.1, 0] }],
  medical: () => [{ g: rb(0.26, 0.15, 0.18), c: '#d9dcd8', at: [0, 0.075, 0] }, { g: rb(0.13, 0.01, 0.04), c: '#c0353a', at: [0, 0.152, 0] }, { g: rb(0.04, 0.01, 0.13), c: '#c0353a', at: [0, 0.152, 0] }],
  food: () => [{ g: new CylinderGeometry(0.06, 0.06, 0.15, 14), c: '#9c5a2e', at: [0, 0.075, 0] }, { g: new CylinderGeometry(0.05, 0.05, 0.2, 12), c: '#4f86a8', at: [0.13, 0.1, 0.03] }],
  tools: () => [{ g: rb(0.5, 0.035, 0.035), c: '#7a5a38', at: [0, 0.03, 0] }, { g: rb(0.07, 0.03, 0.17), c: '#8b939a', at: [0.22, 0.035, 0.04] }],
  valuables: () => [{ g: rb(0.22, 0.1, 0.15), c: '#23282e', at: [0, 0.05, 0] }, { g: new CylinderGeometry(0.035, 0.035, 0.1, 12), c: '#3fa27c', at: [0.06, 0.06, 0.08], rot: [R, 0, 0] }, { g: new CylinderGeometry(0.035, 0.035, 0.1, 12), c: '#3fa27c', at: [-0.06, 0.06, 0.08], rot: [R, 0, 0] }],
};

function vehicle(tint: string, name: string): P[] {
  const van = name.includes('Van'), dark = '#171b1f', out: P[] = [
    { g: rb(1.72, 0.62, 4.15, 0.22), c: tint, at: [0, 0.72, 0] }, { g: rb(1.5, van ? 0.95 : 0.62, van ? 2.9 : 2.15, 0.2), c: tint, at: [0, van ? 1.35 : 1.25, van ? 0.45 : 0.25] },
    { g: rb(1.53, van ? 0.42 : 0.4, van ? 2.5 : 1.8, 0.1), c: dark, at: [0, van ? 1.5 : 1.28, van ? 0.3 : 0.25] }, { g: rb(1.3, 0.4, van ? 2.94 : 2.19, 0.1), c: dark, at: [0, van ? 1.5 : 1.28, van ? 0.45 : 0.25] },
    { g: rb(1.76, 0.16, 0.2), c: dark, at: [0, 0.5, -2.05] }, { g: rb(1.76, 0.16, 0.2), c: dark, at: [0, 0.5, 2.05] },
  ];
  for (const x of [-0.62, 0.62]) out.push({ g: rb(0.3, 0.14, 0.05), c: '#e8e4cf', at: [x, 0.8, -2.07] }, { g: rb(0.26, 0.12, 0.05), c: '#a3282c', at: [x, 0.8, 2.07] });
  for (const x of [-0.8, 0.8]) for (const z of [-1.3, 1.3]) out.push({ g: wheel(), c: '#121416', at: [x, 0.36, z], rot: [0, 0, R] }, { g: new CylinderGeometry(0.17, 0.17, 0.26, 12), c: '#8a9096', at: [x, 0.36, z], rot: [0, 0, R] });
  return out;
}

function animalParts(deer: boolean): { body: P[]; leg: P[] } {
  const c = deer ? '#7d5f42' : '#4b3d33', d = deer ? '#5d4630' : '#33291f', y = deer ? 0.78 : 0.5, l = deer ? 1.05 : 0.95;
  const body: P[] = [{ g: rb(deer ? 0.32 : 0.4, deer ? 0.4 : 0.44, l, 0.45), c, at: [0, y, 0] }, { g: rb(0.05, 0.14, 0.05), c: '#d8cdbb', at: [0, y + 0.08, l / 2 + 0.02] }];
  if (deer) { body.push({ g: rb(0.15, 0.5, 0.18, 0.4), c, at: [0, 1.06, -0.52], rot: [0.5, 0, 0] }, { g: rb(0.15, 0.16, 0.32, 0.4), c, at: [0, 1.28, -0.72] }); for (const s of [-1, 1]) body.push({ g: rb(0.025, 0.34, 0.025), c: '#b9a686', at: [s * 0.09, 1.48, -0.6], rot: [0, 0, -s * 0.35] }, { g: rb(0.025, 0.16, 0.025), c: '#b9a686', at: [s * 0.13, 1.52, -0.67], rot: [-0.7, 0, 0] }, { g: rb(0.11, 0.05, 0.03), c: d, at: [s * 0.12, 1.34, -0.58] }); }
  else { body.push({ g: rb(0.28, 0.32, 0.42, 0.45), c, at: [0, 0.5, -0.58] }, { g: rb(0.13, 0.13, 0.22, 0.4), c: d, at: [0, 0.43, -0.82] }); for (const s of [-1, 1]) body.push({ g: rb(0.03, 0.09, 0.03), c: '#ded6c4', at: [s * 0.08, 0.45, -0.88] }); }
  return { body, leg: [{ g: rb(0.075, y - 0.1, 0.085, 0.4), c: d, at: [0, -(y - 0.1) / 2, 0] }] };
}

const shared = new Map<string, BufferGeometry>();
const geo = (key: string, make: () => P[]): BufferGeometry => { let g = shared.get(key); if (!g) shared.set(key, (g = merge(make()))); return g; };
const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.12 });

interface Node { root: Object3D; character?: CharacterMesh; legs?: Mesh[]; lid?: Object3D; door?: Object3D; turn?: number }

/** Drawn counterpart of the interactive entities. */
export class EntityView {
  readonly root = new Group();
  private readonly nodes = new Map<Entity, Node>();

  constructor(private readonly w: World) {}

  private make(e: Entity): Node {
    const root = new Group(), put = (g: BufferGeometry, parent: Object3D = root): Mesh => { const m = new Mesh(g, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const n: Node = { root };
    if (e.life?.rig) { n.character = new CharacterMesh(e.life.rig, 'INFECTED').addTo(this.root); return n; }
    if (e.life) {
      const deer = e.name === 'Deer', a = animalParts(deer), y = deer ? 0.7 : 0.42;
      put(geo(`${e.name}-body`, () => a.body));
      n.legs = [[-0.11, -0.36], [0.11, -0.36], [-0.11, 0.38], [0.11, 0.38]].map(([x, z]) => { const m = put(geo(`${e.name}-leg`, () => a.leg)); m.position.set(x!, y, z!); return m; });
    } else if (e.kind === 'item') put(geo(e.item!.def.cat, ITEM[e.item!.def.cat]));
    else if (e.kind === 'vehicle') put(geo(e.name, () => vehicle(e.tint!, e.name)));
    else if (e.kind === 'container') {
      const med = e.name.startsWith('Medical'), c = med ? '#b9beb9' : '#4d5a3e';
      put(geo(`crate-${med}`, () => [{ g: rb(0.8, 0.36, 0.5, 0.12), c, at: [0, 0.18, 0] }, ...[-0.28, 0.28].map((x): P => ({ g: rb(0.06, 0.37, 0.52, 0.1), c: '#2b3029', at: [x, 0.18, 0] }))]));
      const lid = new Group(); lid.position.set(0, 0.36, 0.24);
      put(geo(`lid-${med}`, () => [{ g: rb(0.82, 0.1, 0.52, 0.2), c, at: [0, 0.05, -0.24] }, { g: rb(0.2, 0.015, 0.06), c: med ? '#c0353a' : '#c4a24a', at: [0, 0.103, -0.24] }, { g: rb(0.06, 0.015, 0.2), c: med ? '#c0353a' : '#c4a24a', at: [0, 0.103, -0.24] }]), lid);
      root.add(lid); n.lid = lid;
    } else if (e.kind === 'stash') put(geo('stash', () => [{ g: new CylinderGeometry(0.42, 0.55, 0.1, 14), c: '#4a3d2d', at: [0, 0.04, 0] }, { g: rb(0.5, 0.05, 0.05), c: '#6a5234', at: [0, 0.11, 0], rot: [0, 0.6, 0] }, { g: rb(0.5, 0.05, 0.05), c: '#6a5234', at: [0, 0.12, 0], rot: [0, -0.7, 0] }]));
    else if (e.kind === 'door') {
      const d = e.door!, leaf = new Group(), w = d.w, h = d.h;
      leaf.position.x = -w / 2;
      const g = merge([{ g: new BoxGeometry(w, h - 0.02, 0.06), c: '#4f5b62', at: [w / 2, h / 2, 0] }, { g: new BoxGeometry(w * 0.76, h * 0.34, 0.075), c: '#46525a', at: [w / 2, h * 0.28, 0] }, { g: new BoxGeometry(w * 0.76, h * 0.3, 0.075), c: '#46525a', at: [w / 2, h * 0.72, 0] }, { g: rb(0.12, 0.03, 0.14), c: '#b9bec2', at: [w - 0.12, 1.02, 0] }]);
      put(g, leaf).userData.own = true; root.add(leaf); n.door = leaf; n.turn = 0;
    } else if (e.kind === 'base') {
      const m = new Mesh(new RingGeometry(0.62, 0.7, 40), new MeshBasicMaterial({ color: e.owner === 'ALPHA' ? '#5299D8' : '#E5484D', transparent: true, opacity: 0.4, side: DoubleSide, depthWrite: false })), pole = put(geo('pole', () => [{ g: new CylinderGeometry(0.04, 0.05, 3.4, 10), c: '#7d848a', at: [0, 1.7, 0] }])), flag = new Mesh(new BoxGeometry(0.9, 0.55, 0.02), new MeshStandardMaterial({ color: e.owner === 'ALPHA' ? '#3b76a8' : '#9c3438', roughness: 0.9 }));
      m.rotation.x = -R; m.position.y = 0.02; flag.position.set(0.47, 3.05, 0); flag.castShadow = true; m.userData.own = flag.userData.own = true; root.add(m, flag); void pole;
      const disc = new Mesh(new CircleGeometry(0.62, 32), new MeshBasicMaterial({ color: '#0c0f12', transparent: true, opacity: 0.35, depthWrite: false })); disc.rotation.x = -R; disc.position.y = 0.015; disc.userData.own = true; root.add(disc);
    }
    this.root.add(root);
    return n;
  }

  sync(dt: number): void {
    const live = new Set(this.w.entities.list);
    for (const [e, n] of this.nodes) if (!live.has(e)) { this.drop(n); this.nodes.delete(e); }
    for (const e of live) {
      let n = this.nodes.get(e);
      if (!n) this.nodes.set(e, (n = this.make(e)));
      const c = e.life;
      if (n.character) { n.character.update(0.85, e.replicated); continue; }
      n.root.visible = e.replicated;
      n.root.position.set(e.pos.x, e.pos.y, e.pos.z); n.root.rotation.y = e.yaw;
      if (n.legs && c) {
        n.legs.forEach((l, i) => { l.rotation.x = c.alive ? Math.sin(c.stride * 5 + (i % 3 ? Math.PI : 0)) * (c.path.length ? 0.45 : 0) : 0; });
        n.root.rotation.z = c.alive ? 0 : Math.min(1, c.deadFor * 2.5) * 1.5;
        if (!c.alive) n.root.position.y += Math.min(1, c.deadFor * 2.5) * 0.16;
      }
      if (n.lid) n.lid.rotation.x += ((e.open ? 1.75 : 0) - n.lid.rotation.x) * damp(8, dt);
      if (n.door) { n.turn! += ((e.door!.box.open ? 1.5 : 0) - n.turn!) * damp(9, dt); n.door.rotation.y = n.turn!; }
    }
  }

  private drop(n: Node): void {
    n.character?.dispose();
    n.root.traverse((o) => { if (o.userData.own) { (o as Mesh).geometry.dispose(); const m = (o as Mesh).material as MeshStandardMaterial; if (m !== mat) m.dispose(); } });
    n.root.removeFromParent();
  }
}

/** Rain as falling line segments in a box that follows the camera. */
export class Rain {
  readonly mesh: LineSegments;
  private readonly p = new Float32Array(700 * 6);
  constructor() {
    for (let i = 0; i < 700; i++) this.place(i, (Math.random() - 0.5) * 30, Math.random() * 16 - 5, (Math.random() - 0.5) * 30);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(this.p, 3));
    this.mesh = new LineSegments(g, new LineBasicMaterial({ color: '#b9c9d8', transparent: true, opacity: 0.32, depthWrite: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  private place(i: number, x: number, y: number, z: number): void { const p = this.p, o = i * 6; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = x + 0.03; p[o + 4] = y + 0.42; p[o + 5] = z; }
  /** `roof` is the height of the cover above the viewer; rain stops there. */
  update(dt: number, at: Vector3, covered: boolean): void {
    this.mesh.position.copy(at);
    (this.mesh.material as LineBasicMaterial).opacity = covered ? 0 : 0.32;
    for (let i = 0; i < 700; i++) { const o = i * 6, y = this.p[o + 1]! - dt * 17; this.place(i, this.p[o]!, y < -5 ? y + 16 : y, this.p[o + 2]!); }
    this.mesh.geometry.attributes.position!.needsUpdate = true;
  }
}
