import { create } from 'zustand';
import type { AimState } from '@/sim/world/aim';
import type { PilotResult } from '@/sim/world/Pilot';
import type { Behavior, Team, VisState } from '@/sim/world/types';

export type WorldId = 'compound' | 'range' | 'studio';

export interface PlayerRow {
  id: string; name: string; team: Team; health: number; alive: boolean; distance: number; vis: VisState; los: boolean;
  behavior: Behavior; action: string; weapon: string; /** Inside the relevance range of the server. */ known: boolean; x: number; y: number; z: number;
}
export interface KillEntry { id: number; at: number; killer: string; victim: string; killerTeam: Team; victimTeam: Team; head: boolean }

/** Low-frequency copy of engine state for React. Per-frame consumers read the world itself. */
export interface SimStore {
  boot: { done: boolean; step: string; progress: number; error: string | null };
  /** World currently being prepared, if any. */
  preparing: WorldId | null;
  running: boolean;
  /** The user has mouse and keyboard control of the operator. */
  controlled: boolean;
  locked: boolean;
  pauseMenu: boolean;
  worldId: WorldId;
  mapName: string;
  time: number;
  fps: number;
  frameMs: number;
  stepMs: number;
  drawMs: number;
  calls: number;
  triangles: number;
  resolution: string;
  players: PlayerRow[];
  player: { health: number; alive: boolean; ammo: number; reserve: number; reloading: number; x: number; z: number; yaw: number; team: Team };
  aim: Pick<AimState, 'targetId' | 'error' | 'active' | 'trigger'> | null;
  pilot: { phase: 'manual' | 'assisted' | 'done'; t: number; manual: PilotResult; assisted: PilotResult } | null;
  kills: KillEntry[];
}

export const useSim = create<SimStore>(() => ({
  boot: { done: false, step: 'Starting', progress: 0, error: null },
  preparing: null, running: true, controlled: false, locked: false, pauseMenu: false, worldId: 'compound', mapName: '', time: 0,
  fps: 0, frameMs: 0, stepMs: 0, drawMs: 0, calls: 0, triangles: 0, resolution: '', players: [],
  player: { health: 100, alive: true, ammo: 30, reserve: 150, reloading: 0, x: 0, z: 0, yaw: 0, team: 'ALPHA' },
  aim: null, pilot: null, kills: [],
}));
