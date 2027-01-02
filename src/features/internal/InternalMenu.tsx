import { Crosshair, Eye, Globe, Package, PersonStanding, RotateCcw, Save, SlidersHorizontal, TerminalSquare, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { keyName, type KeyAction } from '@/core/settings';
import { useGame } from '@/engine/game';
import { useSim } from '@/engine/store';
import { CATALOG } from '@/features/catalog';
import { AutoGroup, GroupColumns, SearchField, useFeatureSearch } from '@/features/controls';
import { EspPreview } from '@/features/EspPreview';
import { KeyBind } from '@/features/keybinds';
import { PlayerDetails, PlayerTable } from '@/features/players';
import { AimScope, RadarCanvas } from '@/features/shared';
import { entityColor, entityPasses } from '@/overlay/entities';
import { KIND_NAMES, type EntityKind } from '@/sim/world/entities';
import { engine } from '@/engine/Engine';
import { setMenuOpen, useApp } from '@/store/app';
import { loadConfig, saveConfig, useActiveConfig, useConfigDirty, useConfigs } from '@/store/configs';
import { restorePanic, usePanic } from '@/store/panic';
import { useSettings } from '@/store/settings';
import { toast } from '@/store/toast';
import { Group, SSlider } from '@/ui/bound';
import { Button, Toggle, cx } from '@/ui/controls';
import { FloatingWindow } from '@/ui/FloatingWindow';
import { LogoMark, Wordmark } from '@/ui/Logo';
import { Console, HookTable, PacketInspector } from './engineTools';
import { AimStatus, CaptureFeed, Inventory, LootTable, MotionStats, PullGroup, ServerPanel, TeleportGroup } from './live';

export function ConfigList() {
  const { configs } = useConfigs(), active = useActiveConfig(), dirty = useConfigDirty();
  return (
    <div className="well p-2">
      {configs.map((c) => (
        <div key={c.id} className={cx('t-ui flex h-10 items-center gap-3 rounded-md px-3 transition-colors', c.id === active.id ? 'bg-accent/12' : 'hover:bg-white/[0.04]')}>
          <i className={cx('dot size-1.5', c.id === active.id ? 'text-accent' : 'text-mute')} /><span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>{!useApp.getState().standalone && <span className="text-[0.76rem] capitalize text-mute">{c.mode}</span>}
          {c.id === active.id && <Button className="!h-7" icon={Save} disabled={!dirty} onClick={() => { saveConfig(c.id); toast(`“${c.name}” saved`); }}>Save</Button>}
          {(c.id !== active.id || dirty) && <Button className="!h-7" onClick={() => { loadConfig(c.id); toast(`“${c.name}” loaded`); }}>{c.id === active.id ? 'Revert' : 'Load'}</Button>}
        </div>))}
    </div>
  );
}

/** Controls on the left, something live on the right. */
const Split = ({ children, aside, wide }: { children: ReactNode; aside: ReactNode; wide?: boolean }) => <div className={cx('grid min-h-full items-start gap-2.5', wide ? 'grid-cols-[minmax(0,1.9fr)_minmax(14rem,1fr)]' : 'grid-cols-[minmax(0,2fr)_minmax(13rem,0.9fr)]')}>{children}<div className="sticky top-0 grid gap-2.5">{aside}</div></div>;
const Full = ({ children }: { children: ReactNode }) => <div className="h-full">{children}</div>;

function EntityCounts() {
  const rows = useGame((s) => s.entities), set = useSettings((s) => s.settings), w = engine.compound;
  const shown = w.entities.list.filter((e) => entityPasses(e, set)), near = [...shown].filter((e) => e.kind !== 'base').sort((a, b) => a.distance - b.distance).slice(0, 7);
  return <><Group title="Known Entities">{(Object.keys(KIND_NAMES) as EntityKind[]).map((k) => { const all = rows.filter((r) => r.kind === k && r.known).length, n = set.entities.enabled ? shown.filter((e) => e.kind === k).length : 0; return <div key={k} className="flex justify-between py-[0.2rem]"><span className="text-[#c6ced8]">{KIND_NAMES[k]}</span><span className="num text-[0.78rem] text-mute"><b className={cx('font-medium', n ? 'text-white' : '')}>{n}</b> / {all}</span></div>; })}</Group>
    <Group title="Nearest">{near.map((e) => <div key={e.id} className="flex items-center gap-2 py-[0.2rem]"><i className="size-[0.45rem] shrink-0 rotate-45" style={{ background: entityColor(e) }} /><span className="min-w-0 flex-1 truncate">{e.name}</span><span className="num text-[0.78rem] text-dim">{e.distance.toFixed(0)} m</span></div>)}{!near.length && <p className="py-4 text-center text-mute">Nothing in range</p>}</Group></>;
}

function WorldPlayers() {
  const rows = useSim((s) => s.players), known = rows.filter((r) => r.known);
  return <div className="grid h-full min-h-80 grid-cols-[minmax(0,1.9fr)_minmax(14rem,1fr)] gap-2.5"><section className="well flex min-h-0 flex-col"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-white/6 px-4 py-1.5"><SSlider path="server.relevance" label="Data Range" tip="The server sends nothing beyond this distance" /><span className="text-[0.78rem] text-dim"><b className="num text-white">{known.length}</b> of {rows.length} players received</span></div><div className="min-h-0 flex-1"><PlayerTable rows={known} compact weapon /></div></section><section className="well overflow-auto"><PlayerDetails compact /></section></div>;
}

function AdminCard() {
  const a = useGame((s) => s.admin), on = useSettings((s) => s.settings.world.adminAlert);
  return <section className={cx('well p-4', on && a.active && '!border-warn/40')}><div className="flex items-center gap-2.5"><i className={cx('dot', !on ? 'text-mute' : a.active ? 'text-warn' : 'text-ok')} /><b className="font-semibold">{!on ? 'Detection off' : a.active ? `${a.name} is spectating` : 'No admin nearby'}</b></div><p className="mt-1.5 text-[0.8rem] leading-snug text-dim">{on && a.active ? `${a.distance.toFixed(0)} m away. The body is hidden, but the position is still sent to the client.` : 'An invisible admin visits every 80 seconds. The client sees them only because the server sends their position.'}</p></section>;
}

const COMBAT_KEYS: KeyAction[] = ['menu', 'panic', 'esp', 'radar', 'aimbot', 'noclip', 'interact', 'thirdPerson', 'mode'];
const MOVE_KEYS: KeyAction[] = ['forward', 'back', 'left', 'right', 'sprint', 'jump', 'crouch', 'reload'];
const pick = (ids: string[]) => <div className="grid gap-2.5">{[...CATALOG.aim, ...CATALOG.combat].filter((g) => ids.includes(g.id)).map((g) => <AutoGroup key={g.id} group={g} />)}</div>;
const Scope = () => <section className="well p-4"><AimScope className="aspect-square w-full" /><AimStatus /></section>;
function Capture() {
  const pin = useApp((s) => s.captureFeed);
  return <Split aside={<AutoGroup group={CATALOG.system.find((g) => g.id === 'capture')!} />}><Group title="Capture Feed" action={<span className="flex items-center gap-2.5 text-[0.78rem] text-dim">Keep on screen<Toggle label="Keep capture feed on screen" value={pin} onChange={(v) => useApp.setState({ captureFeed: v })} /></span>}><CaptureFeed className="mt-1 aspect-video w-full rounded-md" /><p className="pt-2.5 text-[0.78rem] leading-snug text-mute">Shows the game image the way the built-in recorder receives it. It has no effect on other recording software.</p></Group></Split>;
}

type Sub = { id: string; label: string; view: () => ReactNode };
const PAGES: { id: string; label: string; icon: LucideIcon; subs: Sub[] }[] = [
  { id: 'visuals', label: 'Visuals', icon: Eye, subs: [
    { id: 'players', label: 'Players', view: () => <Split aside={<div className="h-[min(32rem,62vh)]"><EspPreview className="h-full" /></div>}><GroupColumns tab="visuals" /></Split> },
    { id: 'entities', label: 'Entities', view: () => <Split aside={<EntityCounts />}><GroupColumns tab="entities" /></Split> },
    { id: 'radar', label: 'Radar', view: () => <Split wide aside={<section className="well p-4"><RadarCanvas round className="aspect-square w-full" /></section>}><GroupColumns tab="radar" cols={1} /></Split> },
    { id: 'view', label: 'View', view: () => <GroupColumns tab="misc" /> },
  ] },
  { id: 'combat', label: 'Combat', icon: Crosshair, subs: [
    { id: 'aimbot', label: 'Aimbot', view: () => <Split aside={<Scope />}><div className="grid grid-cols-2 items-start gap-2.5">{pick(['assist'])}{pick(['target'])}</div></Split> },
    { id: 'silent', label: 'Silent and Trigger', view: () => <Split aside={<Scope />}><div className="grid grid-cols-2 items-start gap-2.5">{pick(['silent'])}{pick(['trigger'])}</div></Split> },
    { id: 'weapon', label: 'Weapon', view: () => <Split aside={<ServerPanel />}><div className="grid grid-cols-2 items-start gap-2.5">{pick(['recoil'])}{pick(['damage'])}</div></Split> },
  ] },
  { id: 'movement', label: 'Movement', icon: PersonStanding, subs: [{ id: 'movement', label: 'Movement', view: () => <Split wide aside={<ServerPanel />}><div className="grid grid-cols-2 items-start gap-2.5"><div className="grid gap-2.5">{CATALOG.movement.map((g) => <AutoGroup key={g.id} group={g} />)}</div><div className="grid gap-2.5"><TeleportGroup /><MotionStats /></div></div></Split> }] },
  { id: 'items', label: 'Items', icon: Package, subs: [
    { id: 'loot', label: 'Loot List', view: () => <Full><div className="grid h-full grid-rows-[auto_minmax(0,1fr)] gap-2.5"><div className="well px-4 py-1"><SSlider path="loot.minValue" label="Min Value" /></div><LootTable /></div></Full> },
    { id: 'interaction', label: 'Interaction', view: () => <Split wide aside={<ServerPanel />}><div className="grid grid-cols-2 items-start gap-2.5"><div className="grid gap-2.5"><GroupColumns tab="items" cols={1} /><Group title="Item Teleport"><SSlider path="interact.pullRadius" label="Radius" /><PullGroup /></Group></div><Inventory /></div></Split> },
  ] },
  { id: 'world', label: 'World', icon: Globe, subs: [
    { id: 'list', label: 'Player List', view: () => <Full><WorldPlayers /></Full> },
    { id: 'env', label: 'Environment', view: () => <div className="grid grid-cols-2 items-start gap-2.5"><AutoGroup group={CATALOG.world[0]!} /><div className="grid gap-2.5"><AutoGroup group={CATALOG.world[1]!} /><AdminCard /></div></div> },
  ] },
  { id: 'engine', label: 'Engine', icon: TerminalSquare, subs: [
    { id: 'hooks', label: 'Hooks', view: () => <Full><HookTable /></Full> }, { id: 'console', label: 'Console', view: () => <Full><Console /></Full> }, { id: 'network', label: 'Network', view: () => <Full><PacketInspector /></Full> },
    { id: 'server', label: 'Server', view: () => <Split wide aside={<ServerPanel />}><AutoGroup group={CATALOG.system[0]!} /></Split> },
  ] },
  { id: 'system', label: 'System', icon: SlidersHorizontal, subs: [
    { id: 'configs', label: 'Configs', view: () => <ConfigList /> },
    { id: 'keys', label: 'Keybinds', view: () => <div className="grid grid-cols-2 items-start gap-2.5"><Group title="Features">{COMBAT_KEYS.filter((k) => k !== 'mode' || !useApp.getState().standalone).map((k) => <KeyBind key={k} action={k} />)}</Group><Group title="Controls">{MOVE_KEYS.map((k) => <KeyBind key={k} action={k} />)}</Group></div> },
    { id: 'capture', label: 'Capture', view: () => <Capture /> },
  ] },
];

export function InternalMenu() {
  const { tab, sub } = useApp((s) => s.menuPage), { query, setQuery, results } = useFeatureSearch(), keys = useSettings((s) => s.settings.controls.keys), bots = useSim((s) => s.players.filter((p) => p.alive).length), fps = useSim((s) => s.fps), cfg = useActiveConfig(), dirty = useConfigDirty(), panicked = usePanic((s) => s.saved !== null), trust = useGame((s) => s.trust);
  const i = Math.max(0, PAGES.findIndex((t) => t.id === tab)), page = PAGES[i]!, cur = page.subs.find((s) => s.id === sub[page.id]) ?? page.subs[0]!;
  const open = (t: string, s?: string): void => { useApp.setState({ menuPage: { tab: t, sub: s ? { ...sub, [t]: s } : sub } }); setQuery(''); };
  return (
    <FloatingWindow id="menu" title={<span className="flex items-center gap-3"><LogoMark className="h-6" /><Wordmark className="text-[0.98rem]" /></span>} min={{ w: 700, h: 400 }} initial={(w, h) => { const W = Math.min(1180, w * 0.84), H = Math.min(740, h * 0.86); return { x: (w - W) / 2, y: (h - H) / 2, w: W, h: H }; }}
      onClose={() => setMenuOpen(false)} actions={<SearchField value={query} onChange={setQuery} placeholder="Search settings" className="mr-1 !h-7 w-52" />} body="flex flex-col">
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Menu" className="relative w-[8.9rem] shrink-0 border-r border-white/[0.06] bg-black/25 py-2">
          <span aria-hidden className={cx('t-ui absolute inset-x-0 h-11 border-l-[3px] border-accent bg-linear-to-r from-accent/35 to-transparent transition-transform', !!results && 'opacity-0')} style={{ transform: `translateY(${i * 100}%)` }} />
          {PAGES.map(({ id, label, icon: I }) => <button key={id} type="button" aria-current={id === page.id ? 'page' : undefined} onClick={() => open(id)} className={cx('t-ui relative flex h-11 w-full items-center gap-3 pl-5 font-medium transition-colors', id === page.id && !results ? 'text-white' : 'text-dim hover:text-white')}><I size="1.25rem" strokeWidth={1.75} />{label}</button>)}
        </nav>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {!results && page.subs.length > 1 && <div role="tablist" aria-label={page.label} className="flex h-10 shrink-0 gap-1 border-b border-white/[0.06] bg-black/15 px-2.5">{page.subs.map((s) => <button key={s.id} role="tab" type="button" aria-selected={s.id === cur.id} onClick={() => open(page.id, s.id)} className={cx('t-ui relative px-3.5 text-[0.84rem] font-medium transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:bg-accent after:shadow-[0_0_8px_var(--accent)] after:transition-transform after:duration-200', s.id === cur.id ? 'text-white after:scale-x-100' : 'text-mute hover:text-white after:scale-x-0')}>{s.label}</button>)}</div>}
          <div key={results ? 'search' : `${page.id}.${cur.id}`} role="tabpanel" className="enter min-h-0 min-w-0 flex-1 overflow-auto p-2.5">{results ?? cur.view()}</div>
        </div>
      </div>
      {panicked && <div className="flex h-10 shrink-0 items-center gap-3 border-t border-warn/30 bg-warn/10 px-4 text-[0.82rem]"><i className="dot text-warn" /><span className="flex-1">The panic key switched all features off.</span><Button className="!h-7" icon={RotateCcw} onClick={restorePanic}>Restore features</Button></div>}
      <footer className="flex h-9 shrink-0 items-center gap-5 border-t border-white/[0.06] bg-black/30 px-4 text-[0.76rem] text-dim"><span className="flex items-center gap-2 whitespace-nowrap text-ok"><i className="dot size-1.5" />Attached to simulation</span><span className="whitespace-nowrap"><b className="num font-medium text-[#dfe5eb]">{bots}</b> bots</span><span className="whitespace-nowrap"><b className="num font-medium text-[#dfe5eb]">{fps}</b> FPS</span><span className="whitespace-nowrap">Trust <b className={cx('num font-medium', trust > 70 ? 'text-[#dfe5eb]' : trust > 35 ? 'text-warn' : 'text-accent')}>{Math.round(trust)}</b></span><span className="truncate">Config <b className="font-medium text-[#dfe5eb]">{cfg.name}</b>{dirty && <span className="text-warn"> modified</span>}</span><span className="ml-auto whitespace-nowrap pr-3">{keyName(keys.menu)} to close</span></footer>
    </FloatingWindow>
  );
}
