import { useCallback } from 'react';
import { Crosshair, Eye, Gamepad2, House, type LucideIcon, Play, Radar, ScrollText, Settings as SettingsIcon, Shield, Users } from 'lucide-react';
import { engine } from '@/engine/Engine';
import { rgba } from '@/overlay/esp';
import { drawRadar } from '@/overlay/radar';
import type { Section } from '@/store/app';
import { useApp } from '@/store/app';
import { getSettings } from '@/store/settings';
import { LiveCanvas, type Paint } from '@/ui/views';

export const NAV: { id: Section; label: string; icon: LucideIcon; hint: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: House, hint: 'Overview and quick controls' },
  { id: 'live', label: 'Live Simulation', icon: Play, hint: 'Play the 3D simulation' },
  { id: 'visuals', label: 'Visuals', icon: Eye, hint: 'ESP and visual aids' },
  { id: 'radar', label: 'Radar', icon: Radar, hint: 'Top-down tactical view' },
  { id: 'aim', label: 'Aim Lab', icon: Crosshair, hint: 'Aim, trigger and recoil demos' },
  { id: 'players', label: 'Players', icon: Users, hint: 'Entity list and bot management' },
  { id: 'configs', label: 'Config Manager', icon: ScrollText, hint: 'Save, load and share profiles' },
  { id: 'detection', label: 'Detection Lab', icon: Shield, hint: 'Learn to read suspicious behaviour' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, hint: 'Interface, controls and performance' },
];
export const GameIcon = Gamepad2;

export function RadarCanvas({ round, className }: { round?: boolean; className?: string }) {
  const paint = useCallback<Paint>((c, w, h, world, time) => {
    const s = getSettings();
    drawRadar(c, w, h, world, s.radar, s.visuals, { selectedId: useApp.getState().selectedId, time, accent: s.interface.accent, round, compass: round, lists: s });
  }, [round]);
  return <LiveCanvas paint={paint} className={className} label="Radar" />;
}

