import { ListFilter, Plus, RotateCcw, Users, UserRound } from 'lucide-react';
import { useState } from 'react';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
import { SearchField } from '@/features/controls';
import { PlayerDetails, PlayerTable } from '@/features/players';
import { BEHAVIORS, TEAM_NAMES, type Behavior, type Team } from '@/sim/world/types';
import { Button, Segmented, Select } from '@/ui/controls';
import { Panel } from '@/ui/Panel';
import { Viewport } from '@/ui/views';

export default function Players() {
  const rows = useSim((s) => s.players), world = useSim((s) => s.worldId), [q, setQ] = useState(''), [team, setTeam] = useState<'all' | Team>('all'), [status, setStatus] = useState<'all' | 'alive' | 'dead' | 'visible'>('all');
  const [nt, setNt] = useState<'auto' | Team>('auto'), [nb, setNb] = useState<keyof typeof BEHAVIORS>('patrol');
  const all = world === 'compound' ? rows : [], s = q.trim().toLowerCase();
  const list = all.filter((p) => (!s || `${p.id} ${p.name} ${p.behavior}`.toLowerCase().includes(s)) && (team === 'all' || p.team === team) && (status === 'all' || (status === 'alive' ? p.alive : status === 'dead' ? !p.alive : p.vis === 'visible')));
  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_20rem] gap-4 max-[1100px]:h-auto max-[1100px]:grid-cols-1">
      <Panel icon={Users} title="Players" subtitle={`${list.length} of ${all.length} entities, updated live`} body="flex min-h-96 flex-col" action={<div className="flex flex-wrap items-center justify-end gap-2"><SearchField value={q} onChange={setQ} placeholder="Search name or ID" className="w-48" /><Segmented className="w-52" label="Team filter" value={team} onChange={setTeam} options={{ all: 'All', ...TEAM_NAMES }} /><Select label="Status filter" value={status} onChange={setStatus} options={{ all: 'Any status', alive: 'Alive', dead: 'Down', visible: 'Visible' }} className="w-32" /></div>}>
        <div className="min-h-0 flex-1 overflow-x-auto"><PlayerTable rows={list} /></div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-white/8 bg-black/20 px-4 py-2.5"><span className="mr-1 flex items-center gap-2 text-dim"><ListFilter size="1.1em" />New bot</span><Select label="New bot team" className="w-32" value={nt} onChange={setNt} options={{ auto: 'Auto team', ...TEAM_NAMES }} /><Select label="New bot behavior" className="w-32" value={nb} onChange={setNb} options={BEHAVIORS} /><Button variant="accent" icon={Plus} disabled={all.length >= 20} onClick={() => engine.spawnBot(nt === 'auto' ? undefined : nt, nb as Behavior)}>Spawn bot</Button><Button className="ml-auto" icon={RotateCcw} onClick={() => engine.resetBots()}>Reset positions</Button></div>
      </Panel>
      <div className="flex min-h-0 flex-col gap-4"><Panel className="h-52 shrink-0 overflow-hidden" body="relative" i={1}><Viewport className="absolute inset-0" opts={{ weapon: false, crosshair: false }} /></Panel><Panel icon={UserRound} title="Details" className="flex-1" body="overflow-auto" i={2}><PlayerDetails /></Panel></div>
    </div>
  );
}
