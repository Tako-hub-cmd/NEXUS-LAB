import { ArrowDown, ArrowUp, Check, MapPin, PackageOpen, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { engine } from '@/engine/Engine';
import { notice, useGame } from '@/engine/game';
import { useSim } from '@/engine/store';
import { CAT_COLOR, lootPasses } from '@/overlay/entities';
import { plan } from '@/overlay/radar';
import { CATEGORIES, stackValue, totalValue, type ItemCategory, type Stack } from '@/sim/world/entities';
import { World } from '@/sim/world/World';
import { getSettings, setSetting, useSettings } from '@/store/settings';
import { Group, useSetting } from '@/ui/bound';
import { Button, Segmented, cx } from '@/ui/controls';
import { LiveCanvas, type Paint } from '@/ui/views';

/** What the simulated server noticed and how it reacts. */
export function ServerPanel() {
  const { flags, trust, corrections, now } = useGame(), [mode, set] = useSetting<'trust' | 'log' | 'enforce'>('server.mode'), ok = trust > 70;
  return (
    <section className="well flex min-h-64 flex-col p-4">
      <div className="flex items-center gap-3"><span className={cx('grid size-9 place-items-center rounded-lg border border-white/10 bg-black/30', ok ? 'text-ok' : trust > 35 ? 'text-warn' : 'text-accent')}>{ok ? <ShieldCheck size="1.25rem" /> : <ShieldAlert size="1.25rem" />}</span>
        <div className="min-w-0 flex-1"><p className="font-semibold">Server validation</p><p className="text-[0.76rem] text-dim">{corrections} corrections</p></div><div className="text-right"><p className="num text-[1.25rem] font-bold leading-none">{Math.round(trust)}</p><p className="mt-1 text-[0.72rem] text-mute">Trust</p></div></div>
      <div className="mt-3 h-1 overflow-hidden rounded bg-white/10"><i className={cx('t-ui block h-full transition-[width]', ok ? 'bg-ok' : trust > 35 ? 'bg-warn' : 'bg-accent')} style={{ width: `${trust}%` }} /></div>
      <Segmented className="mt-3" label="Server validation" value={mode} onChange={set} options={{ trust: 'Trust', log: 'Log', enforce: 'Enforce' }} />
      <ul aria-label="Violations" className="mt-3 min-h-0 flex-1 overflow-auto">{flags.slice(0, 14).map((f) => <li key={f.id} className="flex items-start gap-2.5 border-b border-white/[0.045] py-1.5 last:border-0">{f.rejected ? <X size="1em" className="mt-1 shrink-0 text-accent" /> : <Check size="1em" className="mt-1 shrink-0 text-warn" />}<div className="min-w-0 flex-1"><p className="flex justify-between gap-2"><b className="font-medium text-[#e4e9ee]">{f.rule}{f.count > 1 && <span className="num ml-1.5 text-[0.74rem] text-mute">x{f.count}</span>}</b><span className="num text-[0.72rem] text-mute">{Math.max(0, now - f.at).toFixed(0)}s</span></p><p className="truncate text-[0.75rem] text-dim">{f.detail}</p></div></li>)}
        {!flags.length && <li className="grid h-24 place-items-center text-center text-[0.8rem] text-mute">{mode === 'trust' ? 'The server accepts everything.' : 'No violations recorded.'}</li>}</ul>
    </section>
  );
}

/** Floor plan with the operator; a click teleports there. */
export function TeleportMap({ className }: { className?: string }) {
  const fit = useRef({ x: 0, y: 0, k: 0, x0: 0, z0: 0 });
  const paint = useCallback<Paint>((c, w, h, world) => {
    const b = world.map.bounds, k = Math.min((w - 8) / (b.x1 - b.x0), (h - 8) / (b.z1 - b.z0)), ox = (w - (b.x1 - b.x0) * k) / 2, oy = (h - (b.z1 - b.z0) * k) / 2, X = (x: number): number => ox + (x - b.x0) * k, Y = (z: number): number => oy + (z - b.z0) * k;
    fit.current = { x: ox, y: oy, k, x0: b.x0, z0: b.z0 };
    c.clearRect(0, 0, w, h); c.drawImage(plan(world.map), ox, oy, (b.x1 - b.x0) * k, (b.z1 - b.z0) * k);
    c.font = "600 10px 'Inter Variable',sans-serif"; c.textAlign = 'center'; c.fillStyle = 'rgba(200,210,220,.55)'; for (const l of world.map.labels) c.fillText(l.text.charAt(0) + l.text.slice(1).toLowerCase(), X(l.x), Y(l.z));
    for (const q of world.bots) if (q.alive && q.replicated) { c.fillStyle = q.team === world.viewerTeam ? '#5299D8' : '#E5484D'; c.beginPath(); c.arc(X(q.pos.x), Y(q.pos.z), 2.4, 0, 7); c.fill(); }
    const v = world.viewer; c.save(); c.translate(X(v.pos.x), Y(v.pos.z)); c.rotate(-v.yaw); c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 8; c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5); c.lineTo(0, 2.5); c.lineTo(-5, 5); c.fill(); c.restore();
  }, []);
  return (
    <div className={cx('relative cursor-crosshair overflow-hidden rounded-md border border-white/8 bg-[#0a0e13]', className)} data-testid="teleport-map" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(), f = fit.current; if (f.k) engine.compound.teleport({ x: f.x0 + (e.clientX - r.left - f.x) / f.k, y: 0, z: f.z0 + (e.clientY - r.top - f.y) / f.k }); }}>
      <LiveCanvas paint={paint} className="absolute inset-0 h-full w-full" label="Teleport map" />
    </div>
  );
}

