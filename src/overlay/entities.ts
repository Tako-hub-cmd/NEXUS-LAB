import type { Settings } from '@/core/settings';
import { stackValue, totalValue, type Entity, type EntityKind, type ItemCategory } from '@/sim/world/entities';
import type { World } from '@/sim/world/World';
import { rgba, text } from './esp';
import type { Projector, Screen } from './project';

export const KIND_COLOR: Record<EntityKind, string> = { infected: '#E57A48', animal: '#C9B458', vehicle: '#5FB8C9', container: '#9B7BE0', item: '#D5DCE4', door: '#8794A3', stash: '#E8B34B', base: '#5299D8' };
export const CAT_COLOR: Record<ItemCategory, string> = { weapons: '#E5484D', ammo: '#E8B34B', medical: '#48C78E', food: '#C98F5A', tools: '#8FA6BD', valuables: '#B98BEB' };
const SWITCH: Record<EntityKind, keyof Settings['entities']> = { infected: 'infected', animal: 'animals', vehicle: 'vehicles', container: 'containers', item: 'items', door: 'doors', stash: 'stashes', base: 'bases' };

type Lists = Pick<Settings, 'entities' | 'loot'>;
export const lootPasses = (i: { def: { cat: ItemCategory; value: number }; qty: number }, l: Settings['loot']): boolean => l[i.def.cat] && i.def.value * i.qty >= l.minValue;

/** Filters shared by overlay, radar and lists. */
export function entityPasses(e: Entity, s: Lists): boolean {
  if (!e.replicated || !s.entities[SWITCH[e.kind]] || (e.kind !== 'base' && e.distance > s.entities.maxDistance) || e.life?.alive === false) return false;
  if (e.item) return lootPasses(e.item, s.loot);
  return true;
}
export const entityColor = (e: Entity): string => e.item ? CAT_COLOR[e.item.def.cat] : e.kind === 'base' ? (e.owner === 'ALPHA' ? '#5299D8' : '#E5484D') : KIND_COLOR[e.kind];

export function drawEntities(c: CanvasRenderingContext2D, p: Projector, w: World, s: Lists, k: number): void {
  const o = s.entities, a: Screen = { x: 0, y: 0, depth: 0 }, b: Screen = { x: 0, y: 0, depth: 0 }, size = o.textSize * k;
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  for (const e of w.entities.list.filter((x) => entityPasses(x, s)).sort((x, y) => y.distance - x.distance)) {
    p.point({ x: e.pos.x, y: e.pos.y + e.height, z: e.pos.z }, a); p.point(e.pos, b);
    if (a.depth < 0.4 || b.depth < 0.4 || a.x < -60 || a.x > p.w + 60 || a.y > p.h + 40 || b.y < -40) continue;
    const col = entityColor(e), h = b.y - a.y;
    c.globalAlpha = (e.los ? 1 : 0.72) * (e.open && e.kind !== 'door' ? 0.45 : 1);
    if (e.life || e.kind === 'vehicle' || e.kind === 'door') {
      const bw = e.life ? h * (e.kind === 'animal' ? 1 : 0.5) : (e.radius * 2 * p.focal) / b.depth, l = Math.max(3, Math.min(bw, h) * 0.25), x = b.x - bw / 2;
      for (const [cs, lw] of [['rgba(0,0,0,.6)', 3], [col, 1.3]] as const) {
        c.strokeStyle = cs; c.lineWidth = lw * k; c.beginPath();
        for (const [px, py, sx, sy] of [[x, a.y, 1, 1], [x + bw, a.y, -1, 1], [x, b.y, 1, -1], [x + bw, b.y, -1, -1]] as const) { c.moveTo(px + l * sx, py); c.lineTo(px, py); c.lineTo(px, py + l * sy); }
        c.stroke();
      }
    } else {
      const y = e.kind === 'base' ? a.y : b.y, r = (e.kind === 'item' ? 3 : 4.5) * k;
      c.fillStyle = 'rgba(0,0,0,.65)'; c.beginPath(); c.moveTo(b.x, y - r - 1.5); c.lineTo(b.x + r + 1.5, y); c.lineTo(b.x, y + r + 1.5); c.lineTo(b.x - r - 1.5, y); c.fill();
      c.fillStyle = col; c.beginPath(); c.moveTo(b.x, y - r); c.lineTo(b.x + r, y); c.lineTo(b.x, y + r); c.lineTo(b.x - r, y); c.fill();
    }
    let y = (e.life || e.kind === 'vehicle' || e.kind === 'door' || e.kind === 'base' ? a.y : b.y - 6 * k) - 5 * k;
    const sub = [`${Math.round(e.distance)}m`, e.item && o.value && `${stackValue(e.item)} cr`, e.life && `${e.life.health} HP`, e.kind === 'door' && (e.open ? 'open' : 'closed')].filter(Boolean).join('  ');
    text(c, sub, b.x, y, size * 0.9, rgba(col, 0.95), true, 500); y -= size * 1.15;
    text(c, e.item && e.item.qty > 1 ? `${e.name} x${e.item.qty}` : e.name, b.x, y, size, '#F2F5F8', true, 650);
    if (o.contents && e.contents && e.distance < 30) {
      y = b.y + size * 1.2;
      const items = e.contents.filter((i) => lootPasses(i, s.loot));
      if (e.open) text(c, 'Empty', b.x, y, size * 0.9, '#8794A3', true, 500);
      for (const i of items) { text(c, `${i.def.name}${i.qty > 1 ? ` x${i.qty}` : ''}`, b.x, y, size * 0.9, CAT_COLOR[i.def.cat], true, 550); y += size * 1.1; }
      if (items.length > 1 && o.value) text(c, `${totalValue(items)} cr`, b.x, y, size * 0.9, '#E8B34B', true, 650);
    }
    c.globalAlpha = 1;
  }
}

