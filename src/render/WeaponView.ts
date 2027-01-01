import {
  AdditiveBlending, BoxGeometry, CapsuleGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry,
  Scene, TorusGeometry, Vector3, type BufferGeometry, type Camera, type Material, type Texture,
} from 'three';
import { damp, lerp, smooth } from '@/sim/math';
import { WEAPON } from '@/sim/Weapon';
import type { Player } from '@/sim/world/World';
import { radialTexture, surfaces } from './textures';

const HIP = new Vector3(0.15, -0.165, -0.36), ADS = new Vector3(0, -0.1235, -0.3);

/** First-person rifle, rendered in its own pass so it never clips into walls. */
export class WeaponView {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(52, 1, 0.01, 10);
  private readonly gun = new Group();
  private readonly mag = new Group();
  private readonly bolt: Mesh;
  private readonly flash: Mesh;
  private readonly muzzle = new Group();
  private readonly sun = new DirectionalLight('#fff3e2', 2.2);
  private readonly hemi = new HemisphereLight('#b9c4cf', '#3a352d', 1.1);
  private shots = 0; private kick = 0; private flashFor = 0;
  private swayX = 0; private swayY = 0; private lastYaw = 0; private lastPitch = 0; private time = 0;

  constructor() {
    const s = surfaces.metal!();
    const metal = new MeshStandardMaterial({ color: '#2b2e31', map: s.map, normalMap: s.normal, roughness: 0.42, metalness: 0.75 });
    const poly = new MeshStandardMaterial({ color: '#2c2f2f', roughness: 0.78, metalness: 0.1, normalMap: s.normal });
    const dark = new MeshStandardMaterial({ color: '#121416', roughness: 0.5, metalness: 0.6 });
    const glove = new MeshStandardMaterial({ color: '#34332d', roughness: 0.95 }), pad = new MeshStandardMaterial({ color: '#1e1f1d', roughness: 0.9 });
    const sleeve = new MeshStandardMaterial({ color: '#4a4a3c', roughness: 1 });
    const g = this.gun;
    const add = (geo: BufferGeometry, m: Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, to: Group = g): Mesh => {
      const o = new Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o;
    };
    const B = (w: number, h: number, d: number): BufferGeometry => new BoxGeometry(w, h, d);
    const C = (r: number, l: number, n = 16): BufferGeometry => new CylinderGeometry(r, r, l, n);
    const R = Math.PI / 2;
    // Receiver, handguard, barrel, stock
    add(B(0.044, 0.05, 0.24), metal, 0, 0.012, 0.02); add(B(0.04, 0.045, 0.2), metal, 0, -0.03, 0.03); add(B(0.05, 0.012, 0.25), dark, 0, -0.008, 0.02);
    add(B(0.046, 0.052, 0.3), poly, 0, 0.008, -0.25); add(B(0.056, 0.03, 0.28), poly, 0, 0.008, -0.25);
    for (let i = 0; i < 7; i++) { add(B(0.06, 0.012, 0.022), dark, 0, 0.008, -0.14 - i * 0.037); add(B(0.03, 0.058, 0.01), dark, 0, 0.008, -0.14 - i * 0.037); }
    for (let i = 0; i < 26; i++) add(B(0.021, 0.006, 0.0095), dark, 0, 0.043, 0.13 - i * 0.0205);
    add(B(0.016, 0.006, 0.53), metal, 0, 0.039, -0.13);
    add(C(0.0095, 0.22), metal, 0, 0.01, -0.5, R); add(C(0.015, 0.065), dark, 0, 0.01, -0.62, R); add(B(0.02, 0.05, 0.02), metal, 0, 0.03, -0.42);
    add(C(0.017, 0.16), metal, 0, 0.004, 0.2, R); add(B(0.04, 0.085, 0.15), poly, 0, -0.018, 0.29); add(B(0.046, 0.11, 0.022), dark, 0, -0.022, 0.37);
    add(B(0.032, 0.095, 0.042), poly, 0, -0.09, 0.105, 0.38); add(new TorusGeometry(0.022, 0.0035, 6, 18, Math.PI), metal, 0, -0.052, 0.055, 0, R, Math.PI);
    this.bolt = add(B(0.006, 0.02, 0.07), new MeshStandardMaterial({ color: '#7d8286', roughness: 0.3, metalness: 0.9 }), 0.0225, 0.016, 0.01);
    add(C(0.006, 0.016, 8), dark, 0.026, 0.004, 0.09, 0, 0, R); add(B(0.01, 0.014, 0.028), dark, -0.026, -0.006, 0.075);
    // Magazine
    add(B(0.027, 0.075, 0.058), poly, 0, -0.075, -0.035, 0.1, 0, 0, this.mag); add(B(0.027, 0.07, 0.056), poly, 0, -0.14, -0.047, 0.24, 0, 0, this.mag); add(B(0.031, 0.012, 0.062), dark, 0, -0.176, -0.056, 0.24, 0, 0, this.mag);
    g.add(this.mag);
    // Holographic sight
    const sy = 0.092;
    add(B(0.05, 0.022, 0.1), dark, 0, 0.056, -0.02); add(B(0.006, 0.06, 0.055), metal, -0.03, sy, -0.035); add(B(0.006, 0.06, 0.055), metal, 0.03, sy, -0.035);
    add(B(0.066, 0.006, 0.055), metal, 0, sy + 0.032, -0.035); add(B(0.058, 0.008, 0.02), dark, 0, 0.068, 0.02); add(C(0.006, 0.012, 10), metal, 0.03, 0.058, 0.01, 0, 0, R);
    add(new PlaneGeometry(0.054, 0.056), new MeshStandardMaterial({ color: '#7fa4b5', transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.3, side: DoubleSide, depthWrite: false }), 0, sy, -0.05);
    const red = new MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const ret = new Group(); ret.position.set(0, 0.0935, -0.051);
    ret.add(new Mesh(new TorusGeometry(0.0072, 0.00042, 6, 40), red), new Mesh(new PlaneGeometry(0.0013, 0.0013), red)); g.add(ret);
    for (let i = 0; i < 4; i++) { const t = new Mesh(new PlaneGeometry(0.0026, 0.0005), red); t.rotation.z = i * R; t.position.set(Math.cos(i * R) * 0.0085, Math.sin(i * R) * 0.0085, 0); ret.add(t); }
    // Rear iron sight, folded
    add(B(0.024, 0.01, 0.03), dark, 0, 0.049, 0.115); add(B(0.024, 0.01, 0.03), dark, 0, 0.049, -0.37);
    // Hands
    const hand = (x: number, y: number, z: number, left: boolean): void => {
      const h = new Group(); h.position.set(x, y, z);
      add(new CapsuleGeometry(0.03, 0.045, 6, 12), glove, 0, 0, 0, R, 0, 0, h); add(B(0.05, 0.022, 0.06), pad, 0, -0.022, 0.004, 0, 0, 0, h);
      for (let i = 0; i < 4; i++) {
        const fx = left ? 0.026 : -0.012, a = add(new CapsuleGeometry(0.0095, 0.03, 4, 8), glove, left ? fx : fx - 0.008, 0.016 - (left ? 0 : i * 0.019), left ? -0.032 + i * 0.021 : -0.026, left ? 0 : 0, 0, left ? 0.25 : 1.35, h);
        if (!left) a.rotation.set(0.1, 0.35, 1.5);
      }
      add(new CapsuleGeometry(0.0105, 0.034, 4, 8), glove, left ? -0.03 : -0.02, 0.018, left ? -0.008 : -0.006, left ? 0.4 : 1.2, 0, left ? -0.3 : 0.2, h);
      add(C(0.036, 0.05), pad, left ? -0.018 : 0.02, -0.03, 0.062, 1.05, 0, left ? 0.4 : -0.35, h);
      // Forearm from the wrist to an elbow outside the picture.
      const a = new Vector3(left ? -0.01 : 0.012, -0.035, 0.05), b = new Vector3(left ? -0.3 : 0.26, -0.42, left ? 0.6 : 0.5), d = b.clone().sub(a);
      const arm = new Mesh(new CylinderGeometry(0.037, 0.062, d.length(), 18), sleeve);
      arm.position.copy(a).addScaledVector(d, 0.5); arm.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), d.normalize()); h.add(arm);
      g.add(h);
    };
    hand(0.004, -0.098, 0.115, false); hand(-0.004, -0.03, -0.25, true);
    // Muzzle flash
    this.flash = new Mesh(new PlaneGeometry(0.26, 0.26), new MeshBasicMaterial({ map: radialTexture('rgba(255,240,200,1)', 'rgba(255,110,10,0)'), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.muzzle.position.set(0, 0.01, -0.67); this.muzzle.add(this.flash); g.add(this.muzzle);
    this.sun.position.set(-1.2, 1.6, 1);
    this.scene.add(g, this.sun, this.hemi);
  }

  setEnvironment(env: Texture | null, intensity: number): void { this.scene.environment = env; this.scene.environmentIntensity = intensity; }

  /** Muzzle position in world space, so tracers start at the barrel. */
  muzzleWorld(main: Camera, out: Vector3): Vector3 {
    this.gun.updateMatrixWorld(true);
    return this.muzzle.getWorldPosition(out).applyMatrix4(main.matrixWorld);
  }

  update(p: Player, aspect: number, dt: number, ambient: number): void {
    const w = p.weapon, ads = smooth(w.ads), g = this.gun;
    this.time += dt;
    if (w.fired !== this.shots) { this.shots = w.fired; this.kick = Math.min(1.4, this.kick + 0.75); this.flashFor = 0.035; this.flash.rotation.z = Math.random() * 6; this.flash.scale.setScalar(0.7 + Math.random() * 0.6); }
    this.kick *= Math.exp(-dt * 17); this.flashFor -= dt;
    this.flash.visible = this.flashFor > 0;
    let dy = p.yaw - this.lastYaw; if (Math.abs(dy) > 1) dy = 0;
    const dp = p.pitch - this.lastPitch; this.lastYaw = p.yaw; this.lastPitch = p.pitch;
    const k = damp(11, dt); this.swayX += (Math.max(-0.04, Math.min(0.04, dy * 0.9)) - this.swayX) * k; this.swayY += (Math.max(-0.04, Math.min(0.04, dp * 0.9)) - this.swayY) * k;
    const sp = Math.min(1, p.speed / 5), free = 1 - ads * 0.88, b = p.stride * 2.15;
    const r = w.reloading > 0 ? 1 - w.reloading / WEAPON.reload : 0, rl = smooth(Math.min(1, r * 5)) * smooth(Math.min(1, (1 - r) * 5)) * (w.reloading > 0 ? 1 : 0);
    const sprint = smooth((p.speed - 4.4) / 1.4) * (1 - ads);
    g.position.lerpVectors(HIP, ADS, ads);
    g.position.x += (Math.sin(b) * 0.011 * sp + Math.sin(this.time * 0.9) * 0.0016) * free + this.swayX * 0.5 * free;
    g.position.y += (-Math.abs(Math.cos(b)) * 0.012 * sp + Math.sin(this.time * 1.5) * 0.0018) * free - this.swayY * 0.5 * free - rl * 0.05 - sprint * 0.03;
    g.position.z += this.kick * lerp(0.032, 0.017, ads);
    g.rotation.set(this.kick * lerp(0.05, 0.007, ads) + this.swayY * free + rl * 0.38 - sprint * 0.22, this.swayX * free * 1.3 + lerp(0.035, 0, ads) + sprint * 0.5, this.swayX * free * 2 + rl * -0.5 + sprint * 0.12);
    const out = r < 0.5 ? smooth((r - 0.16) * 6) : 1 - smooth((r - 0.55) * 6);
    this.mag.position.set(0, w.reloading > 0 ? -0.24 * Math.max(0, out) : 0, 0);
    this.bolt.position.z = 0.01 + Math.min(1, this.kick) * 0.05 + (r > 0.8 && r < 0.92 ? 0.05 : 0);
    this.sun.intensity = 0.5 + 1.5 * ambient; this.hemi.intensity = 0.45 + 0.85 * ambient;
    this.camera.aspect = aspect; this.camera.fov = lerp(52, 42, ads); this.camera.updateProjectionMatrix();
  }
}
