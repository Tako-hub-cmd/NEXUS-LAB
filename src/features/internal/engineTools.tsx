import { ArrowDownLeft, ArrowUpRight, ChevronRight, Pause, Play, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { COMMANDS, execute } from '@/engine/console';
import { engine } from '@/engine/Engine';
import type { Hook } from '@/engine/hooks';
import { PACKETS, decode, type Packet, type PacketType } from '@/sim/net';
import { Button, Select, Toggle, cx } from '@/ui/controls';

/** Calls `fn` four times a second while mounted. */
function usePoll(fn: () => void): void {
  const f = useRef(fn); f.current = fn;
  useEffect(() => { f.current(); const t = setInterval(() => f.current(), 250); return () => clearInterval(t); }, []);
}

export function HookTable() {
  const [rows, set] = useState<Hook[]>([]), grid = { gridTemplateColumns: '2.6rem minmax(0,1.3fr) minmax(0,1fr) 5rem 5.4rem minmax(0,1.3fr)' };
  usePoll(() => set(engine.hooks.read(performance.now())));
  return (
    <section className="well flex h-full min-h-72 flex-col"><div className="flex items-center gap-3 border-b border-white/6 px-4 py-2.5"><p className="min-w-0 flex-1 text-[0.8rem] text-dim">Wraps a method of this simulation and measures every call. Switching it off restores the original.</p><Button onClick={() => engine.hooks.clear()} disabled={!rows.some((r) => r.on)}>Unhook all</Button></div>
      <div className="grid h-8 shrink-0 items-center gap-3 border-b border-white/6 px-4 text-[0.75rem] font-medium text-dim" style={grid}>{['Hook', 'Method', 'Purpose', 'Calls/s', 'Average', 'Last arguments'].map((h) => <span key={h}>{h}</span>)}</div>
      <div className="min-h-0 flex-1 overflow-auto">{rows.map((h) => <div key={h.id} style={grid} className={cx('grid h-9 items-center gap-3 border-b border-white/[0.04] px-4 text-[0.8rem]', h.on && 'bg-accent/[0.06]')}><Toggle label={`Hook ${h.id}`} value={h.on} onChange={() => { engine.hooks.toggle(h.id); set(engine.hooks.read(0)); }} /><span className="num truncate pl-2"><span className="text-dim">{h.module}.</span><b className="font-semibold text-white">{h.id.split('.')[1]}</b></span><span className="truncate text-dim">{h.note}</span><span className="num">{h.on ? h.rate : '-'}</span><span className="num">{h.on ? `${h.us.toFixed(1)} µs` : '-'}</span><span className="num truncate text-[0.74rem] text-mute">{h.on ? h.last || '()' : '-'}</span></div>)}</div>
    </section>
  );
}

interface Line { kind: 'in' | 'out' | 'err'; text: string }
let history: string[] = [], saved: Line[] = [{ kind: 'out', text: 'Script console of the simulation. Type help for all commands.' }];

export function Console() {
  const [lines, setLines] = useState(saved), [v, setV] = useState(''), at = useRef(-1), box = useRef<HTMLDivElement>(null);
  useEffect(() => { saved = lines; box.current!.scrollTop = 1e6; }, [lines]);
  const hint = v && !v.includes(' ') ? Object.keys(COMMANDS).find((c) => c.startsWith(v.toLowerCase()) && c !== v.toLowerCase()) : undefined;
  const run = (t: string): void => { if (!t.trim()) return; const r = execute(t); history = [t, ...history].slice(0, 40); at.current = -1; setV(''); setLines((l) => [...l, { kind: 'in' as const, text: t }, ...r.out.map((text): Line => ({ kind: r.ok ? 'out' : 'err', text }))].slice(-300)); };
  return (
    <section className="well flex h-full min-h-72 flex-col overflow-hidden"><div className="flex flex-wrap items-center gap-1.5 border-b border-white/6 p-2.5">{['players', 'entities', 'flags', 'entity N-01', 'spawn bravo combat', 'get movement.speedFactor'].map((c) => <Button key={c} className="num !h-7 !px-2.5 !text-[0.74rem]" onClick={() => run(c)}>{c}</Button>)}<Button className="ml-auto !h-7" icon={Trash2} aria-label="Clear console" onClick={() => setLines([])} /></div>
      <div ref={box} role="log" aria-label="Console output" className="num min-h-0 flex-1 select-text overflow-auto whitespace-pre bg-black/35 px-4 py-3 text-[0.78rem] leading-[1.55]">{lines.map((l, i) => <p key={i} className={l.kind === 'in' ? 'text-white before:mr-2 before:text-accent before:content-[">"]' : l.kind === 'err' ? 'text-accent' : 'text-[#aeb9c5]'}>{l.text || ' '}</p>)}</div>
      <label className="flex h-10 shrink-0 items-center gap-2 border-t border-white/8 bg-black/30 px-3"><ChevronRight size="1.1em" className="text-accent" /><span className="relative flex-1"><input autoFocus type="text" spellCheck={false} aria-label="Console command" placeholder="Command" value={v} onChange={(e) => setV(e.target.value)} className="num relative w-full bg-transparent text-[0.82rem] outline-none placeholder:text-mute" onKeyDown={(e) => {
        if (e.key === 'Enter') run(v); else if (e.key === 'Tab' && hint) { e.preventDefault(); setV(`${hint} `); }
        else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); at.current = Math.max(-1, Math.min(history.length - 1, at.current + (e.key === 'ArrowUp' ? 1 : -1))); setV(history[at.current] ?? ''); }
      }} />{hint && <span aria-hidden className="num pointer-events-none absolute left-0 top-0 text-[0.82rem] text-mute"><span className="invisible">{v}</span>{hint.slice(v.length)}</span>}</span>{hint && <span className="kbd">Tab</span>}</label>
    </section>
  );
}