/** Scope view of the aim settings: FOV circle, body region and the real offset of the current target. */
export function AimScope({ className }: { className?: string }) {
  const paint = useCallback<Paint>((c, w, h, world) => {
    const { aim, interface: ui } = getSettings(), a = aim.assist, cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 3, acc = ui.accent, on = a.enabled;
    c.clearRect(0, 0, w, h);
    c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.clip();
    const g = c.createLinearGradient(0, cy - R, 0, cy + R); g.addColorStop(0, '#0b0e13'); g.addColorStop(1, '#2a3040'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    // Target figure, seen through the sight
    const u = R / 100, aimY = { head: -38, upper: -12, torso: 8 }[a.region] * u, body = (): void => {
      const y = cy, x = cx;
      c.beginPath(); c.ellipse(x, y - 38 * u, 9.5 * u, 11.5 * u, 0, 0, 7); c.fill();
      c.beginPath(); c.roundRect(x - 5 * u, y - 30 * u, 10 * u, 9 * u, 2 * u); c.fill();
      c.beginPath(); c.moveTo(x - 9 * u, y - 23 * u); c.quadraticCurveTo(x - 26 * u, y - 22 * u, x - 26 * u, y - 8 * u); c.lineTo(x - 28 * u, y + 30 * u); c.lineTo(x - 20 * u, y + 31 * u); c.lineTo(x - 17 * u, y); c.lineTo(x - 15 * u, y + 30 * u);
      c.lineTo(x - 16 * u, y + 100 * u); c.lineTo(x - 3 * u, y + 100 * u); c.lineTo(x, y + 42 * u); c.lineTo(x + 3 * u, y + 100 * u); c.lineTo(x + 16 * u, y + 100 * u); c.lineTo(x + 15 * u, y + 30 * u);
      c.lineTo(x + 17 * u, y); c.lineTo(x + 20 * u, y + 31 * u); c.lineTo(x + 28 * u, y + 30 * u); c.lineTo(x + 26 * u, y - 8 * u); c.quadraticCurveTo(x + 26 * u, y - 22 * u, x + 9 * u, y - 23 * u); c.closePath(); c.fill();
    };
    c.shadowColor = 'rgba(150,175,205,.5)'; c.shadowBlur = 14; const bg = c.createLinearGradient(0, cy - 50 * u, 0, cy + 95 * u); bg.addColorStop(0, 'rgba(120,136,156,.5)'); bg.addColorStop(1, 'rgba(62,72,88,.55)'); c.fillStyle = bg; body(); c.shadowBlur = 0;
    c.strokeStyle = 'rgba(190,205,222,.14)'; c.lineWidth = 1;
    for (const r of [0.33, 0.66, 0.93]) { c.beginPath(); c.arc(cx, cy, R * r, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx, h); c.moveTo(0, cy); c.lineTo(w, cy); c.stroke();
    for (let i = -9; i <= 9; i++) { const t = i % 3 ? 2 : 4; c.beginPath(); c.moveTo(cx + i * R * 0.1, cy - t); c.lineTo(cx + i * R * 0.1, cy + t); c.moveTo(cx - t, cy + i * R * 0.1); c.lineTo(cx + t, cy + i * R * 0.1); c.stroke(); }
    const fov = R * (0.12 + 0.82 * (a.fov / 30)), y = cy + aimY;
    c.fillStyle = on ? rgba(acc, 0.07) : 'rgba(255,255,255,.02)'; c.beginPath(); c.arc(cx, y, fov, 0, 7); c.fill();
    c.strokeStyle = on ? rgba(acc, 0.95) : 'rgba(200,210,222,.4)'; c.lineWidth = 1.5; c.setLineDash(on ? [] : [4, 5]); c.beginPath(); c.arc(cx, y, fov, 0, 7); c.stroke(); c.setLineDash([]);
    if (on) { c.shadowColor = acc; c.shadowBlur = 12; c.fillStyle = acc; c.beginPath(); c.arc(cx, y, 3.6, 0, 7); c.fill(); c.shadowBlur = 0; }
    const s = world.aim;
    if (on && s?.targetId && s.error < 30) {
      const d = R * 0.82 * (s.error / 30) + R * 0.02;
      c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.beginPath(); c.arc(cx + d, y, 5, 0, 7); c.stroke();
    }
    c.restore();
    c.strokeStyle = 'rgba(178,194,212,.4)'; c.lineWidth = 1.4; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
    for (let i = 0; i < 60; i++) { const t = (i * Math.PI) / 30, l = i % 5 ? 3 : 7; c.strokeStyle = i % 15 ? 'rgba(178,194,212,.28)' : rgba(acc, 0.9); c.beginPath(); c.moveTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R); c.lineTo(cx + Math.cos(t) * (R - l), cy + Math.sin(t) * (R - l)); c.stroke(); }
  }, []);
  return <LiveCanvas paint={paint} className={className} label="Aim assist field of view" />;
}

/** Real frame times of the last frames. */
export function FrameGraph({ className, fill = true }: { className?: string; fill?: boolean }) {
  const paint = useCallback<Paint>((c, w, h) => {
    const d = engine.history, n = d.length, acc = getSettings().interface.accent;
    let max = 20;
    for (const v of d) max = Math.max(max, v);
    max = Math.min(max, 120);
    c.clearRect(0, 0, w, h);
    c.beginPath();
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * w, a = (d[Math.max(0, i - 1)]! + d[i]! * 2 + d[Math.min(n - 1, i + 1)]!) / 4, y = h - 3 - Math.min(1, a / max) * (h - 8); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.strokeStyle = acc; c.lineWidth = 1.5; c.lineJoin = 'round'; c.shadowColor = acc; c.shadowBlur = 8; c.stroke(); c.shadowBlur = 0;
    if (fill) { c.lineTo(w, h); c.lineTo(0, h); c.closePath(); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, rgba(acc, 0.3)); g.addColorStop(1, rgba(acc, 0)); c.fillStyle = g; c.fill(); }
  }, [fill]);
  return <LiveCanvas paint={paint} className={className} label="Frame time history" />;
}