/** Spectator marker. The spectator has no body, only replicated coordinates give them away. */
export function drawAdmin(c: CanvasRenderingContext2D, p: Projector, w: World, k: number): void {
  if (!w.admin.active) return;
  const q = p.point(w.admin.pos);
  if (q.depth < 0.5) return;
  const r = 9 * k, col = '#E8B34B';
  c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3.4 * k; c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.stroke();
  c.strokeStyle = col; c.lineWidth = 1.6 * k; c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.moveTo(q.x - 3 * k, q.y); c.lineTo(q.x + 3 * k, q.y); c.moveTo(q.x, q.y - 3 * k); c.lineTo(q.x, q.y + 3 * k); c.stroke();
  c.textAlign = 'center'; text(c, `${w.admin.name} [Admin]`, q.x, q.y - r - 17 * k, 11.5 * k, col, true, 700); text(c, `${Math.round(w.admin.distance)}m  spectating`, q.x, q.y - r - 5 * k, 10 * k, '#E5EAF0', true, 500);
}

/** Silent-aim cone and the target of the last redirected shot. */
export function drawSilent(c: CanvasRenderingContext2D, p: Projector, w: World, a: Settings['aim'], accent: string): void {
  const cx = p.w / 2, cy = p.h / 2;
  if (!a.silent.enabled) return;
  c.strokeStyle = 'rgba(232,179,75,.75)'; c.lineWidth = 1.2; c.setLineDash([5, 5]); c.beginPath(); c.arc(cx, cy, Math.tan((a.silent.fov * Math.PI) / 180) * p.focal, 0, 7); c.stroke(); c.setLineDash([]);
  const b = w.aim.silentId ? w.bot(w.aim.silentId) : null;
  if (!b?.alive) return;
  const q = p.point(b.rig.joints.head);
  if (q.depth < 0.2) return;
  c.strokeStyle = accent; c.lineWidth = 1.6; c.beginPath(); for (const s of [0, 1, 2, 3]) { const t = s * Math.PI / 2 + 0.4; c.moveTo(q.x + Math.cos(t) * 11, q.y + Math.sin(t) * 11); c.arc(q.x, q.y, 11, t, t + 0.75); } c.stroke();
}
