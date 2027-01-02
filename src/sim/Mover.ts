import type { StaticGrid } from './map/StaticGrid';

export const BODY_RADIUS = 0.3;
const STEP_UP = 0.46;
export const GRAVITY = 15;
const SKIN = 0.001;

export interface Body {
  pos: { x: number; y: number; z: number };
  vel: { x: number; y: number; z: number };
  height: number;
  grounded: boolean;
  /** Highest ledge the body walks onto; defaults to a stair step. */
  stepUp?: number;
}

const blocked = (g: StaticGrid, x: number, y: number, z: number, h: number): boolean =>
  g.overlaps(x - BODY_RADIUS, y + SKIN, z - BODY_RADIUS, x + BODY_RADIUS, y + h, z + BODY_RADIUS);

/** Moves along one horizontal axis, stepping onto low obstacles and sliding along walls. */
function slide(g: StaticGrid, b: Body, axis: 'x' | 'z', delta: number): void {
  if (Math.abs(delta) < 1e-7) return;
  const p = b.pos;
  const nx = axis === 'x' ? p.x + delta : p.x;
  const nz = axis === 'z' ? p.z + delta : p.z;
  if (!blocked(g, nx, p.y, nz, b.height)) {
    p[axis] += delta;
    return;
  }
  if (b.grounded) {
    let top = -Infinity;
    g.query(nx - BODY_RADIUS, p.y + SKIN, nz - BODY_RADIUS, nx + BODY_RADIUS, p.y + b.height, nz + BODY_RADIUS, (box) => {
      if (box.y1 > top) top = box.y1;
    });
    if (top - p.y <= (b.stepUp ?? STEP_UP) && !blocked(g, nx, top, nz, b.height)) {
      p[axis] += delta;
      p.y = top;
      return;
    }
  }
  // Move up to the nearest face.
  let limit = delta;
  g.query(
    Math.min(p.x, nx) - BODY_RADIUS, p.y + SKIN, Math.min(p.z, nz) - BODY_RADIUS,
    Math.max(p.x, nx) + BODY_RADIUS, p.y + b.height, Math.max(p.z, nz) + BODY_RADIUS,
    (box) => {
      const lo = axis === 'x' ? box.x0 : box.z0, hi = axis === 'x' ? box.x1 : box.z1;
      const gap = delta > 0 ? lo - BODY_RADIUS - SKIN - p[axis] : hi + BODY_RADIUS + SKIN - p[axis];
      if (delta > 0 ? gap < limit : gap > limit) limit = gap;
    },
  );
  if (delta > 0 ? limit > 0 : limit < 0) p[axis] += limit;
  b.vel[axis] = 0;
}

export function moveBody(g: StaticGrid, b: Body, dt: number): void {
  const wasGrounded = b.grounded;
  slide(g, b, 'x', b.vel.x * dt);
  slide(g, b, 'z', b.vel.z * dt);
  b.vel.y -= GRAVITY * dt;
  const p = b.pos;
  const ny = p.y + b.vel.y * dt;
  if (b.vel.y <= 0) {
    // Snap down when walking off a step so stairs do not turn into a series of falls.
    const reach = wasGrounded ? Math.min(ny, p.y - STEP_UP) : ny;
    let floor = 0;
    g.query(p.x - BODY_RADIUS, reach - 0.5, p.z - BODY_RADIUS, p.x + BODY_RADIUS, p.y + 0.02, p.z + BODY_RADIUS, (box) => {
      if (box.y1 <= p.y + 0.02 && box.y1 > floor) floor = box.y1;
    });
    if (floor >= reach) {
      p.y = floor;
      b.vel.y = 0;
      b.grounded = true;
    } else {
      p.y = ny;
      b.grounded = false;
    }
  } else {
    b.grounded = false;
    if (blocked(g, p.x, ny, p.z, b.height)) b.vel.y = 0;
    else p.y = ny;
  }
}

export const canStand = (g: StaticGrid, b: Body, height: number): boolean => !blocked(g, b.pos.x, b.pos.y, b.pos.z, height);
