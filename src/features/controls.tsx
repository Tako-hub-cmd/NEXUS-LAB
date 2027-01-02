import { useMedia } from '@/ui/hooks';
import { Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { getAt, leafAt } from '@/core/schema';
import { settingsSchema } from '@/core/settings';
import { useSettings } from '@/store/settings';
import { Group, SColor, SSelect, SSlider, SToggle, useSetting } from '@/ui/bound';
import { Tip, Toggle, cx } from '@/ui/controls';
import { CATALOG, type Item, type ItemGroup, type Tab } from './catalog';

/** Renders the right control for a setting from its schema type. */
export function Auto({ path, label, tip, needs }: Item) {
  const off = useSettings((s) => (needs ? !getAt(s.settings, needs) : false)), k = leafAt(settingsSchema, path).k, p = { path, label, tip, disabled: off };
  return k === 'bool' ? <SToggle {...p} /> : k === 'num' ? <SSlider {...p} /> : k === 'enum' ? <SSelect {...p} /> : <SColor {...p} />;
}

function GroupToggle({ path, label }: { path: NonNullable<ItemGroup['toggle']>; label: string }) {
  const [v, set] = useSetting<boolean>(path);
  return <Toggle value={v} onChange={set} label={label} />;
}

/** Shows whether a server could overrule the feature. */
function Authority({ kind }: { kind: 'client' | 'server' }) {
  return <Tip text={kind === 'client' ? 'Only changes what this client shows. The server has nothing to check.' : 'The simulated server can check this. Set Validation to Enforce to see it undone.'}><span className={cx('ml-2.5 rounded-[0.25rem] border px-1.5 text-[0.66rem] font-semibold leading-[1.15rem]', kind === 'client' ? 'border-ok/30 text-ok' : 'border-warn/30 text-warn')}>{kind === 'client' ? 'Client' : 'Server'}</span></Tip>;
}

export function AutoGroup({ group, className }: { group: ItemGroup; className?: string }) {
  return (
    <Group title={group.title} badge={group.authority && <Authority kind={group.authority} />} className={cx('break-inside-avoid', className)} action={group.toggle && <GroupToggle path={group.toggle} label={group.title} />}>
      {group.items.map((i) => <Auto key={i.path} {...i} />)}
    </Group>
  );
}

/** Two balanced columns of groups. */
export function GroupColumns({ tab, only, cols = 2, className }: { tab: Tab; only?: string[]; cols?: 1 | 2 | 3; className?: string }) {
  const small = useMedia('(max-width: 899px)'); if (small) cols = 1;
  const g = CATALOG[tab].filter((x) => !only || only.includes(x.id)), out: ItemGroup[][] = Array.from({ length: cols }, () => []), h = new Array<number>(cols).fill(0);
  for (const x of g) { const i = h.indexOf(Math.min(...h)); out[i]!.push(x); h[i]! += x.items.length + 2; }
  return <div className={cx('grid items-start gap-2.5', className)} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>{out.map((c, i) => <div key={i} className="grid gap-2.5">{c.map((x) => <AutoGroup key={x.id} group={x} />)}</div>)}</div>;
}

const TAB_NAMES: Record<Tab, string> = { visuals: 'Visuals', aim: 'Aim', radar: 'Radar', misc: 'Misc', entities: 'Entities', combat: 'Combat', movement: 'Movement', items: 'Items', world: 'World', system: 'System' };

export function SearchField({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return <label className={cx('field', className)}><Search size="1.05em" className="shrink-0 text-mute" /><input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="w-full min-w-0 bg-transparent outline-none placeholder:text-mute [&::-webkit-search-cancel-button]:hidden" /></label>;
}

/** Search over every feature setting; results are working controls. */
export function useFeatureSearch(): { query: string; setQuery: (q: string) => void; results: ReactNode | null } {
  const [query, setQuery] = useState(''), q = query.trim().toLowerCase();
  if (!q) return { query, setQuery, results: null };
  const words = q.split(/\s+/), hits = (Object.keys(CATALOG) as Tab[]).flatMap((t) => CATALOG[t].flatMap((g) => g.items.filter((i) => { const s = `${TAB_NAMES[t]} ${g.title} ${i.label} ${i.words ?? ''}`.toLowerCase(); return words.every((w) => s.includes(w)); }).map((i) => ({ t, g, i }))));
  return {
    query, setQuery,
    results: (
      <Group title={`${hits.length} ${hits.length === 1 ? 'result' : 'results'}`}>
        {hits.length ? <div className="grid grid-cols-2 gap-x-6">{hits.map(({ t, g, i }) => <div key={i.path} className="border-b border-white/[0.045] py-1"><p className="text-[0.7rem] text-mute">{TAB_NAMES[t]} / {g.title}</p><Auto {...i} /></div>)}</div> : <p className="py-5 text-center text-mute">No setting matches “{query}”.</p>}
      </Group>
    ),
  };
}
