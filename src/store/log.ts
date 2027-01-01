import { create } from 'zustand';

export type LogKind = 'system' | 'simulation' | 'visual' | 'config' | 'combat';
export interface LogEntry { id: number; at: number; kind: LogKind; text: string }

const MAX = 200;
let nextId = 1;

export const useLog = create<{ entries: LogEntry[] }>(() => ({ entries: [] }));

export function log(kind: LogKind, text: string): void {
  useLog.setState((s) => ({ entries: [{ id: nextId++, at: Date.now(), kind, text }, ...s.entries].slice(0, MAX) }));
}
export const clearLog = (): void => useLog.setState({ entries: [] });
