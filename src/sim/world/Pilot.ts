import type { AimSettings } from '@/core/settings';
import { clamp } from '../math';
import { aimPoint, angleTo } from './aim';
import type { V3 } from './types';
import type { World } from './World';

export interface PilotResult { samples: number[]; mean: number; onTarget: number }
export const PILOT_SECONDS = 6;
const RATE = 30;
const DELAY = 0.2;

/**
 * Modelled human hand for the manual/assisted comparison: it sees the target
 * with a 200 ms delay and corrects with limited gain and tremor. Both runs use
 * the same target motion and the same hand; only the assist differs.
 */
export class Pilot {
  phase: 'manual' | 'assisted' | 'done' = 'manual';
  t = 0;
  readonly results: { manual: PilotResult; assisted: PilotResult } = {
    manual: { samples: [], mean: 0, onTarget: 0 }, assisted: { samples: [], mean: 0, onTarget: 0 },
  };
  private history: { t: number; yaw: number; pitch: number }[] = [];
  private readonly point: V3 = { x: 0, y: 0, z: 0 };

  constructor(readonly targetId: string, world: World) { this.begin(world); }

  private begin(w: World): void {
    this.t = 0;
    this.history = [];
    w.targetClock = 20;
    w.player.yaw = 0.06;
    w.player.pitch = 0.02;
    w.player.weapon.refill();
  }

  assist(cfg: AimSettings['assist']): AimSettings['assist'] {
    return { ...cfg, enabled: this.phase === 'assisted', activation: 'always' };
  }

  step(w: World, dt: number): void {
    const b = w.bot(this.targetId);
    if (!b || this.phase === 'done') {
      this.phase = 'done';
      w.pilot = null;
      return;
    }
    const p = w.player;
    const a = angleTo(p.eye, p.yaw, p.pitch, aimPoint(b, w.aimSettings.assist.region, this.point));
    this.t += dt;
    this.history.push({ t: this.t, yaw: p.yaw + a.dy, pitch: p.pitch + a.dp });
    while (this.history.length > 1 && this.history[1]!.t <= this.t - DELAY) this.history.shift();
    const seen = this.history[0]!;
    const tremor = (f: number, o: number): number => (Math.sin(this.t * f + o) + 0.6 * Math.sin(this.t * f * 2.3 + o * 3)) * 0.0016;
    const gain = clamp(4.2 * dt, 0, 1);
    p.yaw += (seen.yaw - p.yaw) * gain + tremor(7.1, 1);
    p.pitch += (seen.pitch - p.pitch) * gain + tremor(5.7, 2);

    const res = this.results[this.phase];
    if (res.samples.length < this.t * RATE) res.samples.push(a.deg);
    if (this.t >= PILOT_SECONDS) {
      // The first half second is target acquisition, not tracking.
      const s = res.samples.slice(RATE / 2);
      res.mean = s.reduce((x, y) => x + y, 0) / s.length;
      res.onTarget = s.filter((d) => d < 0.6).length / s.length;
      if (this.phase === 'manual') { this.phase = 'assisted'; this.begin(w); } else { this.phase = 'done'; w.pilot = null; }
    }
  }
}
