import type { RadarSettings, Settings, Visuals } from '@/core/settings';
import { clamp } from '@/sim/math';
import type { MapDef } from '@/sim/map/types';
import type { SimWorld } from '@/sim/world/types';
import { World } from '@/sim/world/World';
import { entityColor, entityPasses } from './entities';
import { baseColor, rgba } from './esp';

const plans = new WeakMap<MapDef, HTMLCanvasElement>();
const PPM = 8;

/** Floor plan rendered once from the real collision boxes. */
export function plan(m: MapDef): HTMLCanvasElement {
  let c = plans.get(m);
  if (c) return c;
  c = document.createElement('canvas');
  const { x0, z0, x1, z1 } = m.bounds;
  c.width = (x1 - x0) * PPM; c.height = (z1 - z0) * PPM;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(120,136,152,.05)'; g.fillRect(0, 0, c.width, c.height);
  for (const b of [...m.boxes].sort((a, d) => a.y1 - d.y1)) {
    if (b.ghost || b.hidden || b.x1 - b.x0 > 80) continue;
    const h = b.y1 - b.y0, floor = h < 0.5;
    if (b.y1 < 0.3 || (floor && b.y0 > 2)) continue;
    g.fillStyle = b.porous ? 'rgba(140,155,170,.28)' : b.y0 > 2.2 ? 'rgba(130,146,162,.10)' : h > 2 ? 'rgba(168,184,200,.55)' : 'rgba(140,155,170,.3)';
    g.fillRect((b.x0 - x0) * PPM, (b.z0 - z0) * PPM, Math.max(1, (b.x1 - b.x0) * PPM), Math.max(1, (b.z1 - b.z0) * PPM));
  }
  plans.set(m, c);
  return c;
}

export interface RadarOptions { selectedId: string | null; time: number; accent: string; round?: boolean; compass?: boolean; lists?: Pick<Settings, 'entities' | 'loot'> }

