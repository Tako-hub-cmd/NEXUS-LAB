import type { AimSettings, Visuals } from '@/core/settings';
import { DEG, clamp } from '@/sim/math';
import { SKELETON_LINES } from '@/sim/Rig';
import type { Bot } from '@/sim/world/Bot';
import { TEAM_NAMES, type SimWorld, type Team } from '@/sim/world/types';
import type { Projector, Screen } from './project';

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Applies the player filters; also used by radar and silhouettes. */
export function passes(b: Bot, v: Visuals, team: Team): boolean {
  if (!b.replicated || (!b.alive && !v.showDead)) return false;
  if (!v.showNpcs && b.behavior === 'passive') return false;
  if (v.team !== 'all' && (b.team === team) !== (v.team === 'friendlies')) return false;
  return b.vis.distance <= v.maxDistance && !(v.visibleOnly && b.vis.state !== 'visible');
}

export const baseColor = (b: Bot, v: Visuals, team: Team): string =>
  b.team === team ? v.friendlyColor : b.vis.los ? v.visibleColor : v.hiddenColor;

const FONT = "'Inter Variable',Inter,sans-serif";

export function text(c: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, color: string, outline: boolean, weight = 600): void {
  c.font = `${weight} ${size}px ${FONT}`;
  if (outline) { c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineWidth = Math.max(2, size * 0.24); c.lineJoin = 'round'; c.strokeText(t, x, y); }
  c.fillStyle = color;
  c.fillText(t, x, y);
}

export function drawBox(c: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, s: Visuals['box'], color: string): void {
  const a = s.opacity / 100, x = Math.round(r.x) + 0.5, y = Math.round(r.y) + 0.5, w = Math.round(r.w), h = Math.round(r.h), t = s.thickness;
  if (s.style === 'filled') {
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, rgba(color, (s.fillOpacity / 100) * 0.35)); g.addColorStop(1, rgba(color, s.fillOpacity / 100));
    c.fillStyle = g; c.fillRect(x, y, w, h);
  }
  const path = (): void => {
    c.beginPath();
    if (s.style !== 'corner') { c.rect(x, y, w, h); return; }
    const l = clamp(Math.min(w, h) * 0.3, 4, 26);
    for (const [px, py, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]] as const) { c.moveTo(px + l * sx, py); c.lineTo(px, py); c.lineTo(px, py + l * sy); }
  };
  c.lineJoin = 'miter'; c.lineCap = 'square';
  c.strokeStyle = `rgba(0,0,0,${0.6 * a})`; c.lineWidth = t + (s.style === 'outlined' ? 3 : 1.6); path(); c.stroke();
  c.strokeStyle = rgba(color, a); c.lineWidth = t; path(); c.stroke();
}

interface EspOptions { selectedId: string | null; time: number; /** Interface scale for previews. */ k?: number }

export function drawEsp(c: CanvasRenderingContext2D, p: Projector, w: SimWorld, v: Visuals, o: EspOptions): void {
  const k = o.k ?? 1, team = w.viewerTeam;
  const list = w.bots.filter((b) => b.id !== w.viewerId && (v.enabled ? passes(b, v, team) : false) || b.id === o.selectedId && b.id !== w.viewerId).sort((a, b) => b.vis.distance - a.vis.distance);
  const s: Screen = { x: 0, y: 0, depth: 0 };
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  for (const b of list) {
    const color = baseColor(b, v, team), box = p.box(b), selected = b.id === o.selectedId;
    const shown = v.enabled && passes(b, v, team);
    if (!box || box.x > p.w || box.y > p.h || box.x + box.w < 0 || box.y + box.h < 0) {
      if (shown && v.visibility.offscreen && b.alive) offscreen(c, p, b, color, v, k);
      continue;
    }
    const fade = b.alive ? 1 : 0.45, cx = box.x + box.w / 2;
    c.globalAlpha = fade;
    if (selected) {
      const m = 7 + Math.sin(o.time * 5) * 2;
      drawBox(c, { x: box.x - m, y: box.y - m, w: box.w + m * 2, h: box.h + m * 2 }, { ...v.box, style: 'corner', thickness: 1.5, opacity: 90 }, '#FFFFFF');
    }
    if (!shown) { c.globalAlpha = 1; continue; }
    if (v.visibility.snaplines) {
      c.strokeStyle = rgba(color, 0.55); c.lineWidth = v.lineThickness * 0.7 * k; c.beginPath(); c.moveTo(p.w / 2, p.h); c.lineTo(cx, box.y + box.h); c.stroke();
    }
    if (v.box.enabled) drawBox(c, box, { ...v.box, thickness: v.box.thickness * k }, b.team === team ? v.friendlyColor : v.box.visibilityColor ? color : v.box.color);
    if (v.skeleton.enabled) {
      const sc = v.skeleton.visibilityColor ? color : v.skeleton.color;
      c.lineCap = 'round';
      for (const [col, lw] of [['rgba(0,0,0,.55)', v.lineThickness + 1.6], [rgba(sc, 0.95), v.lineThickness]] as const) {
        c.strokeStyle = col; c.lineWidth = lw * k; c.beginPath();
        for (const [a, d] of SKELETON_LINES) { p.point(b.rig.joints[a], s); c.moveTo(s.x, s.y); p.point(b.rig.joints[d], s); c.lineTo(s.x, s.y); }
        c.stroke();
      }
      if (v.skeleton.joints) { c.fillStyle = sc; for (const j of Object.values(b.rig.joints)) { p.point(j, s); c.beginPath(); c.arc(s.x, s.y, 1.9 * k, 0, 7); c.fill(); } }
    }
    if (v.name.healthBar && b.alive) {
      const bw = 3 * k, x = Math.round(box.x - bw - 4 * k), h = Math.round(box.h), f = b.health / 100;
      c.fillStyle = 'rgba(0,0,0,.72)'; c.fillRect(x - 1, Math.round(box.y) - 1, bw + 2, h + 2);
      c.fillStyle = f > 0.6 ? '#48C78E' : f > 0.3 ? '#E8B34B' : '#E5484D'; c.fillRect(x, Math.round(box.y) + h * (1 - f), bw, h * f);
    }
    // Labels above the box, name first, distance directly above the head.
    let y = box.y - 6 * k;
    if (v.distance.enabled && b.vis.distance <= v.distance.maxDistance) {
      text(c, `${b.vis.distance.toFixed(v.distance.decimals)}m`, cx, y, v.distance.textSize * k, v.distance.color, v.textOutline, 500);
      y -= (v.distance.textSize + 3) * k;
    }
    if (v.name.enabled) {
      const t = [v.name.showTeam && `[${TEAM_NAMES[b.team]}]`, v.name.showName && b.name, v.name.showHealth && `${b.health} HP`].filter(Boolean).join(' ');
      if (t) text(c, t, cx, y, v.textSize * k, '#F2F5F8', v.textOutline, 650);
    }
    if (v.visibility.indicator && b.alive) {
      c.fillStyle = color; c.beginPath(); c.arc(cx, box.y + box.h + 7 * k, 2.4 * k, 0, 7); c.fill();
    }
    if (v.weapon && b.alive) text(c, b.weapon, cx, box.y + box.h + (v.visibility.indicator ? 21 : 13) * k, v.textSize * 0.9 * k, '#C3CCD6', v.textOutline, 500);
    c.globalAlpha = 1;
  }
}

