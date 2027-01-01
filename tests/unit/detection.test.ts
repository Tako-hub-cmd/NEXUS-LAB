import { describe, expect, it } from 'vitest';
import { QUIZ, SCENARIOS } from '@/features/detection/scenarios';
import { buildStudio } from '@/sim/map/smallMaps';
import { computeTrack, hiddenTracking, ScenarioWorld } from '@/sim/world/ScenarioWorld';
import { StaticGrid } from '@/sim/map/StaticGrid';

const grid = new StaticGrid(buildStudio().boxes);

describe('scenario recordings', () => {
  for (const s of SCENARIOS) {
    it(`${s.id}: nobody walks through walls`, () => {
      const w = new ScenarioWorld(buildStudio());
      for (const c of Object.values(s.clips)) {
        w.load(c);
        for (let t = 0; t <= c.duration; t += 0.05) {
          w.seek(t);
          for (const b of w.bots) expect(grid.overlaps(b.pos.x - 0.2, 0.4, b.pos.z - 0.2, b.pos.x + 0.2, 1.7, b.pos.z + 0.2), `${c.id} ${b.name} t=${t.toFixed(2)} ${b.pos.x.toFixed(1)},${b.pos.z.toFixed(1)}`).toBe(false);
        }
      }
    });
    it(`${s.id}: the demonstration differs measurably from ordinary play`, () => {
      const a = hiddenTracking(computeTrack(s.clips.assisted, grid)), l = hiddenTracking(computeTrack(s.clips.legit, grid));
      expect(a.seconds, JSON.stringify({ a, l })).toBeGreaterThan(l.seconds + (s.id === 'radar' ? 0.3 : 1.2));
    });
  }
  it('reaction: the turn is finished while the opponent is still hidden, and the mark matches the first contact', () => {
    const c = SCENARIOS.find((s) => s.id === 'reaction')!.clips.assisted, t = computeTrack(c, grid), seen = t.los.findIndex(Boolean) / t.rate, on = t.error.findIndex((e) => e < 4) / t.rate;
    expect(on).toBeLessThan(seen - 1.2);
    expect(Math.abs(c.marks[1]!.t - seen)).toBeLessThan(0.3);
  });
  it('has at least five scenarios and all three verdicts in the quiz', () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(QUIZ.map((q) => q.answer)).size).toBe(3);
  });
});
