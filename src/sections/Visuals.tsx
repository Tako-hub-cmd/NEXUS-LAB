import { Eye, MonitorPlay, ScanFace } from 'lucide-react';
import { GroupColumns, SearchField, useFeatureSearch } from '@/features/controls';
import { EspPreview } from '@/features/EspPreview';
import { useSetting } from '@/ui/bound';
import { Toggle } from '@/ui/controls';
import { Panel, StatusBadge } from '@/ui/Panel';
import { Viewport } from '@/ui/views';
import { useSim } from '@/engine/store';

export default function Visuals() {
  const [on, set] = useSetting<boolean>('visuals.enabled'), { query, setQuery, results } = useFeatureSearch(), n = useSim((s) => s.players.filter((p) => p.vis === 'visible').length);
  return (
    <div className="grid h-full grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4 max-[1100px]:h-auto max-[1100px]:grid-cols-1">
      <Panel icon={Eye} title="Visuals" subtitle="Enhance your vision." body="overflow-auto p-2.5" action={<div className="flex flex-wrap items-center gap-4 pr-2"><SearchField value={query} onChange={setQuery} placeholder="Search settings" className="w-48" /><span className="text-[#b4bdc8]">Master Switch</span><Toggle large value={on} onChange={set} label="Visuals master switch" /></div>}>{results ?? <GroupColumns tab="visuals" />}</Panel>
      <div className="grid min-h-0 grid-rows-[minmax(0,1fr)_minmax(0,1.15fr)] max-[1100px]:grid-rows-[20rem_26rem] gap-4">
        <Panel icon={MonitorPlay} title="Live View" subtitle="Changes apply instantly." action={<StatusBadge on={n > 0} label={`${n} visible`} />} className="overflow-hidden" body="relative min-h-60" i={1}><Viewport className="absolute inset-0" opts={{ weapon: false, crosshair: false }} /></Panel>
        <Panel icon={ScanFace} title="Preview" subtitle="Drag to rotate." body="p-3" i={2}><EspPreview className="h-full" /></Panel>
      </div>
    </div>
  );
}
