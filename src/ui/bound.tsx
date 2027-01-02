import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { getAt, leafAt, type BoolLeaf, type ColorLeaf, type EnumLeaf, type NumLeaf } from '@/core/schema';
import { settingsSchema, type SettingPath } from '@/core/settings';
import { setSetting, useSettings } from '@/store/settings';
import { CheckRow, ColorField, Select, Slider, Tip, Toggle, cx } from './controls';

/**
 * Controls bound to a path of the settings schema. Range, unit and options come
 * from the schema, and every copy of a control shows the same stored value.
 */
export function useSetting<T>(path: SettingPath): [T, (v: T) => void] {
  return [useSettings((s) => getAt(s.settings, path) as T), (v) => setSetting(path, v as never)];
}

export interface RowProps { path: SettingPath; label: string; icon?: LucideIcon; tip?: string; disabled?: boolean }

function Label({ icon: Icon, label, tip, disabled }: Omit<RowProps, 'path'>) {
  const t = <span className={cx('truncate', tip && 'decoration-white/20 decoration-dotted underline-offset-4 hover:underline')}>{label}</span>;
  return (
    <span className={cx('flex min-w-0 items-center gap-3 text-[#c6ced8]', disabled && 'opacity-45')}>
      {Icon && <Icon size="1.3em" strokeWidth={1.75} className="shrink-0 text-[#aab4bf]" />}
      {tip ? <Tip text={tip}>{t}</Tip> : t}
    </span>
  );
}

export function SToggle({ path, ...p }: RowProps) {
  const [v, set] = useSetting<boolean>(path);
  void (leafAt(settingsSchema, path) as BoolLeaf);
  return <div className="flex h-(--row,2.15rem) items-center justify-between gap-3"><Label {...p} /><Toggle value={v} onChange={set} label={p.label} disabled={p.disabled} /></div>;
}

export function SCheck({ path, label, disabled }: RowProps) {
  const [v, set] = useSetting<boolean>(path);
  return <CheckRow value={v} onChange={set} label={label} disabled={disabled} />;
}

export const formatNum = (v: number, l: NumLeaf): string => `${v.toFixed(l.step % 1 === 0 ? 0 : l.step % 0.1 < 1e-9 || Math.abs((l.step % 0.1) - 0.1) < 1e-9 ? 1 : 2)}${l.unit}`;

/** `wide` puts the slider on its own line below the label. */
export function SSlider({ path, wide, ...p }: RowProps & { wide?: boolean }) {
  const [v, set] = useSetting<number>(path), l = leafAt(settingsSchema, path) as NumLeaf;
  const slider = <Slider value={v} min={l.min} max={l.max} step={l.step} onChange={set} label={p.label} disabled={p.disabled} />;
  const val = <output className={cx('num min-w-[3.1rem] shrink-0 text-right text-[0.8rem] text-[#eef2f6]', p.disabled && 'opacity-45')}>{formatNum(v, l)}</output>;
  if (wide) return <div className="py-1"><div className="flex items-center justify-between"><Label {...p} />{val}</div><div className="mt-0.5">{slider}</div></div>;
  return <div className="grid h-(--row,2.15rem) grid-cols-[var(--lab,6.3rem)_minmax(0,1fr)_auto] items-center gap-2"><Label {...p} />{slider}{val}</div>;
}

export function SSelect({ path, labels, ...p }: RowProps & { labels?: Record<string, string> }) {
  const [v, set] = useSetting<string>(path), l = leafAt(settingsSchema, path) as EnumLeaf;
  return <div className="grid h-[calc(var(--row,2.15rem)+0.2rem)] grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-center gap-3"><Label {...p} /><Select value={v} options={labels ?? l.opts} onChange={set} label={p.label} disabled={p.disabled} className="w-full" /></div>;
}

export function SColor({ path, compact, ...p }: RowProps & { compact?: boolean }) {
  const [v, set] = useSetting<string>(path);
  void (leafAt(settingsSchema, path) as ColorLeaf);
  return <div className={cx('grid h-[calc(var(--row,2.15rem)+0.2rem)] items-center gap-3', compact ? 'grid-cols-[1fr_auto]' : 'grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]')}><Label {...p} /><ColorField value={v} onChange={set} label={p.label} compact={compact} disabled={p.disabled} /></div>;
}

export function Group({ title, children, className, action, badge }: { title: string; badge?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cx('well min-w-0 px-4 pb-3 pt-2.5', className)}>
      <div className="mb-1.5 flex h-7 items-center justify-between border-b border-white/5 pb-1.5"><div className="flex min-w-0 items-center"><h3 className="group-title">{title}</h3>{badge}</div>{action}</div>
      {children}
    </section>
  );
}
