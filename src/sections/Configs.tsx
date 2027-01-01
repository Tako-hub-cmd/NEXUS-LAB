import { Check, Copy, Download, FileJson, FolderCog, Pencil, Plus, RotateCcw, Save, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { MAX_NAME } from '@/core/config';
import { useApp } from '@/store/app';
import { createConfig, deleteConfig, duplicateConfig, exportConfig, importConfig, loadConfig, renameConfig, resetProfile, saveConfig, useActiveConfig, useConfigDirty, useConfigs } from '@/store/configs';
import { useSettings } from '@/store/settings';
import { profileOf } from '@/core/settings';
import { toast } from '@/store/toast';
import { Button, Tip, cx } from '@/ui/controls';
import { Panel } from '@/ui/Panel';

const when = (t: number): string => new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function NameInput({ initial, onDone, label }: { initial: string; onDone: (v: string | null) => void; label: string }) {
  const [v, set] = useState(initial);
  return <form className="flex min-w-0 flex-1 items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onDone(v); }}><span className="field min-w-0 flex-1"><input autoFocus type="text" aria-label={label} value={v} maxLength={MAX_NAME} onFocus={(e) => e.target.select()} onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') onDone(null); }} className="w-full min-w-0 bg-transparent outline-none" /></span><Button type="submit" icon={Check} aria-label="Confirm" disabled={!v.trim()} /><Button icon={X} aria-label="Cancel" onClick={() => onDone(null)} /></form>;
}

/** Leaves that differ between the live settings and a stored profile. */
function diff(a: unknown, b: unknown, path = ''): [string, unknown, unknown][] {
  if (typeof a !== 'object' || a === null) return a === b ? [] : [[path, a, b]];
  return Object.keys(a).flatMap((k) => diff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], path ? `${path}.${k}` : k));
}
const show = (v: unknown): string => (v === true ? 'on' : v === false ? 'off' : String(v));

