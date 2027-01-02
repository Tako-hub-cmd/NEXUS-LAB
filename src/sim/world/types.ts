import type { StaticGrid } from '../map/StaticGrid';
import type { MapDef } from '../map/types';
import type { HitPart } from '../Rig';
import type { AimState } from './aim';
import type { Bot } from './Bot';

export type Team = 'ALPHA' | 'BRAVO';
export type Behavior = 'patrol' | 'combat' | 'passive' | 'stationary' | 'strafe';
export const BEHAVIORS: Record<Exclude<Behavior, 'strafe'>, string> = {
  patrol: 'Patrol', combat: 'Combat', passive: 'Passive', stationary: 'Stationary',
};
export const TEAM_NAMES: Record<Team, string> = { ALPHA: 'Alpha', BRAVO: 'Bravo' };

/** Result of the line-of-sight and view tests, always relative to the current viewer. */
export type VisState = 'visible' | 'occluded' | 'offscreen';
export const VIS_NAMES: Record<VisState, string> = { visible: 'Visible', occluded: 'Behind cover', offscreen: 'Outside view' };

export interface V3 { x: number; y: number; z: number }

export type SimEvent =
  | { type: 'shot'; by: string; from: V3; to: V3; normal: V3 | null; flesh: boolean }
  | { type: 'hit'; id: string; part: HitPart; killed: boolean }
  | { type: 'kill'; victim: string; killer: string; head: boolean }
  | { type: 'impact'; at: V3; normal: V3 | null; flesh: boolean }
  | { type: 'creatureDown'; name: string }
  | { type: 'pickup'; name: string; qty: number; value: number }
  | { type: 'rejected'; text: string }
  | { type: 'correction' }
  | { type: 'hurt' }
  | { type: 'reload' }
  | { type: 'playerDown'; killer: string }
  | { type: 'playerRespawn' };

export interface View { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; fov: number }

export interface Input {
  forward: number; right: number;
  sprint: boolean; jump: boolean; crouch: boolean; fire: boolean; ads: boolean;
  /** Look deltas in radians since the last step. */
  lookX: number; lookY: number;
}
export const idleInput = (): Input => ({ forward: 0, right: 0, sprint: false, jump: false, crouch: false, fire: false, ads: false, lookX: 0, lookY: 0 });

/** What renderer, overlay, radar and UI may rely on, for live and scripted worlds alike. */
export interface SimWorld {
  readonly map: MapDef;
  readonly grid: StaticGrid;
  readonly bots: Bot[];
  /** Entity whose eyes the camera uses; it is not drawn. */
  readonly viewerId: string | null;
  readonly viewerTeam: Team;
  /** Position and heading of the local player for the radar. */
  readonly viewer: { pos: V3; yaw: number };
  readonly aim: AimState | null;
  readonly events: SimEvent[];
  aspect: number;
  view(out: View): View;
}
