import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, GreaterDepth, Matrix4, MeshBasicMaterial, MeshStandardMaterial,
  Quaternion, Euler, Skeleton, SkinnedMesh, Sphere, SphereGeometry, Vector3, type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BONE_NAMES, Rig, type BoneName } from '@/sim/Rig';
import type { Team } from '@/sim/world/types';

export type Look = Team | 'INFECTED';

interface Part { bone: BoneName; g: BufferGeometry; at?: [number, number, number]; rot?: [number, number, number]; scale?: [number, number, number]; c: string }

const PALETTE: Record<Look, { cloth: string; vest: string; gear: string; band: string }> = {
  ALPHA: { cloth: '#3b4754', vest: '#222b35', gear: '#171d23', band: '#3f7fb5' },
  BRAVO: { cloth: '#514c3c', vest: '#2f2d23', gear: '#1d1b16', band: '#a33a3a' },
  INFECTED: { cloth: '#5a5550', vest: '#4a3f3a', gear: '#3a332e', band: '#5a5550' },
};
const cap = (r: number, l: number): BufferGeometry => new CapsuleGeometry(r, l, 4, 10);
const box = (w: number, h: number, d: number): BufferGeometry => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.3);
const GUN = '#16181a';

function parts(team: Look): Part[] {
  const { cloth, vest, gear, band } = PALETTE[team], skin = team === 'INFECTED' ? '#8d9a80' : '#a98467';
  const out: Part[] = [
    { bone: 'hips', g: cap(0.125, 0.1), at: [0, 0.0, 0], rot: [0, 0, Math.PI / 2], c: cloth }, { bone: 'hips', g: box(0.31, 0.2, 0.22), at: [0, 0.04, 0], c: cloth },
    { bone: 'hips', g: box(0.335, 0.06, 0.245), at: [0, 0.1, 0], c: gear },
    { bone: 'hips', g: box(0.07, 0.15, 0.11), at: [0.2, -0.06, 0], c: gear }, { bone: 'hips', g: box(0.07, 0.12, 0.1), at: [-0.2, -0.02, -0.02], c: gear },
    { bone: 'spine', g: cap(0.145, 0.18), at: [0, 0.06, 0], scale: [1.1, 1, 0.85], c: cloth },
    { bone: 'chest', g: cap(0.155, 0.12), at: [0, 0.07, 0.005], scale: [1.18, 1, 0.82], c: cloth },
    { bone: 'chest', g: box(0.36, 0.35, 0.28), at: [0, 0.03, 0], c: vest },
    { bone: 'chest', g: box(0.3, 0.13, 0.06), at: [0, -0.07, -0.165], c: gear },
    { bone: 'chest', g: box(0.27, 0.32, 0.12), at: [0, 0.05, 0.19], c: gear },
    { bone: 'chest', g: box(0.08, 0.05, 0.27), at: [-0.13, 0.215, 0], c: vest }, { bone: 'chest', g: box(0.08, 0.05, 0.27), at: [0.13, 0.215, 0], c: vest },
    { bone: 'neck', g: new CylinderGeometry(0.058, 0.07, 0.13, 10), at: [0, 0.02, 0], c: gear },
    { bone: 'head', g: new SphereGeometry(0.1, 14, 12), at: [0, 0.095, -0.005], scale: [0.92, 1.18, 1.05], c: skin },
    { bone: 'head', g: box(0.17, 0.1, 0.06), at: [0, 0.045, -0.08], c: gear },
    { bone: 'head', g: new SphereGeometry(0.128, 16, 10, 0, 6.3, 0, 1.75), at: [0, 0.115, 0.008], scale: [0.98, 1.02, 1.12], c: vest },
    { bone: 'head', g: box(0.18, 0.045, 0.05), at: [0, 0.115, -0.105], c: '#0d0f11' },
    { bone: 'head', g: box(0.05, 0.09, 0.09), at: [-0.118, 0.08, 0.01], c: gear }, { bone: 'head', g: box(0.05, 0.09, 0.09), at: [0.118, 0.08, 0.01], c: gear },
    // Rifle
    { bone: 'weapon', g: box(0.05, 0.085, 0.3), at: [0, 0, 0.02], c: GUN }, { bone: 'weapon', g: box(0.055, 0.06, 0.26), at: [0, 0.005, -0.25], c: '#2a2c2d' },
    { bone: 'weapon', g: new CylinderGeometry(0.011, 0.011, 0.24, 8), at: [0, 0.01, -0.48], rot: [Math.PI / 2, 0, 0], c: GUN },
    { bone: 'weapon', g: box(0.035, 0.17, 0.065), at: [0, -0.12, -0.06], rot: [0.2, 0, 0], c: GUN }, { bone: 'weapon', g: box(0.035, 0.1, 0.05), at: [0, -0.08, 0.11], rot: [-0.35, 0, 0], c: GUN },
    { bone: 'weapon', g: box(0.04, 0.1, 0.2), at: [0, -0.015, 0.27], c: '#2a2c2d' }, { bone: 'weapon', g: box(0.045, 0.055, 0.08), at: [0, 0.075, 0], c: GUN },
  ];
  for (const s of ['l', 'r'] as const) {
    const k = s === 'l' ? -1 : 1;
    out.push(
      { bone: `${s}UpArm`, g: cap(0.06, 0.2), at: [0, -0.13, 0], c: cloth }, { bone: `${s}UpArm`, g: new CylinderGeometry(0.066, 0.066, 0.06, 12), at: [0, -0.1, 0], c: band },
      { bone: `${s}Forearm`, g: cap(0.049, 0.18), at: [0, -0.12, 0], c: cloth }, { bone: `${s}Forearm`, g: box(0.085, 0.08, 0.085), at: [0, 0, 0], c: gear },
      { bone: `${s}Hand`, g: box(0.075, 0.11, 0.06), at: [0, -0.03, 0], c: gear },
      { bone: `${s}Thigh`, g: cap(0.094, 0.32), at: [0, -0.19, 0], c: cloth }, { bone: `${s}Thigh`, g: box(0.05, 0.15, 0.13), at: [0.085 * k, -0.17, 0], c: gear },
      { bone: `${s}Shin`, g: cap(0.064, 0.28), at: [0, -0.19, 0.005], c: cloth }, { bone: `${s}Shin`, g: box(0.115, 0.12, 0.07), at: [0, -0.01, -0.05], c: gear },
      { bone: `${s}Shin`, g: new CylinderGeometry(0.068, 0.062, 0.16, 10), at: [0, -0.34, 0], c: gear },
      { bone: `${s}Foot`, g: box(0.1, 0.085, 0.27), at: [0, -0.03, -0.05], c: gear },
    );
  }
  // Infected carry no equipment.
  return team === 'INFECTED' ? out.filter((p) => p.bone !== 'weapon' && !(p.bone === 'head' && p.c !== skin) && !(p.bone === 'chest' && p.c !== cloth)) : out;
}

