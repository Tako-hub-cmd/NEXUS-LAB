import { MapBuilder } from './MapBuilder';
import type { MapDef } from './types';

/** Indoor firing range used by Aim Lab. The shooter stands at z = 14 and looks north. */
export function buildRange(): MapDef {
  const m = new MapBuilder();
  m.box(-12, -28, 12, 18, -0.05, 0.01, 'concrete', { ghost: true, tint: '#8b8f92' });
  m.wall(-12, -28, 12, -28, 0, 5.5, 'concrete', [], 0.4, '#a9adb0');
  m.wall(-12, 18, 12, 18, 0, 5.5, 'concrete', [], 0.4, '#a9adb0');
  m.wall(-12, -28, -12, 18, 0, 5.5, 'concrete', [], 0.4, '#8f9498');
  m.wall(12, -28, 12, 18, 0, 5.5, 'concrete', [], 0.4, '#8f9498');
  m.box(-12, -28, 12, 18, 5.5, 5.8, 'concreteDark');
  for (let z = -26; z <= 16; z += 6) {
    m.box(-12, z - 0.15, 12, z + 0.15, 5.1, 5.5, 'metal', { ghost: true, tint: '#4d555c' });
    for (const x of [-11.6, 11.6]) m.box(x - 0.2, z - 0.25, x + 0.2, z + 0.25, 0, 5.5, 'concrete', { tint: '#7d8286' });
  }
  // Firing booths.
  m.box(-8, 12.2, 8, 12.7, 0, 1.0, 'metal', { tint: '#3f474f' });
  for (const x of [-8, -4, 4, 8]) m.box(x - 0.06, 12.2, x + 0.06, 15, 0, 2.4, 'metal', { tint: '#4a535b' });
  // Distance lines every 10 m and lane markings.
  for (let i = 1; i <= 4; i++) m.slab(-11, 14 - i * 10 - 0.06, 11, 14 - i * 10 + 0.06, 'paint', 3, '#b8993e');
  for (const x of [-8, -4, 4, 8]) m.slab(x - 0.03, -27, x + 0.03, 12, 'paint', 3, '#8c9297');
  for (let x = -11; x < 11; x += 1.1) m.sandbags(x, -27.3, x + 1.05, -26.8, 1.4);
  // Partial cover for the visibility checks.
  m.box(-6.5, -4.2, -4.4, -3.9, 0, 1.15, 'wood', { uv: 'fit', tint: '#8a7355' });
  m.box(2.6, -14.2, 4.6, -13.9, 0, 2.2, 'concrete');
  m.crate(7.5, 2, 1.1);
  for (let z = -24; z <= 16; z += 6.5) for (const x of [-6, 6]) m.lamp(x, 5.05, z, 4.2, '#e6eeff', 13);
  return {
    id: 'range', name: 'Firing Range', bounds: { x0: -12, z0: -28, x1: 12, z1: 18 }, ground: 'concrete',
    boxes: m.boxes, decor: m.decor, lamps: m.lamps, labels: [], trees: m.trees, grass: m.grass,
    spawns: { player: { x: 0, z: 14, yaw: 0 }, ALPHA: [{ x: 0, z: 14 }], BRAVO: [{ x: -2, z: 3 }, { x: 3, z: -5 }, { x: -3.5, z: -12 }, { x: 2, z: -21 }] },
    waypoints: [], posts: [],
    sky: { top: '#20262d', horizon: '#3a4148', fog: '#2c3238', sun: '#ffffff', sunDir: [0.2, 1, 0.1], sunPower: 0, ambient: 0.8, fogDensity: 0.006 },
  };
}

/** Staging area for the Detection Lab. Scenario coordinates refer to this layout. */
export function buildStudio(): MapDef {
  const m = new MapBuilder();
  m.slab(-20, -16, 20, 16, 'asphalt', 1);
  m.wall(-20, -16, 20, -16, 0, 4, 'concrete', [], 0.4);
  m.wall(-20, 16, 20, 16, 0, 4, 'concrete', [], 0.4);
  m.wall(-20, -16, -20, 16, 0, 4, 'concrete', [], 0.4);
  m.wall(20, -16, 20, 16, 0, 4, 'concrete', [], 0.4);
  // Long wall the targets move behind, with one doorway.
  m.wall(-12, -3, 10, -3, 0, 3.2, 'concrete', [{ at: 17, width: 1.5, top: 2.3 }], 0.3, '#aaa89e');
  // Building corner in the east.
  m.wall(13, -3, 13, 7, 0, 3.4, 'plaster', [], 0.3, '#b09a7c');
  m.wall(13, 7, 20, 7, 0, 3.4, 'plaster', [], 0.3, '#b09a7c');
  m.container(-17, 2, false, 0, '#3a5671'); m.container(-17, 2, false, 2.6, '#8a3a34');
  m.container(-9, 9.5, true, 0, '#4b5d47');
  m.container(-8, -12, true, 0, '#94743c'); m.container(5, -12.5, true, 0, '#767d83');
  m.barrier(-2, 2.5, true); m.barrier(6, 9, false); m.sandbags(2, -8, 4.4, -7.4);
  m.crate(8.5, 2.5, 1.2); m.crate(8.6, 3.8, 1); m.drum(-11, 7, '#6b4a33'); m.drum(-11.6, 7.5); m.drum(12, 12, '#3e5263'); m.pallet(1, 12, 0.3);
  m.rubble(-6, -5, 1.5, 16); m.rubble(11, -1, 1.2, 14);
  m.streetLamp(-14, -4, 1.2, 0); m.streetLamp(11.6, 9, -1.2, 0);
  m.forest(-20, -16, 20, 16, 2, 4.5);
  m.grass.push({ x0: -20, z0: -16, x1: 20, z1: 16, n: 0 });
  for (const [x, z, w, d, h] of [[-34, -32, 22, 14, 12], [8, -36, 26, 12, 9], [38, -10, 14, 26, 13], [-38, 16, 14, 26, 10], [6, 36, 30, 12, 11]] as const)
    m.box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0, h, 'concreteDark', { ghost: true, tint: '#7f868b' });
  return {
    id: 'studio', name: 'Review Yard', bounds: { x0: -20, z0: -16, x1: 20, z1: 16 }, ground: 'gravel',
    boxes: m.boxes, decor: m.decor, lamps: m.lamps, labels: [], trees: m.trees, grass: m.grass,
    spawns: { player: { x: 0, z: 10 }, ALPHA: [], BRAVO: [] }, waypoints: [], posts: [],
    sky: { top: '#2a3038', horizon: '#8d9297', fog: '#62686d', sun: '#f3e6d6', sunDir: [-0.5, 0.62, 0.6], sunPower: 2.0, ambient: 0.9, fogDensity: 0.012 },
  };
}
