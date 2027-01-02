import { CONTAINER, MapBuilder } from './MapBuilder';
import type { MapDef, Props } from './types';

const C = {
  red: '#8a3a34', blue: '#3a5671', green: '#4b5d47', grey: '#767d83', ochre: '#94743c', wall: '#a3a59f', olive: '#6a6f5c',
};

/** "Compound 07": abandoned military-industrial site, about 84 x 68 m. */
export function buildCompound(): MapDef {
  const m = new MapBuilder();

  // --- Ground ---------------------------------------------------------------
  m.slab(-42, -6, 42, 2, 'asphalt', 1);
  m.slab(-7, -34, 1, -6, 'asphalt', 1);
  m.slab(-7, 2, 1, 34, 'asphalt', 1);
  m.slab(-37, -29, -11, -6.6, 'concrete', 1);
  m.slab(9, -30, 34, -6.6, 'concrete', 1);
  m.slab(7, 5, 36, 30, 'concreteDark', 1);
  m.stripes(-42, -2.1, -8, -1.95, 11);
  m.stripes(3, -2.1, 42, -1.95, 13);
  m.stripes(-3.07, -34, -2.93, -7, 9);
  m.stripes(-3.07, 3, -2.93, 34, 10);
  for (let i = 0; i < 6; i++) m.slab(-6.4 + i * 1.25, 2.6, -5.8 + i * 1.25, 4.6, 'paint', 4, '#b9bdb8');

  // --- Perimeter -------------------------------------------------------------
  const H = 3.2;
  m.wall(-42, -34, 42, -34, 0, H, 'concrete', [], 0.4, C.wall);
  m.wall(-42, 34, 42, 34, 0, H, 'concrete', [], 0.4, C.wall);
  m.wall(-42, -34, -42, 34, 0, H, 'concrete', [{ at: 32, width: 8, top: H }], 0.4, C.wall);
  m.wall(42, -34, 42, 34, 0, H, 'concrete', [{ at: 32, width: 8, top: H }], 0.4, C.wall);
  for (let i = -40; i <= 40; i += 8) {
    m.box(i - 0.3, -33.9, i + 0.3, -33.5, 0, H + 0.2, 'concrete', { tint: C.wall });
    m.box(i - 0.3, 33.5, i + 0.3, 33.9, 0, H + 0.2, 'concrete', { tint: C.wall });
  }
  // Closed gates.
  for (const gx of [-42, 42]) {
    m.fence(gx, -6, gx, 2, 3);
    m.box(gx - 0.2, -6, gx + 0.2, 2, 3, 12, 'metal', { hidden: true, porous: true });
  }

  // --- Warehouse (north-west) -------------------------------------------------
  const wx0 = -36, wx1 = -13, wz0 = -29, wz1 = -10, wh = 7;
  const wt = '#6d7780';
  m.wall(wx0, wz1, wx1, wz1, 0, wh, 'corrugated', [
    { at: 6, width: 4.6, top: 4 }, { at: 16.5, width: 1.3, top: 2.3 }, { at: 20.5, width: 2, sill: 1.1, top: 2.3, window: true },
    { at: 11.8, width: 2.6, sill: 1.1, top: 2.3, window: true },
  ], 0.2, wt);
  m.wall(wx0, wz0, wx1, wz0, 0, wh, 'corrugated', [{ at: 4, width: 2.6, sill: 4.4, top: 5.6, window: true }, { at: 12, width: 2.6, sill: 4.4, top: 5.6, window: true }], 0.2, wt);
  m.wall(wx0, wz0, wx0, wz1, 0, wh, 'corrugated', [{ at: 12, width: 1.3, top: 2.3 }], 0.2, wt);
  m.wall(wx1, wz0, wx1, wz1, 0, wh, 'corrugated', [{ at: 5, width: 2.4, sill: 4.1, top: 5.4, window: true }, { at: 12.5, width: 3.4, top: 3.2 }], 0.2, wt);
  m.box(wx0, wz0, wx1, wz1, 0, 0.012, 'concreteDark', { ghost: true });
  // Roof with a skylight strip.
  m.box(wx0 - 0.4, wz0 - 0.4, wx1 + 0.4, -20.6, wh, wh + 0.25, 'corrugated', { tint: '#565e65' });
  m.box(wx0 - 0.4, -18.4, wx1 + 0.4, wz1 + 0.4, wh, wh + 0.25, 'corrugated', { tint: '#565e65' });
  for (let x = wx0 - 0.4; x < wx1; x += 6) m.box(x, -20.6, x + 2.4, -18.4, wh, wh + 0.25, 'corrugated', { tint: '#565e65' });
  for (const x of [-30.5, -24.5, -18.5]) {
    for (const z of [-28.6, -10.4]) m.box(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0, wh, 'metal', { tint: '#4d555c' });
    m.box(x - 0.12, wz0, x + 0.12, wz1, wh - 0.5, wh, 'metal', { ghost: true, tint: '#4d555c' });
  }
  // Mezzanine along the north wall with steel stairs.
  m.box(wx0 + 0.1, wz0 + 0.1, -20, -24, 3, 3.2, 'grating');
  for (const x of [-35.5, -30.5, -25.5, -20.3]) m.box(x - 0.1, -24.3, x + 0.1, -24.1, 0, 3, 'metal', { tint: '#4d555c' });
  m.stairs(-20, -28.4, 1.5, 0, 3.2, '-x', 'grating');
  m.railing(wx0 + 0.15, -24, -20, -24, 3.2);
  m.railing(-20, -26.9, -20, -24, 3.2);
  m.box(-35.6, -28.6, -33, -27.2, 3.2, 4.3, 'wood', { uv: 'fit', tint: '#7d6a50' });
  m.crate(-27, -25.2, 1.0, 3.2);
  m.ammoBox(-24.5, -28.3, true, 3.2);
  // Warehouse floor: racks and crates.
  for (const x of [-33.5, -29]) {
    for (const y of [0.5, 1.9]) m.box(x, -21.8, x + 1.2, -14.5, y, y + 0.08, 'metal', { tint: '#54606b' });
    for (const z of [-21.8, -18.2, -14.6]) for (const px of [x, x + 1.12]) m.box(px, z, px + 0.08, z + 0.08, 0, 3, 'metal', { tint: '#8a5a32' });
    for (let z = -21.2; z < -15; z += 1.25) {
      m.box(x + 0.1, z, x + 1.1, z + 1, 0.58, 0.58 + m.rnd(0.6, 1.1), 'wood', { uv: 'fit', tint: '#85745a' });
      if (m.rnd() > 0.35) m.box(x + 0.1, z, x + 1.1, z + 0.95, 1.98, 1.98 + m.rnd(0.5, 0.9), 'wood', { uv: 'fit', tint: '#74664f' });
    }
  }
  m.crate(-23, -17, 1.3); m.crate(-21.6, -17.2, 1.1); m.crate(-22.9, -17, 1.0, 1.3); m.crate(-23.3, -15.6, 1.0);
  m.crate(-17, -22, 1.3); m.crate(-16.9, -20.6, 1.1);
  m.drum(-15, -13, '#3e5263'); m.drum(-14.4, -13.5, '#6b4a33'); m.drum(-15.2, -12.2);
  m.pallet(-19, -13.5, 0.3); m.pallet(-26, -12.5, -0.1);
  m.lamp(-31, 6.4, -17, 2.2, '#ffe2b8', 14); m.lamp(-20, 6.4, -15, 2.2, '#ffe2b8', 14); m.lamp(-27, 2.95, -26.5, 0.8); m.lamp(-28, 6.4, -26, 1.2);

  // --- Administration building (north-east, two storeys) ----------------------
  const ax0 = 11, ax1 = 32, az0 = -29, az1 = -11, fh = 3.2;
  const win = (at: number, width = 1.6) => ({ at, width, sill: 1, top: 2.3, window: true });
  for (const y of [0, fh + 0.2]) {
    const up = y > 0;
    m.wall(ax0, az1, ax1, az1, y, fh, 'plaster', up ? [win(3), win(7), win(11), win(15), win(18.5)] : [win(3), win(7), { at: 11, width: 1.6, top: 2.3 }, win(15), win(18.5)], 0.3);
    m.wall(ax0, az0, ax1, az0, y, fh, 'plaster', [win(3), win(7), win(13), win(18)], 0.3);
    m.wall(ax0, az0, ax0, az1, y, fh, 'plaster', up ? [win(4), win(9), { at: 14.5, width: 1.3, top: 2.3 }] : [win(4), { at: 9, width: 1.3, top: 2.3 }, win(14)], 0.3);
    m.wall(ax1, az0, ax1, az1, y, fh, 'plaster', [win(4), win(9.1, 1.2), win(14)], 0.3);
    // Central corridor z -21.2 .. -18.8 with rooms on both sides.
    m.wall(ax0, -21.2, ax1, -21.2, y, fh, 'plaster', [{ at: 3.5, width: 1.3 }, { at: 9.5, width: 1.3 }, { at: 17, width: 1.3 }], 0.16, '#8d9a90');
    m.wall(ax0, -18.8, ax1, -18.8, y, fh, 'plaster', [{ at: 4, width: 1.3 }, { at: 11, width: 1.6 }, { at: 20.2, width: 1.3 }], 0.16, '#8d9a90');
    m.wall(17.6, az0, 17.6, -21.2, y, fh, 'plaster', [], 0.16, '#a8a695');
    m.wall(24.4, az0, 24.4, -21.2, y, fh, 'plaster', up ? [{ at: 4, width: 1.3 }] : [], 0.16, '#a8a695');
    m.wall(18.6, -18.8, 18.6, az1, y, fh, 'plaster', [{ at: 5.5, width: 1.3 }], 0.16, '#a8a695');
    m.wall(25, -18.8, 25, az1, y, fh, 'plaster', [{ at: 5.5, width: 1.3 }], 0.16, '#a8a695');
  }
  m.box(ax0, az0, ax1, az1, 0, 0.012, 'concrete', { ghost: true, tint: '#8b8f88' });
  // First floor slab with a stairwell hole at x 25.2..31, z -18.6..-17.0.
  m.box(ax0, az0, ax1, -18.7, fh, fh + 0.2, 'concrete');
  m.box(ax0, -18.7, 25.1, az1, fh, fh + 0.2, 'concrete');
  m.box(25.1, -17, ax1, az1, fh, fh + 0.2, 'concrete');
  m.box(30.6, -18.7, ax1, -17, fh, fh + 0.2, 'concrete');
  m.stairs(25.5, -18.6, 1.5, 0, fh + 0.2, '+x');
  m.railing(25.2, -17, 30.5, -17, fh + 0.2);
  const ry = fh * 2 + 0.2;
  m.box(ax0 - 0.3, az0 - 0.3, ax1 + 0.3, az1 + 0.3, ry, ry + 0.25, 'concrete');
  m.wall(ax0 - 0.15, az1 + 0.15, ax1 + 0.15, az1 + 0.15, ry + 0.25, 0.7, 'concrete');
  m.wall(ax0 - 0.15, az0 - 0.15, ax1 + 0.15, az0 - 0.15, ry + 0.25, 0.7, 'concrete');
  m.wall(ax0 - 0.15, az0, ax0 - 0.15, az1, ry + 0.25, 0.7, 'concrete');
  m.wall(ax1 + 0.15, az0, ax1 + 0.15, az1, ry + 0.25, 0.7, 'concrete');
  m.box(15, -25, 18, -22.5, ry + 0.25, ry + 1.7, 'metal', { tint: '#7b8288' });
  m.decor.push({ shape: 'cylinder', mat: 'metal', tint: '#7d848a', x: 28, y: ry + 3, z: -26, w: 0.05, h: 6, d: 0.05 });
  // Outside stairs and terrace on the west side leading to the upper floor.
  m.box(8.6, -16, 10.85, -13, fh, fh + 0.2, 'grating');
  m.stairs(8.9, -13, 1.5, 0, fh + 0.2, '-z', 'grating');
  m.railing(8.6, -16, 8.6, -13, fh + 0.2);
  m.railing(8.6, -16, 10.8, -16, fh + 0.2);
  for (const z of [-15.9, -13.2]) m.box(8.6, z, 8.75, z + 0.15, 0, fh, 'metal', { tint: '#4d555c' });
  // Furniture.
  const desk = (x: number, z: number, y: number, alongX = true): void => {
    const w = alongX ? 1.6 : 0.8, d = alongX ? 0.8 : 1.6;
    m.box(x, z, x + w, z + d, y + 0.7, y + 0.76, 'wood', { tint: '#7c6b55' });
    m.box(x + 0.05, z + 0.05, x + 0.1 + (alongX ? 0.4 : 0.6), z + d - 0.05, y, y + 0.7, 'metal', { tint: '#5d656c' });
    m.box(x + w - 0.1, z + 0.05, x + w - 0.05, z + d - 0.05, y, y + 0.7, 'metal', { tint: '#5d656c' });
  };
  const u = fh + 0.2;
  desk(13, -26, 0); desk(20, -25.5, 0, false); desk(27.5, -26.5, 0); desk(13, -14.5, 0); desk(21, -14, 0, false);
  desk(13, -25, u); desk(20.5, -26, u); desk(28, -25, u, false); desk(14, -14, u); desk(21.5, -14.2, u);
  for (const [x, z, y] of [[17, -28.3, 0], [24, -28.3, 0], [31.3, -22, 0], [11.6, -12, 0], [17, -28.3, u], [31.3, -22, u]] as const)
    m.box(x - 0.45, z - 0.3, x + 0.45, z + 0.3, y, y + 1.9, 'metal', { tint: '#59635c' });
  for (const [x, z] of [[14.5, -25], [21, -25], [28, -25], [15, -15], [22, -15], [28.5, -14.5], [16, -20], [26, -20]] as const)
    for (const y of [fh - 0.05, ry - 0.05]) if (m.rnd() > 0.12) m.lamp(x, y, z, 0.75, '#dfe9ff', 8);

  // --- Workshop (south-west) ---------------------------------------------------
  m.wall(-35, 12, -18, 12, 0, 4, 'plaster', [{ at: 4, width: 3.6, top: 3 }, win(9, 2), { at: 14, width: 1.4 }], 0.3, '#b09a7c');
  m.wall(-35, 27, -18, 27, 0, 4, 'plaster', [win(4, 2), win(9, 2), win(13.5, 2)], 0.3, '#b09a7c');
  m.wall(-35, 12, -35, 27, 0, 4, 'plaster', [win(4, 2), { at: 11, width: 1.4 }], 0.3, '#b09a7c');
  m.wall(-18, 12, -18, 27, 0, 4, 'plaster', [win(4, 2), { at: 10, width: 2.4, top: 2.6 }], 0.3, '#b09a7c');
  m.wall(-26.5, 17.5, -26.5, 27, 0, 4, 'plaster', [{ at: 4.5, width: 1.4 }], 0.2, '#9c968a');
  m.box(-35.4, 11.6, -17.6, 27.4, 4, 4.3, 'concrete', { tint: '#83847e' });
  m.box(-35, 12, -18, 27, 0, 0.012, 'concreteDark', { ghost: true });
  desk(-34, 22, 0, false); desk(-22, 25.6, 0); desk(-24.5, 25.6, 0);
  m.crate(-19.4, 13.6, 1.2); m.crate(-20.7, 13.5, 1.0); m.drum(-34.2, 13.2, '#45603f'); m.drum(-33.5, 13.1, '#45603f');
  m.box(-31.5, 18.5, -29.5, 22.5, 0, 1.1, 'metal', { tint: '#5c6770' });
  m.box(-31.2, 19, -29.8, 20.2, 1.1, 1.9, 'metal', { tint: '#6f5b3a' });
  m.lamp(-31, 3.9, 16, 1.2); m.lamp(-22, 3.9, 16, 1.2); m.lamp(-31, 3.9, 24, 1); m.lamp(-22, 3.9, 23, 1);

  // --- Container yard (south-east) -----------------------------------------------
  const { L, W, H: ch } = CONTAINER;
  m.container(9, 7, true, 0, C.red); m.container(9, 7, true, ch, C.blue);
  m.container(17.5, 7, true, 0, C.grey, true);
  m.container(26, 7, true, 0, C.green); m.container(26.8, 7.05, true, ch, C.ochre);
  m.container(9, 12.5, false, 0, C.blue);
  m.container(13.6, 13.2, false, 0, C.ochre); m.container(13.6, 13.1, false, ch, C.red);
  m.container(19, 12.6, true, 0, C.green); m.container(19, 12.6 + W + 0.05, true, 0, C.grey); m.container(19.3, 13.4, true, ch, C.blue);
  m.container(28.4, 12.5, false, 0, C.red, true);
  m.container(33, 12, false, 0, C.grey); m.container(33, 12.2, false, ch, C.green);
  m.container(9, 22.5, true, 0, C.ochre, true);
  m.container(18.5, 22, true, 0, C.blue); m.container(18.5, 22, true, ch, C.grey);
  m.container(28, 23.5, true, 0, C.red);
  m.container(18 + L + 1.4, 26.5, true, 0, C.green);
  m.crate(17, 20.2, 1.2); m.crate(16, 20.5, 1); m.crate(25.6, 20, 1.2); m.crate(25.7, 20, 0.9, 1.2); m.crate(26.9, 20.3, 1);
  m.drum(30.5, 20.5, '#3e5263'); m.drum(31.1, 21, '#6b4a33'); m.pallet(22, 19.5, 0.5); m.pallet(12.5, 20.6, -0.2);
  m.streetLamp(7, 18, 1.2, 0); m.streetLamp(36.5, 19.5, -1.2, 0);

  // --- Watch platform at the crossroads ------------------------------------------
  m.box(4, 3.8, 8, 5.9, 3, 3.2, 'grating');
  for (const [x, z] of [[4.1, 3.9], [7.9, 3.9], [4.1, 5.8], [7.9, 5.8]] as const) m.box(x - 0.09, z - 0.09, x + 0.09, z + 0.09, 0, 5.4, 'metal', { tint: '#4d555c' });
  m.box(3.7, 3.5, 8.3, 6.2, 5.4, 5.5, 'corrugated', { tint: '#565e65' });
  m.stairs(8, 4.2, 1.4, 0, 3.2, '-x', 'grating');
  for (const [a, b, c, d] of [[4, 3.8, 8, 3.8], [4, 5.9, 8, 5.9], [4, 3.8, 4, 5.9]] as const) m.railing(a, b, c, d, 3.2);
  m.box(4.15, 3.95, 7.4, 4.05, 3.2, 4.0, 'metal', { tint: '#5b6351' });

  // --- Street furniture, cover, clutter ---------------------------------------------
  m.barrier(-12, -4.3, false); m.barrier(-12, -1, false); m.barrier(-15, 0.9, true);
  m.barrier(14, -0.2, false); m.barrier(14, -3.8, false); m.barrier(18, -5, true); m.barrier(-5, 9, true); m.barrier(-1.2, 9, true);
  m.barrier(-3.8, -12, true); m.barrier(-1, -17, true); m.barrier(-5.5, -22, true); m.barrier(-4, 20, true); m.barrier(28, -1, false); m.barrier(-28, -4.8, true);
  m.sandbags(-9.6, 4, -9, 7.2); m.sandbags(-9, 6.6, -7.2, 7.2); m.sandbags(3, -9, 5.6, -8.4); m.sandbags(21, -8.9, 24, -8.3);
  m.sandbags(-37.5, 3.2, -37, 6.4); m.sandbags(37, -9.5, 37.6, -6.8); m.sandbags(1.8, 24, 2.4, 27);
  m.crate(-10.5, -14, 1.3); m.crate(-10.4, -15.5, 1.1); m.crate(-10.5, -14.1, 0.9, 1.3); m.crate(4.5, -17, 1.3); m.crate(5.8, -17.3, 1); m.crate(4.5, -27, 1.2);
  m.ammoBox(3.3, -7.8); m.ammoBox(-9.9, 5.5, false); m.ammoBox(23.6, -7.6);
  for (const [x, z, t] of [[-39.5, -12, '#3e5263'], [-39, -12.7, '#6b4a33'], [-38.9, 9, '#45603f'], [7.4, -24, '#6b4a33'], [7.5, -23.2, '#3e5263'], [38.5, 9, '#6b4a33'], [39, 9.6, '#45603f'], [-14, 29, '#6b4a33'], [-13.3, 29.3, '#3e5263']] as const) m.drum(x, z, t);
  m.container(-16.5, 5.2, true, 0, C.olive); m.container(-29.5, 4.8, true, 0, C.ochre, true);
  m.container(-14, 18, false, 0, C.grey); m.container(36.5, -27, false, 0, C.blue); m.container(-41, -30, false, 0, C.red);
  m.container(35.5, -18, false, 0, C.olive);
  // Concrete pipes.
  for (const [z, y] of [[29.4, 0.6], [30.65, 0.6], [30.02, 1.68]] as const) {
    m.decor.push({ shape: 'cylinder', mat: 'concrete', x: -8, y, z, w: 0.62, h: 4, d: 0.62, rz: Math.PI / 2 });
  }
  m.box(-10, 28.8, -6, 31.25, 0, 1.2, 'concrete', { hidden: true }); m.box(-10, 29.4, -6, 30.65, 1.2, 2.2, 'concrete', { hidden: true });
  m.fence(-10.5, 8.5, -10.5, 17, 2.2); m.fence(-17, 30.5, -36, 30.5, 2.2); m.fence(7, -33.5, 7, -28.5, 2.2); m.fence(8, 30.6, 24, 30.6, 2.2);
  m.rubble(-2, -28, 2.6, 34); m.rubble(3.5, -12, 1.6, 20); m.rubble(-16, 10.3, 1.4, 20); m.rubble(34, 4, 2, 24); m.rubble(-38, -20, 1.6, 20); m.rubble(7, 31, 1.5, 16);
  m.pallet(-11.5, -11.6, 0.4); m.pallet(-36.8, 9.6, 1.2); m.pallet(6.6, -19.6, 0.1);
  m.streetLamp(-8.2, -7.4, 1.3, 0); m.streetLamp(2.4, 2.9, 0, -1.3); m.streetLamp(-26, 3, 0, -1.3); m.streetLamp(26, 2.9, 0, -1.3);
  m.streetLamp(2, -24, -1.3, 0); m.streetLamp(-8.2, 24, 1.3, 0);
  // Water tower inside the south strip, a landmark for orientation.
  for (const [x, z] of [[2.9, 11.4], [5.3, 11.4], [2.9, 13.8], [5.3, 13.8]] as const) m.box(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, 9, 'metal', { tint: '#5a4a3c' });
  m.box(2.3, 10.8, 5.9, 14.4, 9, 9.2, 'metal', { tint: '#5a4a3c' });
  m.decor.push({ shape: 'cylinder', mat: 'rust', tint: '#7c6a5a', x: 4.1, y: 11, z: 12.6, w: 1.75, h: 3.6, d: 1.75 });
  m.decor.push({ shape: 'cone', mat: 'rust', tint: '#64564a', x: 4.1, y: 13.4, z: 12.6, w: 1.9, h: 1.2, d: 1.9 });

  // --- Vegetation -------------------------------------------------------------------
  m.forest(-42, -34, 42, 34, 2);
  for (const [x, z, h] of [[-39.5, 31, 11], [-21, 31.8, 9], [5.5, 32, 10], [39.5, 31.5, 12], [-40, -22.5, 10], [39.8, -32, 9], [-10.6, -31.8, 11], [-39.8, 20, 9], [8.4, -32.2, 8]] as const) m.tree(x, z, h, true);
  for (const [x0, z0, x1, z1, n] of [[-42, 3, -7.5, 34, 900], [1.5, 3, 7, 34, 260], [-42, -34, -37, -6.5, 150], [-11, -34, -7.2, -6.5, 130], [1.2, -34, 9, -6.5, 200], [34, -34, 42, -6.5, 210], [36, 3, 42, 34, 190], [7, 30, 36, 34, 160]] as const) m.grass.push({ x0, z0, x1, z1, n });

  // --- Skyline beyond the wall -------------------------------------------------------
  for (const [x, z, w, d, h] of [[-60, -48, 22, 14, 13], [-20, -56, 30, 12, 10], [26, -54, 18, 14, 17], [62, -30, 14, 26, 12], [64, 22, 16, 20, 9], [20, 58, 34, 14, 11], [-30, 60, 24, 14, 15], [-66, 14, 14, 28, 11]] as const)
    m.box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0, h, 'concreteDark', { ghost: true, tint: '#7f868b' });
  for (const [x, z, r, h] of [[46, -58, 1.6, 34], [51, -60, 1.6, 30], [-48, 62, 1.4, 28]] as const)
    m.decor.push({ shape: 'cylinder', mat: 'concrete', tint: '#8b8580', x, y: h / 2, z, w: r, h, d: r });
  for (const [x, z] of [[-70, -22], [70, 48]] as const) m.decor.push({ shape: 'cylinder', mat: 'rust', tint: '#7e7f7b', x, y: 6, z, w: 7, h: 12, d: 7 });

  // --- Doors and vehicles ------------------------------------------------------------
  const doors: Props['doors'] = [];
  const door = (x: number, z: number, w: number, alongX: boolean, y = 0, h = 2.2): void => {
    const a = w / 2 - 0.02, t = 0.045;
    if (alongX) m.box(x - a, z - t, x + a, z + t, y, y + h, 'metal', { hidden: true }); else m.box(x - t, z - a, x + t, z + a, y, y + h, 'metal', { hidden: true });
    doors.push({ box: m.boxes[m.boxes.length - 1]!, alongX, x, y, z, w: a * 2, h });
  };
  door(22, -11, 1.6, true, 0, 2.3); door(11, -20, 1.3, false, 0, 2.3); door(14.5, -21.2, 1.3, true); door(18.6, -13.3, 1.3, false); door(11, -14.5, 1.3, false, 3.4, 2.3);
  door(-19.5, -10, 1.3, true, 0, 2.3); door(-36, -17, 1.3, false, 0, 2.3); door(-21, 12, 1.4, true); door(-35, 23, 1.4, false);
  const vehicles: Props['vehicles'] = [{ name: 'Ranger 4x4', x: 32, z: -4.6, alongX: true, tint: '#4d5742' }, { name: 'Courier Van', x: -20, z: 2.95, alongX: true, tint: '#6d7275' }, { name: 'Hatchback', x: 4.5, z: -22.3, alongX: false, tint: '#7a3b34' }];
  for (const v of vehicles) for (const [l, w, y0, y1] of [[2.1, 0.88, 0.3, 1.0], [1.15, 0.78, 1.0, 1.62]] as const) { const a = v.alongX ? l : w, b = v.alongX ? w : l; m.box(v.x - a, v.z - b, v.x + a, v.z + b, y0, y1, 'metal', { hidden: true }); }

  const wp = (...p: [number, number, number?][]) => p.map(([x, z, y]) => ({ x, z, y }));
  return {
    id: 'compound', name: 'NEXUS Training Grounds', bounds: { x0: -42, z0: -34, x1: 42, z1: 34 }, ground: 'gravel',
    boxes: m.boxes, decor: m.decor, lamps: m.lamps, trees: m.trees, grass: m.grass,
    labels: [{ x: -24.5, z: -19.5, text: 'WAREHOUSE' }, { x: 21.5, z: -20, text: 'ADMIN' }, { x: -26.5, z: 19.5, text: 'WORKSHOP' }, { x: 21, z: 18.6, text: 'YARD' }],
    props: {
      doors, vehicles, stashes: [{ x: -39.5, z: 26 }, { x: 39, z: -14 }, { x: -12.5, z: -28 }, { x: 39, z: 27 }],
      bases: [{ name: 'Alpha Camp', x: -5, z: 29, r: 9, owner: 'ALPHA' }, { name: 'Bravo Depot', x: 21.5, z: -20, r: 13, owner: 'BRAVO' }],
    },
    spawns: {
      player: { x: -3, z: 29, yaw: 0 },
      ALPHA: [{ x: -5, z: 31 }, { x: 0, z: 31.5 }, { x: -12, z: 25 }, { x: 4, z: 29 }, { x: -37, z: 29 }, { x: -12, z: 12 }],
      BRAVO: [{ x: -3, z: -31 }, { x: 5, z: -31 }, { x: 38, z: -31 }, { x: -11, z: -31 }, { x: 34, z: -12 }, { x: -39, z: -8 }],
    },
    waypoints: wp([-3, -2], [-38, -2], [38, -2], [-3, -30], [-3, 30], [-30, -12], [-20, -19], [-25, -25, 3.2], [-34, -25.5, 3.2], [21, -20], [14, -27], [28, -24], [14, -20, 3.4], [22, -12.6, 3.4], [28, -23, 3.4], [-31, 16], [-22, 21], [-32, 25], [15, 10.9], [24, 18.8], [31.5, 18], [12, 20], [36, 29], [26, 21.5], [-38, 30], [6, 4.8, 3.2], [38, 14], [6, 20], [-12, 9], [-39, 14], [9, -7]),
    posts: [{ x: 6, z: 4.6, y: 3.2, yaw: 0 }, { x: 22, z: -7.6, yaw: Math.PI }, { x: -22, z: -24.7, y: 3.2, yaw: Math.PI }, { x: 22, z: -12.2, y: 3.4, yaw: Math.PI }, { x: -10.4, z: 5.8, yaw: -0.8 }, { x: 31, z: 10.8, yaw: 1.5 }],
    sky: { top: '#2a3038', horizon: '#8d9297', fog: '#62686d', sun: '#f3e6d6', sunDir: [-0.62, 0.55, 0.5], sunPower: 1.9, ambient: 0.9, fogDensity: 0.0115 },
  };
}
