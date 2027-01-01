import { useCallback, useEffect, useRef, useState } from 'react';
import { ACESFilmicToneMapping, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { engine } from '@/engine/Engine';
import { drawEsp } from '@/overlay/esp';
import { Projector } from '@/overlay/project';
import { CharacterMesh } from '@/render/characters';
import { Bot } from '@/sim/world/Bot';
import type { SimWorld, View } from '@/sim/world/types';
import { getSettings } from '@/store/settings';
import { Segmented, cx } from '@/ui/controls';
import { LiveCanvas, type Paint } from '@/ui/views';

/** Rotating model with the real ESP renderer on top, so every setting is visible at once. */
export function EspPreview({ className }: { className?: string }) {
  const gl = useRef<HTMLCanvasElement>(null), bot = useRef<Bot>(null), turn = useRef(0.5), drag = useRef(false);
  const [state, setState] = useState<'visible' | 'occluded'>('visible');
  bot.current ??= (() => { const b = new Bot('N-00', 'Kestrel', 'BRAVO', 'patrol', 2); b.health = 78; b.aiming = true; b.vis.distance = 24.6; return b; })();
  const st = useRef(state);
  st.current = state;
  const view = useRef<View>({ x: 0, y: 1.05, z: 3.5, yaw: 0, pitch: -0.02, roll: 0, fov: 40 });

  useEffect(() => {
    const el = gl.current!, r = new WebGLRenderer({ canvas: el, alpha: true, antialias: true }), scene = new Scene(), cam = new PerspectiveCamera(40, 1, 0.1, 20), b = bot.current!;
    r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.5;
    const key = new DirectionalLight('#fff1e0', 2.4), rim = new DirectionalLight(getSettings().interface.accent, 3.2), rim2 = new DirectionalLight('#8fb4e0', 1.6);
    key.position.set(1.5, 2.5, 3); rim.position.set(-2.5, 1.5, -2); rim2.position.set(2.5, 2, -2);
    scene.add(new HemisphereLight('#aebccb', '#2c2a28', 1.1), key, rim, rim2);
    const mesh = new CharacterMesh(b.rig, b.team).addTo(scene);
    let acc = 0;
    const off = engine.onFrame((_, time, dt) => {
      acc += dt;
      if (acc < 1 / 40) return;
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const d = Math.min(2, devicePixelRatio || 1);
      if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) { r.setPixelRatio(d); r.setSize(w, h, false); }
      if (!drag.current) turn.current += acc * 0.4;
      b.yaw = Math.PI + Math.sin(turn.current) * 0.9;
      b.syncRoot(); b.rig.update(acc, b.rigInput(Math.sin(time * 0.7) * 0.25)); acc = 0;
      mesh.update(1);
      const v = view.current;
      // Narrow frames need more distance to keep labels in view.
      v.z = 3.5 * Math.max(1, (h / w) * 0.72);
      cam.position.set(v.x, v.y, v.z); cam.rotation.set(v.pitch, 0, 0); cam.aspect = w / h; cam.updateProjectionMatrix();
      r.render(scene, cam);
    });
    return () => { off(); mesh.dispose(); r.dispose(); r.forceContextLoss(); };
  }, []);

  const p = useRef(new Projector());
  const paint = useCallback<Paint>((c, w, h) => {
    const b = bot.current!, v = getSettings().visuals, vis = st.current === 'visible';
    b.vis.los = vis; b.vis.state = st.current;
    c.clearRect(0, 0, w, h);
    const world = { bots: [b], viewerId: null, viewerTeam: 'ALPHA' } as unknown as SimWorld;
    drawEsp(c, p.current.set(view.current, w, h), world, { ...v, team: v.team === 'friendlies' ? 'all' : v.team, maxDistance: 999, visibility: { ...v.visibility, offscreen: false } }, { selectedId: null, time: 0 });
  }, []);
  return (
    <div className={cx('flex min-h-0 flex-col', className)}>
      <div className="relative min-h-0 flex-1 cursor-grab touch-none overflow-hidden rounded-lg border border-white/8 bg-[radial-gradient(65%_55%_at_50%_45%,#242c38,#0b0e13)] active:cursor-grabbing"
        onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (drag.current) turn.current += e.movementX * 0.012; }} onPointerUp={() => { drag.current = false; }} onPointerCancel={() => { drag.current = false; }}>
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(#ffffff08_1px,transparent_1px),linear-gradient(90deg,#ffffff08_1px,transparent_1px)] bg-[size:1.6rem_1.6rem] [mask-image:radial-gradient(60%_60%_at_50%_50%,#000,transparent)]" />
        <div aria-hidden className="absolute bottom-[7%] left-1/2 h-[7%] w-[46%] -translate-x-1/2 rounded-[50%] bg-black/60 blur-md" />
        <canvas ref={gl} className="absolute inset-0 h-full w-full" /><LiveCanvas paint={paint} label="ESP preview" className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>
      <Segmented className="mt-2" label="Preview state" value={state} onChange={setState} options={{ visible: <><i className="dot size-1.5 text-ok" />Visible</>, occluded: <><i className="dot size-1.5 text-accent" />Behind cover</> }} />
    </div>
  );
}