export function TeleportGroup() {
  const pts: [string, number, number, number?][] = [['Spawn', -3, 29], ['Warehouse', -24, -14], ['Admin', 21, -20], ['Upper floor', 22, -12.6, 3.4], ['Workshop', -22, 16], ['Yard', 23, 10.5], ['Platform', 6, 4.6, 3.2]];
  return <Group title="Teleport"><TeleportMap className="mt-1 aspect-[84/68] w-full" /><div className="mt-2 flex flex-wrap gap-1.5">{pts.map(([n, x, z, y = 0]) => <Button key={n} className="!h-7 !px-2.5 !text-[0.76rem]" onClick={() => engine.compound.teleport({ x, y, z })}>{n}</Button>)}</div></Group>;
}

export function MotionStats() {
  const { speed, height, stamina } = useGame(), rows: [string, string, number][] = [['Speed', `${speed.toFixed(1)} m/s`, speed / 15], ['Height', `${height.toFixed(1)} m`, height / 15], ['Stamina', `${Math.round(stamina)} %`, stamina / 100]];
  return <Group title="Operator">{rows.map(([n, v, f]) => <div key={n} className="py-1.5"><div className="flex justify-between"><span className="text-[#c6ced8]">{n}</span><span className="num text-[0.8rem]">{v}</span></div><div className="mt-1 h-1 overflow-hidden rounded bg-white/10"><i className="block h-full bg-accent transition-[width] duration-200" style={{ width: `${Math.min(1, f) * 100}%` }} /></div></div>)}</Group>;
}

const Chip = ({ cat }: { cat: ItemCategory }) => <span className="inline-flex items-center gap-1.5 text-[#c3ccd6]"><i className="size-[0.45rem] rotate-45" style={{ background: CAT_COLOR[cat] }} />{CATEGORIES[cat]}</span>;

interface Loot { key: string; id: string; stack: Stack; place: string; distance: number; los: boolean }
type By = 'name' | 'cat' | 'value' | 'distance';

