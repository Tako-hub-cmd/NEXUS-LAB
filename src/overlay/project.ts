import { DEG } from '@/sim/math';
import { JOINTS, JOINT_RADIUS, type Joint } from '@/sim/Rig';
import type { Bot } from '@/sim/world/Bot';
import type { V3, View } from '@/sim/world/types';

export interface Screen { x: number; y: number; /** Distance along the view axis; negative is behind the camera. */ depth: number }

/** World to screen projection with the exact camera of the current frame. */
export class Projector {
  private sy = 0; private cy = 1; private sp = 0; private cp = 1; private v!: View; w = 1; h = 1;
  /** Pixels per unit of tan(angle). */
  focal = 1;

  set(v: View, w: number, h: number): this {
    this.v = v; this.w = w; this.h = h;
    this.sy = Math.sin(v.yaw); this.cy = Math.cos(v.yaw); this.sp = Math.sin(v.pitch); this.cp = Math.cos(v.pitch);
    this.focal = h / 2 / Math.tan((v.fov * DEG) / 2);
    return this;
  }

  point(p: V3, out: Screen = { x: 0, y: 0, depth: 0 }): Screen {
    const dx = p.x - this.v.x, dy = p.y - this.v.y, dz = p.z - this.v.z;
    const right = dx * this.cy - dz * this.sy, back = dx * this.sy + dz * this.cy;
    const depth = -back * this.cp + dy * this.sp, up = dy * this.cp + back * this.sp, k = this.focal / Math.max(0.05, depth);
    out.x = this.w / 2 + right * k; out.y = this.h / 2 - up * k; out.depth = depth;
    return out;
  }

  /** Horizontal angle to a point; 0 is straight ahead, positive is right. */
  bearing(p: V3): number {
    const dx = p.x - this.v.x, dz = p.z - this.v.z;
    return Math.atan2(dx * this.cy - dz * this.sy, -(dx * this.sy + dz * this.cy));
  }

  /** Tight 2D box around all joints, or null when the body is not in front of the camera. */
  box(b: Bot): { x: number; y: number; w: number; h: number } | null {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const s: Screen = { x: 0, y: 0, depth: 0 };
    for (const j of JOINTS as readonly Joint[]) {
      this.point(b.rig.joints[j], s);
      if (s.depth < 0.2) return null;
      const r = (JOINT_RADIUS[j] * this.focal) / s.depth;
      x0 = Math.min(x0, s.x - r); x1 = Math.max(x1, s.x + r); y0 = Math.min(y0, s.y - r); y1 = Math.max(y1, s.y + r);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
}
