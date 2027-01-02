import { Color, DirectionalLight, FogExp2, HemisphereLight, PMREMGenerator, PerspectiveCamera, Scene, Vector3, type Mesh, type ShaderMaterial, type WebGLRenderer } from 'three';
import type { Settings } from '@/core/settings';
import type { Rig } from '@/sim/Rig';
import type { SimWorld, Team, View } from '@/sim/world/types';
import { World } from '@/sim/world/World';
import { TIMES, WEATHERS } from './atmosphere';
import { CharacterMesh } from './characters';
import { Effects } from './Effects';
import { EntityView, Rain } from './EntityView';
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
  private readonly hemi: HemisphereLight;
  private readonly entities: EntityView | null;
  private readonly rain = new Rain();
  private drawDistance = 140;
  private fogFactor = 1;
  private fogFloor = 1;
  exposure = 1.3;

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
    this.hemi = new HemisphereLight(indoor ? '#dbe6f2' : '#aab6c4', '#4a443a', s.ambient * (indoor ? 1.6 : 0.95));
    this.entities = world instanceof World && world.map.props ? new EntityView(world) : null;
    this.scene.add(this.hemi, this.rain.mesh);
    if (this.entities) this.scene.add(this.entities.root);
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
    this.drawDistance = this.camera.far = s.drawDistance;
    this.setFog();
  }

  private setFog(): void {
    (this.scene.fog as FogExp2).density = Math.max(this.world.map.sky.fogDensity * this.fogFactor, (1.55 / this.drawDistance) * this.fogFloor);
  }

  /** Client-side light and weather. The simulation and its server never learn about it. */
  applyWorld(s: Settings['world']): void {
    const k = this.world.map.sky;
    if (k.sunPower === 0) return;
    const t = s.time === 'server' ? null : TIMES[s.time], w = s.weather === 'server' ? null : WEATHERS[s.weather], u = (this.sky.material as ShaderMaterial).uniforms;
    const grey = (c: string): Color => { const a = new Color(c), l = a.r * 0.3 + a.g * 0.6 + a.b * 0.1; return a.lerp(new Color(l, l * 1.02, l * 1.05), w?.grey ?? 0); };
    (u.uTop!.value as Color).copy(grey(t?.top ?? k.top)); (u.uHorizon!.value as Color).copy(grey(t?.horizon ?? k.horizon)); (u.uFog!.value as Color).copy(grey(t?.fog ?? k.fog)); (u.uSun!.value as Color).set(t?.sun ?? k.sun);
    const power = (t?.power ?? 1) * (w?.power ?? 1);
    u.uGlow!.value = Math.min(1, (k.sunPower / 2) * power);
    (this.scene.fog as FogExp2).color.copy(u.uFog!.value as Color);
    this.sun.color.set(t?.sun ?? k.sun); this.sun.intensity = k.sunPower * power;
    this.hemi.intensity = k.ambient * 0.95 * (t?.ambient ?? 1); this.scene.environmentIntensity = 0.62 * (t?.ambient ?? 1);
    this.exposure = t?.exposure ?? 1.3;
    this.fogFactor = w?.fog ?? 1; this.fogFloor = w ? Math.min(1, w.fog) : 1;
    this.rain.mesh.visible = s.weather === 'rain';
    this.setFog();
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
      m.update(b.ambient, b.id !== this.world.viewerId && b.replicated);
      m.highlight(b.id === opts.selectedId ? '#ffffff' : opts.silhouette(b.id));
    }
    for (const [id, m] of this.bodies) if (!seen.has(id)) { m.dispose(); this.bodies.delete(id); }
    if (opts.self) {
      this.self ??= new CharacterMesh(opts.self.rig, opts.self.team).addTo(this.scene);
      this.self.update(0.9);
    } else if (this.self) { this.self.dispose(); this.self = null; }
    this.entities?.sync(dt);
    if (this.rain.mesh.visible) this.rain.update(dt, this.camera.position, this.world.grid.raycast(v.x, v.y, v.z, 0, 1, 0, 14) !== null);
    this.effects.update(dt);
    return v;
  }
}
