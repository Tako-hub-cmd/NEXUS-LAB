import type { Settings } from '@/core/settings';

/** Names of enabled gameplay features, longest first as usual for such lists. */
export function activeFeatures(s: Settings): string[] {
  const { aim: a, movement: m, interact: i, world: w } = s;
  const list: [boolean, string][] = [
    [s.entities.enabled, 'Entity ESP'], [a.assist.enabled, 'Aim Assist'], [a.silent.enabled, 'Silent Aim'], [a.trigger.enabled, 'Triggerbot'], [a.recoil.mode === 'compensated', `Recoil ${a.recoil.amount}%`], [a.recoil.noSpread, 'No Spread'], [a.recoil.noSway, 'No Sway'],
    [a.damage.multiplier > 1, `Damage ${a.damage.multiplier}x`], [a.damage.instantHit, 'Instant Hit'], [m.speed, `Speed ${m.speedFactor.toFixed(1)}x`], [m.noclip, 'Noclip'], [m.fly && !m.noclip, 'Fly'], [m.stamina, 'Infinite Stamina'], [m.climb, 'Fast Climb'], [m.noFall, 'No Fall Damage'],
    [i.extended, `Reach ${i.reach} m`], [i.throughWalls, 'Loot Through Walls'], [i.instant, 'Instant Actions'], [w.time !== 'server' || w.weather !== 'server', 'Custom Environment'],
  ];
  return list.filter(([on]) => on).map(([, n]) => n).sort((x, y) => y.length - x.length);
}
