import { Bone, Group, Quaternion, Vector3 } from 'three';
import { clamp, damp, lerp, smooth } from './math';

/** Joints used by the skeleton overlay, hit detection and aim targeting. */
export const JOINTS = ['head', 'neck', 'chest', 'pelvis', 'lShoulder', 'lElbow', 'lHand', 'rShoulder', 'rElbow', 'rHand', 'lHip', 'lKnee', 'lFoot', 'rHip', 'rKnee', 'rFoot'] as const;
export type Joint = (typeof JOINTS)[number];

export const SKELETON_LINES: readonly (readonly [Joint, Joint])[] = [
  ['head', 'neck'], ['neck', 'chest'], ['chest', 'pelvis'],
  ['neck', 'lShoulder'], ['lShoulder', 'lElbow'], ['lElbow', 'lHand'],
  ['neck', 'rShoulder'], ['rShoulder', 'rElbow'], ['rElbow', 'rHand'],
  ['pelvis', 'lHip'], ['lHip', 'lKnee'], ['lKnee', 'lFoot'],
  ['pelvis', 'rHip'], ['rHip', 'rKnee'], ['rKnee', 'rFoot'],
];

/** Capsules (and the head sphere) used for bullets. Radius also pads the 2D bounding box. */
export const HITBOXES: readonly { a: Joint; b: Joint; r: number; part: HitPart }[] = [
  { a: 'head', b: 'head', r: 0.135, part: 'head' },
  { a: 'neck', b: 'chest', r: 0.19, part: 'body' },
  { a: 'chest', b: 'pelvis', r: 0.19, part: 'body' },
  { a: 'lShoulder', b: 'lElbow', r: 0.075, part: 'limb' }, { a: 'lElbow', b: 'lHand', r: 0.065, part: 'limb' },
  { a: 'rShoulder', b: 'rElbow', r: 0.075, part: 'limb' }, { a: 'rElbow', b: 'rHand', r: 0.065, part: 'limb' },
  { a: 'lHip', b: 'lKnee', r: 0.1, part: 'limb' }, { a: 'lKnee', b: 'lFoot', r: 0.08, part: 'limb' },
  { a: 'rHip', b: 'rKnee', r: 0.1, part: 'limb' }, { a: 'rKnee', b: 'rFoot', r: 0.08, part: 'limb' },
];
export type HitPart = 'head' | 'body' | 'limb';
export const JOINT_RADIUS: Record<Joint, number> = {
  head: 0.16, neck: 0.1, chest: 0.2, pelvis: 0.18, lShoulder: 0.09, rShoulder: 0.09, lElbow: 0.07, rElbow: 0.07,
  lHand: 0.06, rHand: 0.06, lHip: 0.1, rHip: 0.1, lKnee: 0.08, rKnee: 0.08, lFoot: 0.1, rFoot: 0.1,
};

export const BONE_NAMES = ['hips', 'spine', 'chest', 'neck', 'head', 'lUpArm', 'lForearm', 'lHand', 'rUpArm', 'rForearm', 'rHand', 'lThigh', 'lShin', 'lFoot', 'rThigh', 'rShin', 'rFoot', 'weapon'] as const;
export type BoneName = (typeof BONE_NAMES)[number];

/** Rest pose: parent and local offset in metres. The character faces -z. */
export const REST: Record<BoneName, { parent: BoneName | null; at: [number, number, number] }> = {
  hips: { parent: null, at: [0, 0.94, 0] },
  spine: { parent: 'hips', at: [0, 0.12, 0] },
  chest: { parent: 'spine', at: [0, 0.2, 0] },
  neck: { parent: 'chest', at: [0, 0.25, 0.01] },
  head: { parent: 'neck', at: [0, 0.09, -0.01] },
  lUpArm: { parent: 'chest', at: [-0.2, 0.19, 0] },
  lForearm: { parent: 'lUpArm', at: [0, -0.29, 0] },
  lHand: { parent: 'lForearm', at: [0, -0.26, 0] },
  rUpArm: { parent: 'chest', at: [0.2, 0.19, 0] },
  rForearm: { parent: 'rUpArm', at: [0, -0.29, 0] },
  rHand: { parent: 'rForearm', at: [0, -0.26, 0] },
  lThigh: { parent: 'hips', at: [-0.1, -0.04, 0] },
  lShin: { parent: 'lThigh', at: [0, -0.43, 0] },
  lFoot: { parent: 'lShin', at: [0, -0.4, 0] },
  rThigh: { parent: 'hips', at: [0.1, -0.04, 0] },
  rShin: { parent: 'rThigh', at: [0, -0.43, 0] },
  rFoot: { parent: 'rShin', at: [0, -0.4, 0] },
  weapon: { parent: 'chest', at: [0.1, 0.1, -0.3] },
};

