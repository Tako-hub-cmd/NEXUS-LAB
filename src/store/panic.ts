import { create } from 'zustand';
import { defaultProfile, profileOf, type Profile } from '@/core/settings';
import { useApp } from './app';
import { log } from './log';
import { applyProfile, getSettings } from './settings';

/** Profile from before the panic key was pressed; null while everything runs normally. */
export const usePanic = create<{ saved: Profile | null }>(() => ({ saved: null }));

/** Everything off, appearance settings kept. */
export function quietProfile(p: Profile): Profile {
  const d = defaultProfile(), q = structuredClone(p);
  q.visuals.enabled = q.radar.enabled = q.entities.enabled = false;
  q.aim.assist.enabled = q.aim.silent.enabled = q.aim.trigger.enabled = false;
  q.aim.recoil = { ...q.aim.recoil, mode: 'normal', noSpread: false, noSway: false };
  q.aim.damage = d.aim.damage;
  q.movement = { ...q.movement, speed: false, noclip: false, fly: false, stamina: false, climb: false, noFall: false };
  q.interact = { ...q.interact, extended: false, throughWalls: false, instant: false };
  q.world = { time: 'server', weather: 'server', adminAlert: false };
  return q;
}

/** Switches every feature off and hides the menu. Returns true when the menu was open. */
export function panic(): boolean {
  const p = profileOf(getSettings()), open = useApp.getState().menuOpen;
  usePanic.setState((s) => ({ saved: s.saved ?? structuredClone(p) }));
  applyProfile(quietProfile(p));
  useApp.setState({ menuOpen: false, captureFeed: false, selectedId: null });
  log('system', 'Panic key: all features disabled');
  return open;
}

export function restorePanic(): void {
  const { saved } = usePanic.getState();
  if (!saved) return;
  applyProfile(saved);
  usePanic.setState({ saved: null });
  log('system', 'Features restored');
}