/** Every known item, loose or inside a container, with the same filter as the overlay. */
export function LootTable() {
  const rows = useGame((s) => s.entities), loot = useSettings((s) => s.settings.loot), [sort, setSort] = useState<{ by: By; dir: 1 | -1 }>({ by: 'distance', dir: 1 }), [sel, setSel] = useState<string | null>(null);
  const list = useMemo(() => {
    const all = rows.filter((e) => e.known).flatMap((e): Loot[] => (e.item ? [e.item] : (e.contents ?? [])).map((stack, i) => ({ key: `${e.id}-${i}`, id: e.id, stack, place: e.item ? (e.los ? 'In sight' : 'Hidden') : e.name, distance: e.distance, los: e.los })));
    const val = (l: Loot): string | number => sort.by === 'name' ? l.stack.def.name : sort.by === 'cat' ? l.stack.def.cat : sort.by === 'value' ? stackValue(l.stack) : l.distance;
    return all.filter((l) => lootPasses(l.stack, loot)).sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : a.key < b.key ? -1 : 1) * sort.dir; });
  }, [rows, loot, sort]);
  const cur = list.find((l) => l.key === sel), grid = { gridTemplateColumns: 'minmax(0,1.3fr) 6.4rem minmax(0,1fr) 4.6rem 4.6rem' };
  const go = (): void => { const e = cur && engine.compound.entities.get(cur.id); if (e) engine.compound.teleport(e.pos); };
  return (
    <section className="well flex h-full min-h-72 flex-col">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-white/6 p-2.5">{(Object.keys(CATEGORIES) as ItemCategory[]).map((c) => <button key={c} type="button" aria-pressed={loot[c]} onClick={() => setSetting(`loot.${c}`, !loot[c])} className={cx('t-ui flex h-7 items-center rounded-md border px-2.5 text-[0.76rem] font-medium transition-colors', loot[c] ? 'border-white/14 bg-white/[0.07]' : 'border-white/6 opacity-45 hover:opacity-80')}><Chip cat={c} /></button>)}<span className="ml-auto pr-1 text-[0.76rem] text-dim"><b className="num text-[#e4e9ee]">{list.length}</b> items, <b className="num text-warn">{totalValue(list.map((l) => l.stack))} cr</b></span></div>
      <div className="grid h-8 shrink-0 items-center gap-3 border-b border-white/6 px-4 text-[0.75rem] font-medium text-dim" style={grid}>{([['name', 'Item'], ['cat', 'Category'], [null, 'Location'], ['value', 'Value'], ['distance', 'Distance']] as [By | null, string][]).map(([b, l]) => b ? <button key={l} type="button" onClick={() => setSort((s) => ({ by: b, dir: s.by === b && s.dir === 1 ? -1 : 1 }))} className={cx('flex items-center gap-1 text-left hover:text-white', sort.by === b && 'text-white')}>{l}{sort.by === b && (sort.dir > 0 ? <ArrowUp size="0.95em" className="text-accent" /> : <ArrowDown size="0.95em" className="text-accent" />)}</button> : <span key={l}>{l}</span>)}</div>
      <div aria-label="Loot" role="listbox" className="min-h-0 flex-1 overflow-auto">{list.map((l) => <button key={l.key} type="button" role="option" aria-selected={l.key === sel} onClick={() => setSel(l.key === sel ? null : l.key)} style={grid} className={cx('t-ui relative grid h-8 w-full items-center gap-3 border-b border-white/[0.035] px-4 text-left text-[0.8rem] transition-colors', l.key === sel ? 'bg-accent/13 before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-accent' : 'hover:bg-white/[0.035]')}><b className="truncate font-semibold text-[#edf1f5]">{l.stack.def.name}{l.stack.qty > 1 && <span className="num ml-1.5 font-normal text-mute">x{l.stack.qty}</span>}</b><Chip cat={l.stack.def.cat} /><span className="truncate text-dim">{l.place}</span><span className="num text-warn">{stackValue(l.stack)}</span><span className="num">{l.distance.toFixed(1)} m</span></button>)}{!list.length && <p className="grid h-28 place-items-center text-mute">No item passes the filter.</p>}</div>
      <div className="flex items-center gap-2 border-t border-white/6 p-2.5"><span className="min-w-0 flex-1 truncate text-[0.8rem] text-dim">{cur ? <>Selected: <b className="font-medium text-white">{cur.stack.def.name}</b></> : 'Select an item to teleport to it.'}</span><Button icon={MapPin} disabled={!cur} onClick={go}>Teleport to item</Button></div>
    </section>
  );
}