const DOWN = new Vector3(0, -1, 0);
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);

interface GunPose { pos: Vector3; rot: Quaternion; arms: [Quaternion, Quaternion, Quaternion, Quaternion] }

/** Two-bone IK in chest space: orients upper arm and forearm so the hand reaches `target`. */
function solveArm(shoulder: Vector3, target: Vector3, pole: Vector3): [Quaternion, Quaternion] {
  const a = 0.29, b = 0.28;
  const to = target.clone().sub(shoulder);
  const d = Math.min(to.length(), a + b - 0.004);
  to.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, a * a - along * along));
  const side = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
  const elbow = shoulder.clone().addScaledVector(to, along).addScaledVector(side, off);
  const hand = shoulder.clone().addScaledVector(to, d);
  const upper = new Quaternion().setFromUnitVectors(DOWN, elbow.clone().sub(shoulder).normalize());
  const local = hand.sub(elbow).normalize().applyQuaternion(upper.clone().invert());
  return [upper, new Quaternion().setFromUnitVectors(DOWN, local)];
}

function gunPose(pos: Vector3, pitch: number, yaw: number, roll: number): GunPose {
  const rot = new Quaternion().setFromAxisAngle(Y, yaw).multiply(new Quaternion().setFromAxisAngle(X, pitch)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), roll));
  const grip = new Vector3(0, -0.07, 0.1).applyQuaternion(rot).add(pos);
  const guard = new Vector3(0, -0.03, -0.24).applyQuaternion(rot).add(pos);
  const r = solveArm(new Vector3(0.2, 0.19, 0), grip, new Vector3(0.7, -1, 0.35));
  const l = solveArm(new Vector3(-0.2, 0.19, 0), guard, new Vector3(-0.7, -1, 0.1));
  return { pos, rot, arms: [l[0], l[1], r[0], r[1]] };
}

const LOW = gunPose(new Vector3(0.07, 0.02, -0.27), -0.55, 0.5, 0.15);
const AIM = gunPose(new Vector3(0.09, 0.255, -0.27), 0, 0, 0);

export interface RigInput {
  /** Ground speed in m/s, split into the character's own forward and right axes. */
  forward: number;
  right: number;
  aiming: boolean;
  aimPitch: number;
  /** Extra head rotation relative to the body. */
  headYaw: number;
  crouch: boolean;
  /** Seconds since death, or -1 while alive. */
  dead: number;
}

/**
 * Procedurally animated humanoid skeleton. It is part of the simulation (it
 * works without a renderer), so the drawn mesh, the skeleton overlay, bounding
 * boxes, hit tests and aim targets all read the same bones.
 */
export class Rig {
  readonly root = new Group();
  readonly bones: Record<BoneName, Bone>;
  readonly joints: Record<Joint, Vector3>;
  phase = 0;
  private aim = 0;
  private crouch = 0;
  private stride = 0;
  private time = 0;
  private fallSide: number;

  constructor(seed = 0) {
    this.fallSide = seed % 2 ? 1 : -1;
    this.time = seed * 1.7;
    this.phase = seed * 2.1;
    const bones = {} as Record<BoneName, Bone>;
    for (const n of BONE_NAMES) {
      const b = (bones[n] = new Bone());
      b.name = n;
      b.position.set(...REST[n].at);
      const p = REST[n].parent;
      (p ? bones[p] : this.root).add(b);
    }
    this.bones = bones;
    this.joints = Object.fromEntries(JOINTS.map((j) => [j, new Vector3()])) as Record<Joint, Vector3>;
    this.root.updateMatrixWorld(true);
    this.readJoints();
  }

  /** Jumps to a target pose without blending; used for scrubbing recorded scenarios. */
  settle(input: RigInput, phase: number): void {
    this.aim = input.aiming ? 1 : 0;
    this.crouch = input.crouch ? 1 : 0;
    this.stride = clamp(Math.hypot(input.forward, input.right) / 1.5, 0, 1);
    this.update(0, input);
    this.phase = phase;
    this.pose(input);
  }

  update(dt: number, input: RigInput): void {
    const speed = Math.hypot(input.forward, input.right);
    this.time += dt;
    this.phase += ((speed * dt) / lerp(1.35, 2.3, clamp((speed - 1.5) / 3.5, 0, 1))) * Math.PI * 2;
    this.aim += ((input.aiming ? 1 : 0) - this.aim) * damp(9, dt);
    this.crouch += ((input.crouch ? 1 : 0) - this.crouch) * damp(9, dt);
    this.stride += (clamp(speed / 1.5, 0, 1) - this.stride) * damp(10, dt);
    this.pose(input);
  }

