import { AdditiveBlending, BoxGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, Quaternion, Sprite, SpriteMaterial, Vector3 } from 'three';
import type { SimEvent, V3 } from '@/sim/world/types';
import { radialTexture } from './textures';

interface Timed { left: number; life: number }
const Z = new Vector3(0, 0, 1);

/** Pooled bullet effects: nothing is allocated while firing. */
export class Effects {
  readonly root = new Group();
  private readonly tracers: (Timed & { mesh: Mesh })[] = [];
  private readonly puffs: (Timed & { s: Sprite; v: Vector3; grow: number })[] = [];
  private readonly flashes: (Timed & { s: Sprite })[] = [];
  private readonly light = new PointLight('#ffb765', 0, 9, 2);
  private readonly decals: InstancedMesh;
  private decalAt = 0;
  private t = 0; private p = 0; private f = 0;

  constructor() {
    const tg = new BoxGeometry(0.018, 0.018, 1);
    for (let i = 0; i < 24; i++) {
      const mesh = new Mesh(tg, new MeshBasicMaterial({ color: '#ffd9a0', transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
      mesh.visible = false; mesh.frustumCulled = false;
      this.tracers.push({ mesh, left: 0, life: 0.07 }); this.root.add(mesh);
    }
    const smoke = radialTexture('rgba(255,255,255,.9)', 'rgba(255,255,255,0)'), fire = radialTexture('rgba(255,236,190,1)', 'rgba(255,120,20,0)');
    for (let i = 0; i < 36; i++) {
      const s = new Sprite(new SpriteMaterial({ map: smoke, transparent: true, depthWrite: false })); s.visible = false;
      this.puffs.push({ s, v: new Vector3(), left: 0, life: 1, grow: 1 }); this.root.add(s);
    }
    for (let i = 0; i < 8; i++) {
      const s = new Sprite(new SpriteMaterial({ map: fire, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false })); s.visible = false;
      this.flashes.push({ s, left: 0, life: 0.05 }); this.root.add(s);
    }
    this.decals = new InstancedMesh(new PlaneGeometry(0.13, 0.13), new MeshBasicMaterial({ map: radialTexture('rgba(8,8,8,1)', 'rgba(20,20,20,0)'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 96);
    this.decals.instanceMatrix.setUsage(DynamicDrawUsage);
    this.decals.count = 0; this.decals.frustumCulled = false;
    this.root.add(this.decals, this.light);
  }

  handle(e: SimEvent, fromPlayer: boolean, muzzle: Vector3 | null): void {
    if (e.type === 'impact') { this.impact(e.at, e.normal, e.flesh); return; }
    if (e.type !== 'shot') return;
    const a = fromPlayer && muzzle ? muzzle : new Vector3(e.from.x, e.from.y, e.from.z), b = new Vector3(e.to.x, e.to.y, e.to.z), d = a.distanceTo(b);
    if (d > 1.5) {
      const t = this.tracers[this.t++ % this.tracers.length]!;
      t.left = t.life; t.mesh.visible = true;
      t.mesh.position.copy(a).lerp(b, 0.55); t.mesh.lookAt(b); t.mesh.scale.set(1, 1, d * 0.8);
    }
    if (!fromPlayer) {
      const f = this.flashes[this.f++ % this.flashes.length]!;
      f.left = f.life; f.s.visible = true; f.s.position.copy(a); f.s.scale.setScalar(0.45 + Math.random() * 0.25);
    }
    this.light.position.copy(a); this.light.intensity = 9;
    this.impact(e.to, e.normal, e.flesh);
  }

  private impact(at: V3, normal: V3 | null, flesh: boolean): void {
    const b = new Vector3(at.x, at.y, at.z);
    if (normal) {
      const n = new Vector3(normal.x, normal.y, normal.z);
      const i = this.decalAt++ % 96;
      this.decals.setMatrixAt(i, new Matrix4().compose(b.clone().addScaledVector(n, 0.006), new Quaternion().setFromUnitVectors(Z, n), new Vector3(1, 1, 1)));
      this.decals.count = Math.max(this.decals.count, i + 1); this.decals.instanceMatrix.needsUpdate = true;
      for (let k = 0; k < 2; k++) this.puff(b, n, '#a39c90', 0.7, 0.16);
    } else if (flesh) this.puff(b, new Vector3(0, 0.4, 0), '#7c2426', 0.35, 0.12);
  }

  private puff(at: Vector3, n: Vector3, color: string, life: number, size: number): void {
    const p = this.puffs[this.p++ % this.puffs.length]!;
    p.left = p.life = life * (0.7 + Math.random() * 0.6); p.grow = size;
    p.v.copy(n).multiplyScalar(0.9).add(new Vector3(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(0.7));
    p.s.position.copy(at); p.s.visible = true; (p.s.material.color as Color).set(color);
  }

  update(dt: number): void {
    this.light.intensity *= Math.exp(-dt * 45);
    for (const t of this.tracers) if (t.mesh.visible) { t.left -= dt; (t.mesh.material as MeshBasicMaterial).opacity = Math.max(0, t.left / t.life) * 0.8; t.mesh.visible = t.left > 0; }
    for (const f of this.flashes) if (f.s.visible) { f.left -= dt; f.s.visible = f.left > 0; }
    for (const p of this.puffs) if (p.s.visible) {
      p.left -= dt; p.v.multiplyScalar(Math.exp(-dt * 3)); p.s.position.addScaledVector(p.v, dt);
      const k = 1 - p.left / p.life; p.s.scale.setScalar(p.grow * (1 + k * 4)); p.s.material.opacity = (1 - k) * 0.45; p.s.visible = p.left > 0;
    }
  }

  clear(): void { this.decals.count = 0; this.decalAt = 0; }
}
