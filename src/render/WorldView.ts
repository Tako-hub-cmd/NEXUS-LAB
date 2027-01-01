import { Color, DirectionalLight, FogExp2, HemisphereLight, PMREMGenerator, PerspectiveCamera, Scene, Vector3, type Mesh, type ShaderMaterial, type WebGLRenderer } from 'three';
import type { Settings } from '@/core/settings';
import type { Rig } from '@/sim/Rig';
import type { SimWorld, Team, View } from '@/sim/world/types';
import { CharacterMesh } from './characters';
import { Effects } from './Effects';
import { bakedSun, buildMapMesh } from './MapMesh';
import { createSky } from './sky';

const SHADOW = { off: 0, low: 1024, high: 2048, ultra: 4096 } as const;

/** Three.js counterpart of one simulation world. It only reads simulation state. */
export class WorldView {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(60, 1, 0.07, 160);
  readonly effects = new Effects();
  private readonly sun: DirectionalLight;
  private readonly sky: Mesh;
  private readonly bodies = new Map<string, CharacterMesh>();
  private self: CharacterMesh | null = null;
  private readonly look: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, fov: 60 };
  private shadow = -1;

  private constructor(readonly world: SimWorld, gl: WebGLRenderer) {
    const s = world.map.sky, indoor = s.sunPower === 0;
    this.sky = createSky(s);
    const pm = new PMREMGenerator(gl), tmp = new Scene();
    tmp.add(this.sky);
    this.scene.environment = pm.fromScene(tmp, 0.02).texture;
    pm.dispose();
    this.scene.environmentIntensity = indoor ? 0.5 : 0.62;
    this.scene.add(this.sky, this.effects.root);
    this.scene.fog = new FogExp2(new Color(s.fog), s.fogDensity);
    this.scene.add(new HemisphereLight(indoor ? '#dbe6f2' : '#aab6c4', '#4a443a', s.ambient * (indoor ? 1.6 : 0.95)));
    const d = new Vector3(...s.sunDir).normalize(), b = world.map.bounds;
    this.sun = new DirectionalLight(s.sun, indoor ? 1 : s.sunPower);
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, r = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2;
    this.sun.position.set(cx + d.x * 90, d.y * 90, cz + d.z * 90);
    this.sun.target.position.set(cx, 0, cz);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 20; c.far = 170;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.camera.rotation.order = 'YXZ';
  }

  static async create(world: SimWorld, gl: WebGLRenderer, progress: (f: number) => void): Promise<WorldView> {
    const v = new WorldView(world, gl);
    v.scene.add(await buildMapMesh(world.map, world.grid, progress));
    return v;
  }

  applySettings(s: Settings['simulation']): void {
    const size = this.world.map.sky.sunPower === 0 ? 0 : SHADOW[s.shadows];
    if (size !== this.shadow) {
      this.shadow = size;
      this.sun.castShadow = size > 0;
      if (size) this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    const base = this.world.map.sky.fogDensity;
    this.camera.far = s.drawDistance;
    (this.scene.fog as FogExp2).density = Math.max(base, 1.55 / s.drawDistance);
  }

  /** Copies the simulation state into the scene graph. */
  sync(time: number, dt: number, opts: { self: { rig: Rig; team: Team } | null; selectedId: string | null; silhouette: (id: string) => string | null }): View {
    const v = this.world.view(this.look);
    this.camera.position.set(v.x, v.y, v.z);
    this.camera.rotation.set(v.pitch, v.yaw, v.roll);
    this.camera.fov = v.fov;
    this.camera.aspect = this.world.aspect;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.sky.position.copy(this.camera.position);
    (this.sky.material as ShaderMaterial).uniforms.uTime!.value = time;
    bakedSun.value = this.shadow > 0 || this.world.map.sky.sunPower === 0 ? 0 : 1;
    const seen = new Set<string>();
    for (const b of this.world.bots) {
      seen.add(b.id);
      let m = this.bodies.get(b.id);
      if (m && m.team !== b.team) { m.dispose(); m = undefined; }
      if (!m) this.bodies.set(b.id, (m = new CharacterMesh(b.rig, b.team).addTo(this.scene)));
      m.update(b.ambient, b.id !== this.world.viewerId);
      m.highlight(b.id === opts.selectedId ? '#ffffff' : opts.silhouette(b.id));
    }
    for (const [id, m] of this.bodies) if (!seen.has(id)) { m.dispose(); this.bodies.delete(id); }
    if (opts.self) {
      this.self ??= new CharacterMesh(opts.self.rig, opts.self.team).addTo(this.scene);
      this.self.update(0.9);
    } else if (this.self) { this.self.dispose(); this.self = null; }
    this.effects.update(dt);
    return v;
  }
}