const hex = (b: Uint8Array): string[] => Array.from({ length: Math.ceil(b.length / 16) }, (_, r) => `${(r * 16).toString(16).padStart(4, '0')}  ${Array.from(b.slice(r * 16, r * 16 + 16), (x) => x.toString(16).padStart(2, '0')).join(' ')}`);

export function PacketInspector() {
  const [list, setList] = useState<Packet[]>([]), [live, setLive] = useState(true), [sel, setSel] = useState<Packet | null>(null), [type, setType] = useState<'all' | `${PacketType}`>('all');
  useEffect(() => { const n = engine.compound.net; n.capture = live; return () => { n.capture = false; }; }, [live]);
  usePoll(() => { if (live) setList([...engine.compound.net.packets]); });
  const shown = list.filter((p) => type === 'all' || String(p.type) === type).slice(0, 60), cur = sel ?? shown[0], rows = cur ? decode(cur.bytes) : [], cols = Object.keys(rows[0] ?? {});
  return (
    <section className="well flex h-full min-h-80 flex-col overflow-hidden"><div className="flex items-center gap-2 border-b border-white/6 p-2.5"><Button icon={live ? Pause : Play} onClick={() => setLive(!live)}>{live ? 'Pause' : 'Capture'}</Button><Select className="w-44" label="Packet type" value={type} onChange={(t) => { setType(t); setSel(null); }} options={{ all: 'All packets', ...Object.fromEntries(Object.entries(PACKETS).map(([k, p]) => [k, p.name])) } as Record<'all' | `${PacketType}`, string>} /><span className="ml-auto pr-2 text-[0.76rem] text-dim">Client and simulated server, both on this page</span></div>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(13rem,0.8fr)_minmax(0,1.5fr)]">
        <div role="listbox" aria-label="Packets" className="min-h-0 overflow-auto border-r border-white/6">{shown.map((p) => { const t = PACKETS[p.type], I = t.dir === 'up' ? ArrowUpRight : ArrowDownLeft; return <button key={p.n} type="button" role="option" aria-selected={cur?.n === p.n} onClick={() => setSel(p)} className={cx('num flex h-7 w-full items-center gap-2 border-b border-white/[0.03] px-3 text-left text-[0.75rem]', cur?.n === p.n ? 'bg-accent/15 text-white' : 'text-[#b9c3ce] hover:bg-white/[0.04]')}><I size="1.1em" className={t.dir === 'up' ? 'text-warn' : 'text-info'} /><span className="w-10 text-mute">{p.n}</span><span className="flex-1 truncate">{t.name}</span><span className="text-mute">{p.bytes.length} B</span></button>; })}</div>
        <div className="num min-h-0 select-text overflow-auto p-3 text-[0.74rem]">{cur && <><p className="mb-2 font-sans text-[0.84rem] font-semibold text-white">{PACKETS[cur.type].name}<span className="ml-2 font-normal text-dim">{PACKETS[cur.type].dir === 'up' ? 'Client to server' : 'Server to client'}, {cur.bytes.length} bytes</span></p>
          <table className="w-full text-left"><thead><tr>{cols.map((c) => <th key={c} className="border-b border-white/8 pb-1 pr-3 font-medium text-dim">{c}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c} className="border-b border-white/[0.03] py-0.5 pr-3 text-[#d4dbe3]">{r[c]}</td>)}</tr>)}</tbody></table>
          <pre className="mt-3 rounded-md bg-black/40 p-2.5 leading-[1.5] text-[#8b97a5]">{hex(cur.bytes).join('\n')}</pre></>}</div>
      </div>
    </section>
  );
}
