import { BookOpen, Check, CircleHelp, Eye, EyeOff, Flag, GraduationCap, Pause, Play, RotateCcw, Scale, ShieldAlert, Shield, UserRound, Video, X, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { engine } from '@/engine/Engine';
import { useSim } from '@/engine/store';
import { QUIZ, SCENARIOS, VERDICTS, type Verdict } from '@/features/detection/scenarios';
import { loadClip, seek, setCam, setPlaying, setSpeed, studio, syncReview, useReview } from '@/features/detection/state';
import { RadarCanvas } from '@/features/shared';
import { rgba } from '@/overlay/esp';
import { hiddenTracking } from '@/sim/world/ScenarioWorld';
import { getSettings, useSettings } from '@/store/settings';
import { log } from '@/store/log';
import { Button, Segmented, Select, cx } from '@/ui/controls';
import { Panel } from '@/ui/Panel';
import { LiveCanvas, Viewport, type Paint } from '@/ui/views';

/** Evidence strip: crosshair error over time, with the phases in which the opponent was hidden. */
function Timeline({ reveal }: { reveal: boolean }) {
  const clip = useReview((s) => s.clip), t = useReview((s) => s.t);
  const paint = useCallback<Paint>((c, w, h) => {
    const s = studio(), k = s.track, acc = getSettings().interface.accent;
    c.clearRect(0, 0, w, h);
    if (!k || !s.clip) return;
    const n = k.error.length, H = h - 6;
    if (reveal) {
      for (let x = 0; x < w; x++) { const i = Math.floor((x / w) * (n - 1)), close = k.error[i]! < 4; c.fillStyle = k.los[i] ? 'rgba(72,199,142,.16)' : close ? rgba(acc, 0.3) : 'rgba(255,255,255,.035)'; c.fillRect(x, 0, 1.5, h); }
      c.beginPath(); for (let x = 0; x <= w; x += 2) { const e = Math.min(1, k.error[Math.floor((x / w) * (n - 1))]! / 45), y = 4 + e * (H - 6); if (x) c.lineTo(x, y); else c.moveTo(x, y); }
      c.strokeStyle = '#e5eaf0'; c.lineWidth = 1.5; c.stroke();
    } else { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(0, h / 2 - 2, w, 4); c.fillStyle = acc; c.fillRect(0, h / 2 - 2, (s.t / s.clip.duration) * w, 4); }
    const x = (s.t / s.clip.duration) * w; c.fillStyle = '#fff'; c.fillRect(x - 1, 0, 2, h); c.beginPath(); c.arc(x, h / 2, 5, 0, 7); c.fill();
  }, [reveal]);
  if (!clip) return null;
  return (
    <div>
      <div className={cx('relative rounded border border-white/8 bg-black/30', reveal ? 'h-14' : 'h-7')}><LiveCanvas paint={paint} label="Timeline" className="absolute inset-0 h-full w-full" /><input type="range" aria-label="Playback position" min={0} max={clip.duration} step={0.02} value={t} onPointerDown={() => setPlaying(false)} onChange={(e) => { setPlaying(false); seek(Number(e.target.value)); }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" /></div>
      {reveal && <><div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[0.74rem] text-dim"><span className="flex items-center gap-1.5"><i className="h-2 w-3 bg-ok/40" />Opponent visible</span><span className="flex items-center gap-1.5"><i className="h-2 w-3 bg-accent/50" />Hidden, crosshair within 4°</span><span className="flex items-center gap-1.5"><i className="h-[2px] w-3 bg-white" />Crosshair accuracy, higher is closer</span></div>
        <div className="mt-2 flex flex-wrap gap-1.5">{clip.marks.map((m) => <button key={m.t} type="button" onClick={() => { setPlaying(false); seek(m.t); }} className={cx('badge transition-colors hover:border-accent/60 hover:text-white', t >= m.t && 'border-accent/50')}><Flag size="1em" className="text-accent" /><span className="num">{m.t.toFixed(1)}s</span>{m.text}</button>)}</div></>}
    </div>
  );
}

function Player({ reveal, espAllowed = true, radar }: { reveal: boolean; espAllowed?: boolean; radar?: boolean }) {
  const r = useReview(), prep = useSim((s) => s.preparing === 'studio'), esp = r.esp && espAllowed;
  return (
    <>
      <div className="relative min-h-72 flex-1 overflow-hidden rounded-lg border border-white/8">
        <Viewport world="studio" className="absolute inset-0" opts={{ esp: () => { const s = useReview.getState(); return s.esp && espAllowed; }, crosshair: r.cam === 'pov' }} />
        {espAllowed && <Segmented className="glass !absolute left-3 top-3 w-64" label="View" value={esp ? 'esp' : 'normal'} onChange={(v) => useReview.setState({ esp: v === 'esp' })} options={{ normal: <><EyeOff size="1.1em" />Normal View</>, esp: <><Eye size="1.1em" />ESP View</> }} />}
        <Segmented className="glass !absolute right-3 top-3 w-56 max-[899px]:top-12" label="Camera" value={r.cam} onChange={setCam} options={{ pov: <><UserRound size="1.1em" />Player</>, spectator: <><Video size="1.1em" />Spectator</> }} />
        {radar && esp && <div className="glass absolute bottom-3 left-3 size-44 overflow-hidden rounded-lg border border-white/15"><RadarCanvas className="h-full w-full" /></div>}
        <span className={cx('glass absolute bottom-3 right-3 rounded-md border px-2.5 py-1 text-[0.76rem] font-semibold', esp ? 'border-accent/50 text-accent' : 'border-white/12 text-dim')}>{esp ? 'Shows hidden information' : r.cam === 'pov' ? 'What a clean client shows' : 'What a spectator sees'}</span>
      </div>
      <div className="mt-3 flex items-center gap-2"><Button variant="accent" icon={r.playing ? Pause : Play} aria-label={r.playing ? 'Pause clip' : 'Play clip'} disabled={prep} onClick={() => setPlaying(!r.playing)} /><Button icon={RotateCcw} aria-label="Restart clip" onClick={() => { seek(0); setPlaying(true); }} /><div className="min-w-0 flex-1">{!reveal && <Timeline reveal={false} />}</div><span className="num text-[0.8rem] text-dim">{r.t.toFixed(1)} / {r.clip?.duration.toFixed(1)} s</span><Select className="w-20" label="Playback speed" value={String(r.speed)} options={{ 0.25: '0.25x', 0.5: '0.5x', 1: '1x' } as Record<string, string>} onChange={(v) => setSpeed(Number(v))} /></div>
      {reveal && <div className="mt-3"><Timeline reveal /></div>}
    </>
  );
}

const Points = ({ icon: I, title, items, tone }: { icon: LucideIcon; title: string; items: string[]; tone: string }) => <section><h3 className="flex items-center gap-2 font-semibold"><I size="1.15em" className={tone} />{title}</h3><ul className="mt-1.5 space-y-1.5 text-[0.84rem] leading-snug text-[#b8c2cc]">{items.map((t) => <li key={t} className="relative pl-4 before:absolute before:left-1 before:top-[0.55em] before:size-1 before:rounded-full before:bg-mute">{t}</li>)}</ul></section>;

function Scenarios() {
  const [i, setI] = useState(0), [v, setV] = useState<'assisted' | 'legit'>('assisted'), s = SCENARIOS[i]!, clip = s.clips[v];
  useEffect(() => loadClip(clip), [clip]);
  const m = useMemo(() => hiddenTracking(studio().trackOf(clip)), [clip]);
  return (
    <div className="grid h-full grid-cols-[15.5rem_minmax(0,1fr)_21rem] gap-4 max-[1250px]:grid-cols-[minmax(0,1fr)_19rem] max-[900px]:h-auto max-[900px]:grid-cols-1">
      <Panel icon={BookOpen} title="Scenarios" body="p-2 overflow-auto" className="max-[1250px]:col-span-full max-[1250px]:max-h-44">{SCENARIOS.map((x, n) => <button key={x.id} type="button" aria-current={n === i || undefined} onClick={() => setI(n)} className={cx('t-ui flex w-full gap-3 rounded-lg px-3 py-2.5 text-left transition-colors', n === i ? 'bg-accent/14 shadow-[inset_2px_0_0_var(--accent)]' : 'hover:bg-white/[0.035]')}><span className={cx('num pt-px font-bold', n === i ? 'text-accent' : 'text-mute')}>{n + 1}</span><span><b className="block font-semibold leading-snug">{x.title}</b><span className="text-[0.78rem] text-mute">{x.short}</span></span></button>)}</Panel>
      <Panel className="overflow-hidden" body="flex flex-col p-3 overflow-auto" i={1}><div className="mb-3 flex items-center gap-4 max-[899px]:flex-wrap"><p className="min-w-0 flex-1 text-[0.86rem] leading-snug text-[#c3ccd5]">{s.description}</p><Segmented className="w-72 shrink-0" label="Variant" value={v} onChange={setV} options={{ assisted: 'With hidden info', legit: 'Ordinary play' }} /></div><Player reveal radar={s.radar} /></Panel>
      <Panel icon={ShieldAlert} title="Reading the clip" body="space-y-4 overflow-auto p-4" i={2}>
        <div className="well grid grid-cols-2 p-3"><div><p className="num text-2xl font-bold">{m.seconds.toFixed(1)}<span className="text-sm text-dim"> s</span></p><p className="text-[0.76rem] text-dim">on a hidden opponent</p></div><div><p className="num text-2xl font-bold">{Math.round(m.share)}<span className="text-sm text-dim"> %</span></p><p className="text-[0.76rem] text-dim">of the hidden time</p></div></div>
        <Points icon={Eye} title="What an observer may see" tone="text-info" items={s.sees} /><Points icon={ShieldAlert} title="What may be suspicious" tone="text-accent" items={s.suspicious} /><Points icon={Scale} title="Other explanations" tone="text-ok" items={s.innocent} />
        <section className="rounded-lg border border-warn/25 bg-warn/[0.06] p-3 text-[0.84rem] leading-snug"><b className="font-semibold text-warn">Limits</b><p className="mt-1 text-[#cfc8b6]">{s.limits}</p></section>
      </Panel>
    </div>
  );
}

function Quiz() {
  const [n, setN] = useState(0), [answers, setAnswers] = useState<Verdict[]>([]), q = QUIZ[Math.min(n, QUIZ.length - 1)]!, given = answers[n], done = n >= QUIZ.length, ok = answers.filter((a, i) => a === QUIZ[i]!.answer).length;
  useEffect(() => { useReview.setState({ esp: false }); loadClip(q.clip); }, [q]);
  const answer = (v: Verdict): void => { if (given) return; setAnswers([...answers, v]); if (n === QUIZ.length - 1) log('system', `Detection quiz completed: ${ok + Number(v === q.answer)} of ${QUIZ.length} correct`); };
  const again = (): void => { setAnswers([]); setN(0); };
  const stats: [string, ReactNode][] = [['Correct', ok], ['Answered', `${answers.length} / ${QUIZ.length}`], ['Accuracy', answers.length ? `${Math.round((ok / answers.length) * 100)}%` : 'None yet']];
  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_23rem] gap-4 max-[1000px]:h-auto max-[1000px]:grid-cols-1">
      <Panel className="overflow-hidden" body="flex flex-col p-3"><Player reveal={!!given} espAllowed={!!given} /></Panel>
      <Panel icon={GraduationCap} title="Quiz" subtitle={done ? 'Completed' : `Situation ${n + 1} of ${QUIZ.length}`} body="flex flex-col overflow-auto p-4" i={1}>
        <div role="progressbar" aria-label="Quiz progress" aria-valuenow={answers.length} aria-valuemax={QUIZ.length} className="flex gap-1">{QUIZ.map((x, i) => <i key={i} className={cx('h-1.5 flex-1 rounded-sm transition-colors', answers[i] ? (answers[i] === x.answer ? 'bg-ok' : 'bg-accent') : i === n ? 'bg-white/40' : 'bg-white/10')} />)}</div>
        <dl className="my-4 grid grid-cols-3 divide-x divide-white/8 text-center">{stats.map(([k, v]) => <div key={k}><dd className="num text-lg font-bold">{v}</dd><dt className="text-[0.76rem] text-dim">{k}</dt></div>)}</dl>
        {done ? <div className="well p-5 text-center"><p className="text-lg font-bold">{ok} of {QUIZ.length} correct</p><p className="mt-2 leading-snug text-dim">{ok >= 7 ? 'You separate patterns from single incidents very well.' : ok >= 4 ? 'Solid. Look again at the inconclusive cases: missing context matters more than how odd a clip looks.' : 'Work through the scenarios once more and compare both variants.'}</p><Button variant="accent" icon={RotateCcw} className="mt-4" onClick={again}>Start again</Button></div> : <>
          <p className="text-dim">Context</p><p className="mt-1 leading-snug">{q.context}</p><p className="mb-2 mt-4 font-semibold">How do you judge the reviewed player?</p>
          <div className="grid gap-2">{(Object.keys(VERDICTS) as Verdict[]).map((v) => { const right = given && v === q.answer, wrong = given === v && !right, I = right ? Check : wrong ? X : { normal: Shield, suspicious: ShieldAlert, inconclusive: CircleHelp }[v]; return <button key={v} type="button" disabled={!!given} onClick={() => answer(v)} className={cx('btn !h-11 !justify-start !px-4', right && '!border-ok/70 !bg-ok/15 !text-white !opacity-100', wrong && '!border-accent/70 !bg-accent/15 !text-white !opacity-100')}><I size="1.25em" className={right ? 'text-ok' : wrong ? 'text-accent' : 'text-dim'} />{VERDICTS[v]}</button>; })}</div>
          {given && <div role="status" className="well mt-4 p-3.5 [animation:enter_var(--dur)]"><p className={cx('font-semibold', given === q.answer ? 'text-ok' : 'text-accent')}>{given === q.answer ? 'Correct' : `Not quite. Better: ${VERDICTS[q.answer]}`}</p><p className="mt-1 text-[0.86rem] leading-snug text-[#bdc6d0]">{q.why}</p><Button variant="accent" className="mt-3 w-full" onClick={() => setN(n + 1)}>{n === QUIZ.length - 1 ? 'Show result' : 'Next situation'}</Button></div>}
          {!given && <p className="mt-3 text-[0.78rem] text-mute">ESP view and the analysis unlock after your answer.</p>}</>}
      </Panel>
    </div>
  );
}

export default function Detection() {
  const [tab, setTab] = useState<'scenarios' | 'quiz'>('scenarios');
  useEffect(() => engine.onFrame(syncReview), []);
  const mode = useSettings((s) => s.settings.visuals.enabled);
  return (
    <div className="flex h-full flex-col gap-3 max-[900px]:h-auto">
      <div className="panel flex shrink-0 items-center gap-4 px-4 py-2.5 max-[899px]:flex-wrap"><Shield size="1.5rem" className="text-accent" strokeWidth={1.7} /><p className="min-w-0 flex-1 text-[0.86rem] leading-snug text-dim max-[899px]:min-w-52"><b className="font-semibold text-white">One clip is never proof.</b> Sound, team calls and game knowledge explain a lot. Look for repeated patterns, and leave the decision to people with the full data.{!mode && <span className="text-warn"> Visuals are switched off, so ESP View shows nothing.</span>}</p><Segmented className="w-64" label="Detection Lab section" value={tab} onChange={setTab} options={{ scenarios: 'Scenarios', quiz: 'Quiz' }} /></div>
      <div className="min-h-0 flex-1">{tab === 'scenarios' ? <Scenarios /> : <Quiz />}</div>
    </div>
  );
}