export function PullGroup() {
  const r = useSettings((s) => s.settings.interact.pullRadius), n = useGame((s) => s.entities), loot = useSettings((s) => s.settings.loot), near = n.filter((e) => e.item && e.known && e.distance <= r && lootPasses(e.item, loot)).length;
  return <><Button variant="accent" className="mt-1.5 w-full" icon={PackageOpen} disabled={!near} onClick={() => { const k = engine.compound.pullItems((s) => lootPasses(s, getSettings().loot)); if (k) notice(`${k} items pulled to your feet`, 'info'); }}>Pull {near} items</Button><p className="mt-2 text-[0.76rem] leading-snug text-mute">Moves loose items that pass the loot filter.</p></>;
}

export function Inventory() {
  const inv = useGame((s) => s.inventory), [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  return (
    <section className="well flex min-h-64 flex-col p-4"><div className="flex items-baseline justify-between"><p className="group-title">Inventory</p><span className="num text-[0.8rem] text-warn">{totalValue(inv)} cr</span></div>
      <ul className="mt-2 min-h-0 flex-1 overflow-auto">{inv.map((s) => <li key={s.def.name} className="flex items-center gap-2.5 border-b border-white/[0.045] py-1.5"><i className="size-[0.45rem] shrink-0 rotate-45" style={{ background: CAT_COLOR[s.def.cat] }} /><span className="min-w-0 flex-1 truncate">{s.def.name}</span><span className="num text-[0.78rem] text-dim">x{s.qty}</span><span className="num w-14 text-right text-[0.78rem]">{stackValue(s)}</span></li>)}{!inv.length && <li className="grid h-28 place-items-center text-center text-[0.8rem] text-mute">Empty. Look at an item in the game and press the interact key.</li>}</ul>
      <Button className="mt-3" disabled={!inv.length} onClick={() => { const r = engine.compound.dupe(); if (r) setMsg({ ok: r.ok, t: r.ok ? `${r.name} doubled. The server did not count.` : `Server restored ${r.name}.` }); }}>Duplicate best stack</Button>{msg && <p role="status" className={cx('mt-2 text-[0.78rem]', msg.ok ? 'text-warn' : 'text-accent')}>{msg.t}</p>}
    </section>
  );
}

export function AimStatus() {
  const a = useSim((s) => s.aim), name = useSim((s) => s.players.find((p) => p.id === a?.targetId)?.name), trig = a?.trigger.state ?? 'off';
  const rows: [string, string, string?][] = [['Target', name ?? 'None', name && 'text-accent'], ['Offset', name ? `${a!.error.toFixed(1)}°` : '-'], ['Aim assist', a?.active ? 'Correcting' : 'Waiting', a?.active ? 'text-ok' : ''], ['Triggerbot', trig.charAt(0).toUpperCase() + trig.slice(1)]];
  return <dl className="mt-3 divide-y divide-white/[0.05]">{rows.map(([k, v, c]) => <div key={k} className="flex justify-between py-1.5"><dt className="text-dim">{k}</dt><dd className={cx('num text-[0.8rem]', c)}>{v}</dd></div>)}</dl>;
}

/** Built-in capture feed: the game image as a recording would contain it. */
export function CaptureFeed({ className }: { className?: string }) {
  const paint = useCallback<Paint>((c, w, h, world) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    if (!(world instanceof World) || !engine.canvas.width) return;
    const k = Math.min(w / engine.canvas.width, h / engine.canvas.height), W = engine.canvas.width * k, H = engine.canvas.height * k;
    c.drawImage(engine.canvas, (w - W) / 2, (h - H) / 2, W, H);
    if (!getSettings().visuals.hideFromCapture) c.drawImage(engine.overlay, (w - W) / 2, (h - H) / 2, W, H);
  }, []);
  return <LiveCanvas paint={paint} className={className} label="Capture feed" />;
}