  private pose(input: RigInput): void {
    const b = this.bones;
    const speed = Math.hypot(input.forward, input.right) || 1;
    const run = clamp((speed - 2) / 3, 0, 1) * this.stride;
    const fwd = input.forward / speed, side = input.right / speed;
    const c = this.crouch;
    const amp = lerp(0.48, 0.85, run) * this.stride * (1 - c * 0.35);
    const fall = input.dead < 0 ? 0 : smooth(input.dead / 0.75);

    const leg = (thigh: Bone, shin: Bone, foot: Bone, ph: number): void => {
      const s = Math.sin(ph), lift = Math.max(0, Math.cos(ph));
      const t = s * amp * fwd + c * 0.9 + run * 0.12;
      const k = -(0.1 * this.stride + lift * lerp(0.7, 1.35, run) * this.stride + c * 1.62);
      thigh.rotation.set(t + fall * 0.35, 0, s * amp * 0.8 * side * -1);
      shin.rotation.set(k - fall * 0.5, 0, 0);
      foot.rotation.set(clamp(-(t + k) * 0.75, -0.5, 0.9), 0, 0);
    };
    leg(b.lThigh, b.lShin, b.lFoot, this.phase);
    leg(b.rThigh, b.rShin, b.rFoot, this.phase + Math.PI);

    const bob = Math.abs(Math.cos(this.phase)) * lerp(0.02, 0.05, run) * this.stride;
    const breath = Math.sin(this.time * 1.9) * 0.008;
    b.hips.position.set(0, REST.hips.at[1] - 0.035 * this.stride + bob - c * 0.27, 0);
    b.hips.rotation.set(-run * 0.12, Math.sin(this.phase) * 0.1 * amp, 0);
    b.spine.rotation.set(-run * 0.14 - c * 0.22 + breath + input.aimPitch * 0.4 * this.aim, -Math.sin(this.phase) * 0.14 * amp, 0);
    b.chest.rotation.set(-run * 0.06 + breath + input.aimPitch * 0.5 * this.aim, 0, 0);
    b.neck.rotation.set(run * 0.16 + c * 0.15, input.headYaw * 0.4, 0);
    b.head.rotation.set(run * 0.1 + input.aimPitch * lerp(0.8, 0.1, this.aim) + fall * 0.4, input.headYaw * 0.6, fall * 0.3 * this.fallSide);

    const sway = Math.sin(this.phase * 2) * 0.02 * this.stride;
    b.weapon.position.lerpVectors(LOW.pos, AIM.pos, this.aim).y += sway - fall * 0.1;
    b.weapon.quaternion.slerpQuaternions(LOW.rot, AIM.rot, this.aim);
    b.lUpArm.quaternion.slerpQuaternions(LOW.arms[0], AIM.arms[0], this.aim);
    b.lForearm.quaternion.slerpQuaternions(LOW.arms[1], AIM.arms[1], this.aim);
    b.rUpArm.quaternion.slerpQuaternions(LOW.arms[2], AIM.arms[2], this.aim);
    b.rForearm.quaternion.slerpQuaternions(LOW.arms[3], AIM.arms[3], this.aim);
    if (fall > 0) {
      b.lUpArm.rotateZ(-fall * 0.9);
      b.rUpArm.rotateZ(fall * 0.7);
      b.hips.position.y = lerp(b.hips.position.y, 0.16, fall);
      b.hips.rotation.set((Math.PI / 2) * fall * 0.96, 0, fall * 0.35 * this.fallSide);
    }
    this.root.updateMatrixWorld(true);
    this.readJoints();
  }

  private readJoints(): void {
    const b = this.bones, j = this.joints;
    const at = (bone: Bone, out: Vector3, x = 0, y = 0, z = 0): Vector3 => out.set(x, y, z).applyMatrix4(bone.matrixWorld);
    at(b.head, j.head, 0, 0.105, -0.01);
    at(b.neck, j.neck, 0, 0.01);
    at(b.chest, j.chest, 0, 0.03);
    at(b.hips, j.pelvis);
    at(b.lUpArm, j.lShoulder); at(b.lForearm, j.lElbow); at(b.lHand, j.lHand);
    at(b.rUpArm, j.rShoulder); at(b.rForearm, j.rElbow); at(b.rHand, j.rHand);
    at(b.lThigh, j.lHip); at(b.lShin, j.lKnee); at(b.lFoot, j.lFoot);
    at(b.rThigh, j.rHip); at(b.rShin, j.rKnee); at(b.rFoot, j.rFoot);
  }
}