/** Arrow on a ring around the crosshair pointing to a player outside the view. */
function offscreen(c: CanvasRenderingContext2D, p: Projector, b: Bot, color: string, v: Visuals, k: number): void {
  // Bearing on a ring: top is ahead, bottom is behind the viewer.
  const a = p.bearing(b.pos) - Math.PI / 2, x = p.w / 2 + Math.cos(a) * p.h * 0.58, y = p.h / 2 + Math.sin(a) * p.h * 0.38;
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = rgba(color, 0.9); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(8 * k, 0); c.lineTo(-5 * k, -5.5 * k); c.lineTo(-2 * k, 0); c.lineTo(-5 * k, 5.5 * k); c.closePath(); c.fill(); c.stroke(); c.restore();
  if (v.distance.enabled) text(c, `${Math.round(b.vis.distance)}m`, x - Math.cos(a) * 17 * k, y - Math.sin(a) * 15 * k + 3, 10 * k, rgba('#E5EAF0', 0.85), v.textOutline, 500);
}

export function drawCrosshair(c: CanvasRenderingContext2D, w: number, h: number, s: Visuals['crosshair'], spread: number, k = 1): void {
  const x = Math.round(w / 2), y = Math.round(h / 2), g = (s.gap + spread) * k, l = s.size * k;
  for (const [col, lw, e] of [['rgba(0,0,0,.6)', 3.2, 0.8], [s.color, 1.5, 0]] as const) {
    c.strokeStyle = col; c.lineWidth = lw * k; c.lineCap = 'butt'; c.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { c.moveTo(x + dx * (g - e), y + dy * (g - e)); c.lineTo(x + dx * (g + l + e), y + dy * (g + l + e)); }
    c.stroke();
    if (s.dot) { c.fillStyle = col; c.beginPath(); c.arc(x, y, (lw / 2 + 0.3) * k, 0, 7); c.fill(); }
  }
}

/** FOV circle, target marker and trigger state. */
export function drawAim(c: CanvasRenderingContext2D, p: Projector, w: SimWorld, a: AimSettings, accent: string): void {
  const s = w.aim;
  if (!s) return;
  const cx = p.w / 2, cy = p.h / 2;
  if (a.assist.enabled && a.assist.showFov) {
    const r = Math.tan(a.assist.fov * DEG) * p.focal;
    c.strokeStyle = s.active ? rgba(accent, 0.95) : 'rgba(229,234,240,.5)'; c.lineWidth = 1.3; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke();
  }
  if (a.assist.enabled && a.assist.highlight && s.targetId) {
    const q = p.point(s.point);
    if (q.depth > 0) {
      c.strokeStyle = accent; c.lineWidth = 1.5; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(q.x, q.y); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.arc(q.x, q.y, 6, 0, 7); c.stroke(); c.fillStyle = accent; c.beginPath(); c.arc(q.x, q.y, 2, 0, 7); c.fill();
    }
  }
  if (a.trigger.enabled) {
    const t = s.trigger;
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.arc(cx, cy, 20, 0, 7); c.stroke();
    if (t.targetId) { c.strokeStyle = t.state === 'fired' ? accent : '#E8B34B'; c.beginPath(); c.arc(cx, cy, 20, -Math.PI / 2, -Math.PI / 2 + t.progress * 2 * Math.PI); c.stroke(); }
  }
}