export default function Configs() {
  const { configs } = useConfigs(), active = useActiveConfig(), dirty = useConfigDirty(), [picked, setPicked] = useState(active.id), [edit, setEdit] = useState<string | 'new' | null>(null), [confirm, setConfirm] = useState<string | null>(null), [errors, setErrors] = useState<string[]>([]), [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null), cur = configs.find((c) => c.id === picked) ?? active, mode = useApp((s) => s.mode), live = useSettings((s) => s.settings), d = diff(profileOf(live), cur.profile);
  const read = async (f?: File): Promise<void> => {
    setErrors([]);
    if (!f) return;
    if (f.size > 200_000) { setErrors(['The file is larger than 200 kB.']); return; }
    const r = importConfig(await f.text());
    if ('errors' in r) { setErrors(r.errors); toast('Import failed', 'error'); } else toast(`“${r.name}” imported`);
  };
  const save = (id: string): void => { const e = exportConfig(id); if (!e) return; const a = document.createElement('a'), u = URL.createObjectURL(new Blob([e.text], { type: 'application/json' })); a.href = u; a.download = e.filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); toast(`${e.filename} exported`); };
  return (
    <div className="grid h-full grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-4 max-[1100px]:h-auto max-[1100px]:grid-cols-1" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files[0]); }}>
      <Panel icon={FolderCog} title="Config Manager" subtitle="Stored in this browser only." className={cx(over && 'outline-2 outline-dashed outline-accent')} body="flex min-h-80 flex-col" action={<div className="flex gap-2"><input ref={file} type="file" accept=".json,application/json" hidden data-testid="import" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} /><Button icon={Upload} onClick={() => file.current!.click()}>Import</Button><Button variant="accent" icon={Plus} onClick={() => setEdit('new')}>New</Button></div>}>
        {edit === 'new' && <div className="flex border-b border-white/6 p-3"><NameInput label="New configuration name" initial="My configuration" onDone={(v) => { setEdit(null); if (v) { const c = createConfig(v); setPicked(c.id); toast(`“${c.name}” created from current settings`); } }} /></div>}
        {errors.length > 0 && <div role="alert" className="m-3 rounded-md border border-accent/40 bg-accent/10 p-3 text-[0.82rem]"><p className="font-semibold">The file was not imported</p><ul className="mt-1 list-disc pl-5 text-[#d9c0c2]">{errors.slice(0, 6).map((e) => <li key={e}>{e}</li>)}</ul></div>}
        <ul className="min-h-0 flex-1 overflow-auto p-2">
          {configs.map((c) => (
            <li key={c.id} className={cx('t-ui group relative flex min-h-[3.4rem] items-center gap-3 rounded-lg max-[899px]:flex-wrap max-[899px]:py-2 px-3 transition-colors', c.id === cur.id ? 'bg-white/[0.055] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]' : 'hover:bg-white/[0.03]')}>
              {edit === c.id ? <NameInput label="Configuration name" initial={c.name} onDone={(v) => { setEdit(null); if (v && renameConfig(c.id, v)) toast('Renamed'); }} /> : <>
                <button type="button" onClick={() => setPicked(c.id)} className="flex min-w-0 flex-1 items-center gap-3.5 self-stretch text-left max-[899px]:min-w-full"><FileJson size="1.5rem" strokeWidth={1.5} className={c.id === active.id ? 'text-accent' : 'text-mute'} /><span className="min-w-0"><b className="block truncate font-semibold">{c.name}</b><span className="text-[0.76rem] text-mute"><span className="capitalize">{c.mode}</span>, changed {when(c.updatedAt)}</span></span></button>
                {c.id === active.id && <span className="badge"><i className={cx('dot size-1.5', dirty ? 'text-warn' : 'text-ok')} />{dirty ? 'Modified' : 'Active'}</span>}
                <span className="flex opacity-0 transition-opacity max-[899px]:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100"><Tip text="Rename"><Button variant="ghost" icon={Pencil} aria-label={`Rename ${c.name}`} onClick={() => setEdit(c.id)} /></Tip><Tip text="Duplicate"><Button variant="ghost" icon={Copy} aria-label={`Duplicate ${c.name}`} onClick={() => { duplicateConfig(c.id); toast('Duplicated'); }} /></Tip><Tip text="Export"><Button variant="ghost" icon={Download} aria-label={`Export ${c.name}`} onClick={() => save(c.id)} /></Tip>
                  {confirm === c.id ? <Button variant="accent" onBlur={() => setConfirm(null)} autoFocus onClick={() => { setConfirm(null); if (deleteConfig(c.id)) toast(`“${c.name}” deleted`); }}>Delete?</Button> : <Tip text={configs.length > 1 ? 'Delete' : 'The last configuration cannot be deleted'}><Button variant="ghost" icon={Trash2} aria-label={`Delete ${c.name}`} disabled={configs.length < 2} onClick={() => setConfirm(c.id)} /></Tip>}</span>
                <Button onClick={() => { setPicked(c.id); loadConfig(c.id); toast(`“${c.name}” loaded`); }}>Load</Button></>}
            </li>))}
        </ul>
        <div className="flex flex-wrap items-center gap-2 border-t border-white/8 bg-black/20 px-4 py-2.5"><Button icon={Save} variant={dirty ? 'accent' : undefined} disabled={!dirty} onClick={() => { saveConfig(active.id); toast(`“${active.name}” saved`); }}>Save to “{active.name}”</Button><Button icon={RotateCcw} className="ml-auto" onClick={() => { resetProfile(); toast('Settings reset to defaults', 'info'); }}>Reset to defaults</Button></div>
      </Panel>
      <Panel icon={FileJson} title={cur.name} subtitle={d.length || mode !== cur.mode ? `${d.length + Number(mode !== cur.mode)} differences to the current settings` : 'Identical to the current settings'} body="overflow-auto px-5 py-3" i={1}>
        {d.length > 0 || mode !== cur.mode ? <table className="w-full text-[0.8rem]"><thead className="text-left text-dim"><tr><th className="py-1.5 font-medium">Setting</th><th className="font-medium">Current</th><th className="font-medium">In file</th></tr></thead><tbody className="divide-y divide-white/[0.045]">{mode !== cur.mode && <tr><td className="py-1.5">mode</td><td className="num">{mode}</td><td className="num text-accent">{cur.mode}</td></tr>}{d.map(([p, a, b]) => <tr key={p}><td className="py-1.5 text-[#cdd5dd]">{p}</td><td className="num text-dim">{show(a)}</td><td className="num text-accent">{show(b)}</td></tr>)}</tbody></table>
          : <div className="grid h-full min-h-40 place-items-center text-center text-mute"><span><Check size="2rem" strokeWidth={1.4} className="mx-auto mb-2 text-ok" />Loading this configuration would change nothing.</span></div>}
      </Panel>
    </div>
  );
}
