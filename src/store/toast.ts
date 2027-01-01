import { create } from 'zustand';

export interface Toast { id: number; tone: 'ok' | 'error' | 'info'; text: string }
let nextId = 1;
export const useToasts = create<{ items: Toast[] }>(() => ({ items: [] }));

export function toast(text: string, tone: Toast['tone'] = 'ok'): void {
  const id = nextId++;
  useToasts.setState((s) => ({ items: [...s.items.slice(-3), { id, tone, text }] }));
  setTimeout(() => useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) })), tone === 'error' ? 6000 : 2800);
}
