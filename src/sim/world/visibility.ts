import type { StaticGrid } from '../map/StaticGrid';
import { DEG } from '../math';
import type { Joint } from '../Rig';
import type { Bot } from './Bot';
import type { V3, View } from './types';

const PROBES: readonly Joint[] = ['head', 'chest', 'pelvis', 'lHand', 'rElbow', 'lFoot', 'rFoot'];

export const canSee = (g: StaticGrid, eye: V3, b: Bot): boolean =>
  PROBES.some((j) => { const p = b.rig.joints[j]; return g.lineOfSight(eye.x, eye.y, eye.z, p.x, p.y, p.z); });

/** Is the point inside the camera frustum? */
export function inView(v: View, aspect: number, p: V3, margin = 0): boolean {
  const dx = p.x - v.x, dy = p.y - v.y, dz = p.z - v.z;
  const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), sp = Math.sin(v.pitch), cp = Math.cos(v.pitch);
  const right = dx * cy - dz * sy, back = dx * sy + dz * cy;
  const depth = -back * cp + dy * sp, up = dy * cp + back * sp;
  if (depth < 0.1) return false;
  const t = Math.tan((v.fov * DEG) / 2) * depth;
  return Math.abs(up) < t + margin && Math.abs(right) < t * aspect + margin;
}

/** Updates distance, line of sight and view state of one bot for the given viewer and camera. */
export function updateVisibility(g: StaticGrid, b: Bot, eye: V3, view: View, aspect: number): void {
  const j = b.rig.joints;
  b.vis.distance = Math.hypot(j.chest.x - eye.x, j.chest.y - eye.y, j.chest.z - eye.z);
  b.vis.los = canSee(g, eye, b);
  const on = inView(view, aspect, j.head, 0.15) || inView(view, aspect, j.pelvis, 0.3) || inView(view, aspect, j.lFoot, 0.1);
  b.vis.state = !on ? 'offscreen' : b.vis.los ? 'visible' : 'occluded';
}