/** Top-down view from real coordinates. The local player is always in the centre. */
export function drawRadar(c: CanvasRenderingContext2D, w: number, h: number, world: SimWorld, r: RadarSettings, v: Visuals, o: RadarOptions): void {
  const pad = o.compass ? 15 : 0, cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - pad - 1, me = world.viewer;
  const view = r.range / r.zoom, k = R / view, rot = r.rotate ? me.yaw : 0, sin = Math.sin(rot), cos = Math.cos(rot);
  c.clearRect(0, 0, w, h);
  c.save();
  c.beginPath(); if (o.round) c.arc(cx, cy, R, 0, 7); else c.rect(0, 0, w, h); c.clip();
  c.fillStyle = `rgba(10,13,17,${r.opacity / 100})`; c.fillRect(0, 0, w, h);
  const bg = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) / 2); bg.addColorStop(0, 'rgba(120,140,160,.10)'); bg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = bg; c.fillRect(0, 0, w, h);
  if (r.map) {
    const b = world.map.bounds;
    c.save(); c.translate(cx, cy); c.rotate(rot); c.scale(k, k); c.translate(-me.pos.x, -me.pos.z);
    c.drawImage(plan(world.map), b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
    c.strokeStyle = 'rgba(160,175,190,.35)'; c.lineWidth = 1.2 / k; c.strokeRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
    c.restore();
  }
  if (r.grid) {
    c.strokeStyle = 'rgba(160,178,196,.13)'; c.lineWidth = 1;
    const max = Math.hypot(w, h) / 2;
    for (let i = 1; (i * R) / 3 <= (o.round ? R : max); i++) { c.beginPath(); c.arc(cx, cy, (i * R) / 3, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx, h); c.moveTo(0, cy); c.lineTo(w, cy); c.stroke();
  }
  // Sweep
  const sweep = c.createConicGradient(o.time * 1.6, cx, cy); sweep.addColorStop(0, rgba(o.accent, 0)); sweep.addColorStop(0.86, rgba(o.accent, 0)); sweep.addColorStop(1, rgba(o.accent, 0.13)); c.fillStyle = sweep; c.fillRect(0, 0, w, h);
  const head = -Math.PI / 2 - (r.rotate ? 0 : me.yaw);
  if (r.viewCone) {
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R * 0.8); g.addColorStop(0, 'rgba(229,234,240,.22)'); g.addColorStop(1, 'rgba(229,234,240,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R * 0.8, head - 0.78, head + 0.78); c.fill();
  }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (o.lists?.entities.enabled && o.lists.entities.radar && world instanceof World) for (const e of world.entities.list) {
    if (!entityPasses(e, o.lists)) continue;
    const dx = e.pos.x - me.pos.x, dz = e.pos.z - me.pos.z, x = cx + (dx * cos - dz * sin) * k, y = cy + (dx * sin + dz * cos) * k, s = e.kind === 'item' || e.kind === 'door' ? 1.9 : 3;
    c.fillStyle = entityColor(e);
    if (e.kind === 'base') { c.globalAlpha = 0.16; c.beginPath(); c.arc(x, y, e.radius * k, 0, 7); c.fill(); c.globalAlpha = 1; c.strokeStyle = c.fillStyle; c.lineWidth = 1; c.setLineDash([3, 3]); c.stroke(); c.setLineDash([]); }
    else if (e.life) { c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
    else { c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.fill(); }
  }
  for (const b of world.bots) {
    if (b.id === world.viewerId || !b.alive || !b.replicated || (b.team === world.viewerTeam && !r.friendlies)) continue;
    const dx = b.pos.x - me.pos.x, dz = b.pos.z - me.pos.z;
    let x = (dx * cos - dz * sin) * k, y = (dx * sin + dz * cos) * k, out = false;
    const lim = o.round ? R - 7 : Math.min(w, h) / 2 - 8, d = o.round ? Math.hypot(x, y) : Math.max(Math.abs(x) * (h / Math.max(w, h)), Math.abs(y) * (w / Math.max(w, h)));
    if (d > lim) { if (!r.edgeClamp) continue; out = true; x *= lim / d; y *= lim / d; }
    x += cx; y += cy;
    const col = baseColor(b, v, world.viewerTeam), yaw = -(b.yaw - rot);
    c.save(); c.translate(x, y);
    if (b.id === o.selectedId) { c.strokeStyle = '#fff'; c.lineWidth = 1.3; c.beginPath(); c.arc(0, 0, 8 + Math.sin(o.time * 5), 0, 7); c.stroke(); }
    c.globalAlpha = out ? 0.5 : 1;
    c.shadowColor = rgba(col, 0.8); c.shadowBlur = 6; c.fillStyle = col;
    if (r.direction && !out) { c.rotate(yaw); c.beginPath(); c.moveTo(0, -6.5); c.lineTo(4.6, 4.5); c.lineTo(0, 2.4); c.lineTo(-4.6, 4.5); c.closePath(); c.fill(); }
    else { c.beginPath(); c.arc(0, 0, out ? 2.6 : 3.6, 0, 7); c.fill(); }
    c.restore();
    if (r.labels && !out) { c.font = "500 9.5px 'Inter Variable',sans-serif"; c.fillStyle = 'rgba(0,0,0,.7)'; c.fillText(b.name, x + 0.8, y + 14.8); c.fillStyle = '#D5DCE4'; c.fillText(b.name, x, y + 14); }
  }
  c.fillStyle = '#fff'; c.save(); c.translate(cx, cy); c.rotate(head + Math.PI / 2); c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath(); c.fill(); c.restore();
  c.restore();
  if (o.round) { c.strokeStyle = 'rgba(170,186,202,.35)'; c.lineWidth = 1.3; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke(); }
  if (o.compass) {
    c.font = "700 11px 'Inter Variable',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle';
    (['N', 'E', 'S', 'W'] as const).forEach((t, i) => { const a = (i * Math.PI) / 2 - Math.PI / 2 + rot; c.fillStyle = t === 'N' ? '#fff' : '#9BA6B2'; c.fillText(t, clamp(cx + Math.cos(a) * (R + 9), 6, w - 6), cy + Math.sin(a) * (R + 9) + 0.5); });
  }
}
