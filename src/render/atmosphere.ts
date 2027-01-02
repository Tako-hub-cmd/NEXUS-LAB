import type { Settings } from '@/core/settings';

type Time = Exclude<Settings['world']['time'], 'server'>;
type Weather = Exclude<Settings['world']['weather'], 'server'>;
/** Factors on the map's own light, plus replacement sky colours. */
export const TIMES: Record<Time, { top: string; horizon: string; fog: string; sun: string; power: number; ambient: number; baked: number; exposure: number }> = {
  dawn: { top: '#39455c', horizon: '#c98f6b', fog: '#8a7668', sun: '#ffb27a', power: 0.9, ambient: 0.75, baked: 1, exposure: 1.3 },
  noon: { top: '#3f6ea6', horizon: '#b9cbd9', fog: '#93a2ad', sun: '#fff4e2', power: 1.7, ambient: 1.25, baked: 1, exposure: 1.25 },
  dusk: { top: '#252b45', horizon: '#b4603c', fog: '#6b5048', sun: '#ff8a50', power: 0.65, ambient: 0.55, baked: 1, exposure: 1.3 },
  night: { top: '#05080f', horizon: '#141d2b', fog: '#0a0f17', sun: '#8fa9d6', power: 0.12, ambient: 0.14, baked: 1, exposure: 1.35 },
};
export const WEATHERS: Record<Weather, { fog: number; power: number; grey: number }> = { clear: { fog: 0.45, power: 1.25, grey: 0 }, fog: { fog: 5, power: 0.4, grey: 0.5 }, rain: { fog: 2, power: 0.35, grey: 0.55 } };
