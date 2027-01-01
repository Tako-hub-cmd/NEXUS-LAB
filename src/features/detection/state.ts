import { create } from 'zustand';
import { engine } from '@/engine/Engine';
import { buildStudio } from '@/sim/map/smallMaps';
import { ScenarioWorld, type Clip } from '@/sim/world/ScenarioWorld';

/** Playback world of the Detection Lab. Created on first use. */
let world: ScenarioWorld | null = null;
export const studio = (): ScenarioWorld => (world ??= new ScenarioWorld(buildStudio()));
engine.setStudio(studio);

export const useReview = create<{ playing: boolean; t: number; cam: 'pov' | 'spectator'; esp: boolean; speed: number; clip: Clip | null }>(() => ({ playing: false, t: 0, cam: 'pov', esp: false, speed: 1, clip: null }));

/** Copies playback state to React a few times per second. */
export const syncReview = (): void => {
  const w = studio(), s = useReview.getState();
  if (s.playing !== w.playing || Math.abs(s.t - w.t) > 0.05) useReview.setState({ playing: w.playing, t: w.t });
};
export function loadClip(clip: Clip, play = true): void {
  const w = studio();
  w.load(clip); w.seek(0); w.playing = play;
  useReview.setState({ clip, playing: play, t: 0 });
}
export function setPlaying(p: boolean): void {
  const w = studio();
  if (p && w.clip && w.t >= w.clip.duration - 0.02) w.seek(0);
  w.playing = p; syncReview();
}
export const seek = (t: number): void => { studio().seek(t); syncReview(); };
export const setCam = (cam: 'pov' | 'spectator'): void => { studio().cam = cam; useReview.setState({ cam }); };
export const setSpeed = (speed: number): void => { studio().speed = speed; useReview.setState({ speed }); };