const geometries = new Map<Look, BufferGeometry>();

/** One merged, rigidly skinned geometry per team, so each character is a single draw call. */
function geometry(team: Look): BufferGeometry {
  const have = geometries.get(team);
  if (have) return have;
  const pos: number[] = [], nor: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
  const m = new Matrix4(), q = new Quaternion();
  for (const p of parts(team)) {
    m.compose(new Vector3(...(p.at ?? [0, 0, 0])), q.setFromEuler(new Euler(...(p.rot ?? [0, 0, 0]))), new Vector3(...(p.scale ?? [1, 1, 1])));
    // Vertices stay in bone space; the skeleton below uses identity inverses.
    const g = p.g.applyMatrix4(m), base = pos.length / 3, c = new Color(p.c), b = BONE_NAMES.indexOf(p.bone);
    const P = g.attributes.position!, Q = g.attributes.normal!;
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(Q.getX(i), Q.getY(i), Q.getZ(i));
      // Slight mottling breaks up the flat cloth colour.
      const k = 0.9 + 0.2 * Math.abs(Math.sin(P.getX(i) * 91 + P.getY(i) * 57 + P.getZ(i) * 73));
      col.push(c.r * k, c.g * k, c.b * k); si.push(b, 0, 0, 0); sw.push(1, 0, 0, 0);
    }
    for (let i = 0; i < (g.index?.count ?? P.count); i++) idx.push(base + (g.index?.getX(i) ?? i));
    g.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3));
  g.setAttribute('normal', new BufferAttribute(Float32Array.from(nor), 3));
  g.setAttribute('color', new BufferAttribute(Float32Array.from(col), 3));
  g.setAttribute('skinIndex', new BufferAttribute(Uint16Array.from(si), 4));
  g.setAttribute('skinWeight', new BufferAttribute(Float32Array.from(sw), 4));
  g.setIndex(idx);
  geometries.set(team, g);
  return g;
}

/** Drawn body of a simulated character. It is skinned to the very bones the simulation animates. */
export class CharacterMesh {
  readonly mesh: SkinnedMesh;
  readonly silhouette: SkinnedMesh;
  private readonly ambient = { value: 1 };
  private readonly skeleton: Skeleton;

  constructor(private readonly rig: Rig, readonly team: Look) {
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uAmbient = this.ambient;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAmbient;')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= uAmbient;\nreflectedLight.indirectSpecular *= uAmbient;');
    };
    this.skeleton = new Skeleton(BONE_NAMES.map((n) => rig.bones[n]), BONE_NAMES.map(() => new Matrix4()));
    this.mesh = new SkinnedMesh(geometry(team), mat);
    this.silhouette = new SkinnedMesh(geometry(team), new MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, depthFunc: GreaterDepth, toneMapped: false, fog: false }));
    this.silhouette.renderOrder = 5;
    for (const m of [this.mesh, this.silhouette]) {
      m.bind(this.skeleton, new Matrix4());
      m.boundingSphere = new Sphere(new Vector3(), 1.35);
      m.matrixAutoUpdate = false;
    }
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.silhouette.visible = false;
  }

  update(ambient: number, visible = true): void {
    const p = this.rig.root.position;
    for (const m of [this.mesh, this.silhouette]) m.boundingSphere!.center.set(p.x, p.y + 0.9, p.z);
    this.ambient.value = ambient;
    this.mesh.visible = visible;
  }

  /** See-through highlight; null hides it. */
  highlight(color: string | null): void {
    this.silhouette.visible = color !== null && this.mesh.visible;
    if (color) (this.silhouette.material as MeshBasicMaterial).color.set(color);
  }

  addTo(o: Object3D): this { o.add(this.mesh, this.silhouette); return this; }

  dispose(): void {
    for (const m of [this.mesh, this.silhouette]) { m.removeFromParent(); (m.material as MeshBasicMaterial).dispose(); }
    this.skeleton.dispose();
  }
}
