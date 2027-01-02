import { ACESFilmicToneMapping, PCFShadowMap, Vector3, WebGLRenderer } from 'three';
import type { KeyAction, Settings } from '@/core/settings';
import { baseColor, drawAim, drawCrosshair, drawEsp, passes } from '@/overlay/esp';
import { Projector } from '@/overlay/project';
import { drawAdmin, drawEntities, drawSilent } from '@/overlay/entities';
import { WeaponView } from '@/render/WeaponView';
import { WorldView } from '@/render/WorldView';
import { buildCompound } from '@/sim/map/compound';
import { buildRange } from '@/sim/map/smallMaps';
import { DEG, wrap, yawTo } from '@/sim/math';
import { WEAPON } from '@/sim/Weapon';
import { Pilot } from '@/sim/world/Pilot';
import type { Behavior, Input, SimWorld, Team } from '@/sim/world/types';
import { PLAYER_ID, World } from '@/sim/world/World';
import { setMenuOpen, setMode, useApp } from '@/store/app';
import { log } from '@/store/log';
import { getSettings, setSetting, toggleSetting, useSettings } from '@/store/settings';
import { panic } from '@/store/panic';
import { Sound } from './audio';
import { publish, notice } from './game';
import { Hooks } from './hooks';
import { useSim, type PlayerRow, type WorldId } from './store';

export interface AttachOptions {
  /** Clicking the view gives control of the operator. */
  playable?: boolean;
  /** Suppress overlays, e.g. for the "Normal view" comparison. */
  esp?: () => boolean;
  crosshair?: boolean;
  weapon?: boolean;
}
export type FrameListener = (world: SimWorld, time: number, dt: number) => void;
const MAX_STEP = 1 / 60;
const sleep = (ms = 0): Promise<void> => new Promise((r) => setTimeout(r, ms));
const verticalFov = (h: number): number => (2 * Math.atan(Math.tan((h * DEG) / 2) * (9 / 16))) / DEG;

/**
 * Owns the single WebGL context, the worlds and the frame loop. Sections mount
 * the same canvas pair wherever they need a view, so navigating never resets
 * the simulation and every overlay uses the camera of the frame just drawn.
 */
class Engine {
  readonly canvas = document.createElement('canvas');
  readonly overlay = document.createElement('canvas');
  readonly sound = new Sound();
  readonly hooks = new Hooks();
  /** Graphics interface reported by the browser. */
  renderer = '';
  /** Frame times of the last seconds in milliseconds, newest last. */
  readonly history = new Float32Array(240);
  private gl!: WebGLRenderer;
  private weapon!: WeaponView;
  private readonly worlds = new Map<WorldId, { world: SimWorld; view: WorldView }>();
  private readonly pending = new Map<WorldId, Promise<void>>();
  private readonly projector = new Projector();
  private readonly listeners = new Set<FrameListener>();
  private readonly pressed = new Set<string>();
  private readonly buttons = new Set<number>();
  private host: HTMLElement | null = null;
  private opts: AttachOptions = {};
  private active: WorldId = 'compound';
  private lookX = 0; private lookY = 0;
  private last = 0; private clock = 0; private snapAt = 0;
  private frames = 0; private fpsAt = 0; private stepMs = 0; private drawMs = 0; private frameMs = 16;
  private hitAt = -9; private hitKill = false; private hurtAt = -9;
  private killId = 1;
  private releasing = false;
  private size = '';
  private booted: Promise<void> | null = null;
  private studioFactory: (() => SimWorld) | null = null;

  constructor() {
    this.canvas.className = this.overlay.className = 'absolute inset-0 h-full w-full';
    this.overlay.style.pointerEvents = 'none';
  }

  // --- Start-up -------------------------------------------------------------------
  boot(): Promise<void> {
    return (this.booted ??= this.start().catch((e: unknown) => {
      const error = e instanceof Error ? e.message : String(e);
      useSim.setState((s) => ({ boot: { ...s.boot, error } }));
    }));
  }

  private async start(): Promise<void> {
    const step = async (text: string, progress: number): Promise<void> => {
      useSim.setState({ boot: { done: false, step: text, progress, error: null } });
      await sleep(16);
    };
    await step('Creating graphics context', 0.04);
    this.gl = new WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    const dbg = this.gl.getContext().getExtension('WEBGL_debug_renderer_info');
    this.renderer = dbg ? String(this.gl.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'Hidden by the browser';
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.3;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    this.gl.autoClear = false;
    this.gl.info.autoReset = false;
    await step('Building weapon model', 0.1);
    this.weapon = new WeaponView();
    await step('Loading map geometry', 0.16);
    await this.prepare('compound', (f) => useSim.setState({ boot: { done: false, step: 'Baking light and textures', progress: 0.2 + f * 0.65, error: null } }));
    await step('Compiling shaders', 0.9);
    const c = this.worlds.get('compound')!;
    c.view.sync(0, 0, { self: null, selectedId: null, silhouette: () => null });
    await this.gl.compileAsync(c.view.scene, c.view.camera);
    this.weapon.setEnvironment(c.view.scene.environment, 0.8);
    await this.backdrop(c.view);
    this.bindHooks();
    this.bindInput();
    useSettings.subscribe((s, p) => this.onSettings(s.settings, p.settings));
    this.onSettings(getSettings());
    useSim.setState({ boot: { done: true, step: 'Ready', progress: 1, error: null } });
    log('system', 'NEXUS LAB initialized');
    log('simulation', `Simulation started on ${c.world.map.name}`);
    requestAnimationFrame(this.frame);
  }

  private bindHooks(): void {
    const w = (): World => this.compound, h = this.hooks;
    h.register('World', 'step', 'Simulation tick', w);
    h.register('World', 'view', 'Camera matrix source', w);
    h.register('World', 'firePlayer', 'Shot creation', w);
    h.register('World', 'findFocus', 'Interaction lookup', w);
    h.register('Player', 'move', 'Movement input', () => w().player);
    h.register('Entities', 'step', 'Entity update', () => w().entities);
    h.register('StaticGrid', 'raycast', 'Ray query', () => w().grid);
    h.register('ServerSim', 'check', 'Server validation', () => w().server);
    h.register('NetTap', 'step', 'Packet layer', () => w().net);
    h.register('WorldView', 'sync', 'Scene update', () => this.worlds.get('compound')!.view);
  }

  /** Renders one still of the map, used as the blurred background of the interface. */
  private async backdrop(view: WorldView): Promise<void> {
    this.gl.setPixelRatio(1);
    this.gl.setSize(1280, 720, false);
    view.camera.aspect = 16 / 9;
    view.camera.fov = 52;
    view.camera.position.set(-30, 5.5, 30);
    view.camera.rotation.set(0.02, -0.72, 0);
    view.camera.updateProjectionMatrix();
    this.gl.clear();
    this.gl.render(view.scene, view.camera);
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = 1280; c.height = 720;
    g.filter = 'blur(5px) saturate(.6) brightness(.5)';
    g.drawImage(this.canvas, -12, -8, 1304, 736);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.8));
    if (blob) document.documentElement.style.setProperty('--backdrop', `url(${URL.createObjectURL(blob)})`);
  }

  setStudio(f: () => SimWorld): void { this.studioFactory = f; }

  private prepare(id: WorldId, progress: (f: number) => void = () => {}): Promise<void> {
    let p = this.pending.get(id);
    if (!p) {
      p = (async () => {
        const s = getSettings();
        let world: SimWorld;
        if (id === 'studio') world = this.studioFactory!();
        else {
          const w = new World(id === 'compound' ? buildCompound() : buildRange(), s, id === 'compound' ? 1337 : 7);
          const n = id === 'compound' ? s.simulation.botCount : 4;
          for (let i = 0; i < n; i++) w.spawnBot();
          world = w;
        }
        const view = await WorldView.create(world, this.gl, progress);
        view.applySettings(s.simulation);
        if (id === 'compound') view.applyWorld(s.world);
        this.worlds.set(id, { world, view });
      })();
      this.pending.set(id, p);
    }
    return p;
  }

  // --- Access -----------------------------------------------------------------------
  get current(): { world: SimWorld; view: WorldView } | undefined { return this.worlds.get(this.active); }
  get compound(): World { return this.worlds.get('compound')!.world as World; }
  get range(): World | undefined { return this.worlds.get('range')?.world as World | undefined; }
  get time(): number { return this.clock; }
  /** Playable world that currently receives input. */
  private get live(): World | null { const w = this.current?.world; return w instanceof World ? w : null; }

  onFrame(fn: FrameListener): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  /** Shows a world inside `host`. The returned function detaches it again. */
  attach(host: HTMLElement, id: WorldId, opts: AttachOptions = {}): () => void {
    this.release();
    this.host = host;
    this.opts = opts;
    host.append(this.canvas, this.overlay);
    this.size = '';
    void this.activate(id);
    return () => {
      if (this.host !== host) return;
      this.release();
      this.canvas.remove(); this.overlay.remove();
      this.host = null;
      this.opts = {};
      if (this.active !== 'compound') void this.activate('compound');
    };
  }

  private async activate(id: WorldId): Promise<void> {
    this.active = id;
    if (!this.worlds.has(id)) {
      useSim.setState({ preparing: id });
      await sleep(30);
      await this.prepare(id);
      if (useSim.getState().preparing === id) useSim.setState({ preparing: null });
    }
    if (this.active === id) this.snapshot();
  }

  // --- Simulation control -----------------------------------------------------------
  setRunning(running: boolean): void {
    if (useSim.getState().running === running) return;
    useSim.setState({ running, ...(running ? { pauseMenu: false } : {}) });
    log('simulation', running ? 'Simulation resumed' : 'Simulation paused');
  }

  restart(): void {
    const w = this.live ?? this.compound;
    w.restart();
    this.current?.view.effects.clear();
    useSim.setState({ running: true, pauseMenu: false, kills: [] });
    log('simulation', `Simulation restarted on ${w.map.name}`);
    this.snapshot();
  }

  setBotCount(n: number): void { setSetting('simulation.botCount', Math.max(0, Math.min(20, n))); }

  spawnBot(team?: Team, behavior?: Behavior): void {
    const w = this.compound;
    if (w.bots.length >= 20) return;
    const b = w.spawnBot({ ...(team && { team }), ...(behavior && { behavior }) });
    this.setBotCount(w.bots.length);
    log('simulation', `Bot ${b.id} ${b.name} spawned`);
    this.snapshot();
  }

  removeBot(id: string): void {
    const w = this.compound, b = w.bot(id);
    if (!b || !w.removeBot(id)) return;
    this.setBotCount(w.bots.length);
    if (useApp.getState().selectedId === id) useApp.setState({ selectedId: null });
    log('simulation', `Bot ${id} ${b.name} removed`);
    this.snapshot();
  }

  setBehavior(id: string, b: Behavior): void { this.compound.setBehavior(id, b); log('simulation', `Bot ${id} behaviour set to ${b}`); this.snapshot(); }
  setTeam(id: string, t: Team): void { this.compound.setTeam(id, t); log('simulation', `Bot ${id} moved to team ${t}`); this.snapshot(); }
  resetBots(): void { this.compound.resetBots(); log('simulation', 'Bot positions reset'); this.snapshot(); }

  /** Turns the operator towards a bot so that the 3D view shows it. */
  lookAt(id: string): void {
    const b = this.compound.bot(id), p = this.compound.player;
    if (!b) return;
    const c = b.rig.joints.chest;
    p.yaw = yawTo(c.x - p.eye.x, c.z - p.eye.z);
    p.pitch = Math.atan2(c.y - p.eye.y, Math.hypot(c.x - p.eye.x, c.z - p.eye.z));
  }

  startPilot(): void {
    const w = this.range;
    if (!w?.bots[0]) return;
    w.restart();
    w.pilot = new Pilot(w.bots[0].id, w);
    this.pilot = w.pilot;
    useSim.setState({ running: true });
  }
  private pilot: Pilot | null = null;

  // --- Input --------------------------------------------------------------------------
  /** Takes control. Pointer lock is used when the browser grants it. */
  control(): void {
    if (!this.opts.playable || !this.live || this.live.pilot) return;
    this.sound.unlock();
    useSim.setState({ controlled: true, pauseMenu: false, running: true });
    try { void this.canvas.requestPointerLock()?.catch(() => {}); } catch { /* keyboard control still works */ }
  }

  /** Gives the mouse back without opening the pause menu. */
  release(): void {
    this.pressed.clear(); this.buttons.clear();
    if (document.pointerLockElement === this.canvas) { this.releasing = true; document.exitPointerLock(); }
    if (useSim.getState().controlled) useSim.setState({ controlled: false });
  }

  toggleMenu(): void {
    const paused = useSim.getState().pauseMenu, open = paused || !useApp.getState().menuOpen;
    if (paused) this.setRunning(true); // also closes the pause menu, which would cover the menu
    setMenuOpen(open);
    if (useApp.getState().section !== 'live' || useApp.getState().mode !== 'internal') return;
    if (open) this.release(); else this.control();
  }

  private bindInput(): void {
    const typing = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || (t instanceof HTMLInputElement && !/^(range|checkbox|radio|button)$/.test(t.type)) || !!t.closest('[data-capture]'));
    window.addEventListener('keydown', (e) => {
      if (typing(e.target) || e.ctrlKey && !this.pressed.size || e.metaKey) return;
      const k = getSettings().controls.keys, st = useSim.getState(), a = (Object.keys(k) as KeyAction[]).find((n) => k[n] === e.code);
      if (st.controlled) {
        this.pressed.add(e.code);
        if (a || e.code === 'Tab') e.preventDefault();
        if (a === 'reload' && !e.repeat) this.live?.reload();
        if (a === 'interact' && !e.repeat) this.live?.startUse();
        if (a === 'noclip' && !e.repeat) toggleSetting('movement.noclip');
        if (e.code === 'Escape') { this.openPause(); return; }
      } else if (e.code === 'Escape' && st.pauseMenu) { useSim.setState({ pauseMenu: false }); this.setRunning(true); }
      if (e.repeat || !a) return;
      const section = useApp.getState().section;
      if (a === 'menu' && section === 'live') { e.preventDefault(); this.toggleMenu(); }
      else if (a === 'radar') { e.preventDefault(); toggleSetting('radar.enabled'); }
      else if (a === 'aimbot') { e.preventDefault(); toggleSetting('aim.assist.enabled'); }
      else if (a === 'panic') { e.preventDefault(); if (panic() && section === 'live' && useApp.getState().mode === 'internal') this.control(); }
      else if (a === 'esp') { e.preventDefault(); toggleSetting('visuals.enabled'); }
      else if (a === 'thirdPerson' && st.controlled) toggleSetting('simulation.thirdPerson');
      else if (a === 'mode' && section === 'live') { this.release(); setMode(useApp.getState().mode === 'internal' ? 'external' : 'internal'); }
    });
    window.addEventListener('keyup', (e) => void this.pressed.delete(e.code));
    window.addEventListener('blur', () => { this.pressed.clear(); this.buttons.clear(); });
    this.canvas.addEventListener('mousedown', (e) => {
      if (!useSim.getState().controlled) { if (e.button === 0) this.control(); return; }
      this.buttons.add(e.button);
      if (document.pointerLockElement !== this.canvas) this.control();
    });
    window.addEventListener('mouseup', (e) => void this.buttons.delete(e.button));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (!useSim.getState().controlled) return;
      const s = getSettings(), ads = this.live?.player.weapon.ads ?? 0;
      const k = 0.0021 * s.controls.sensitivity * (1 + (s.controls.adsSensitivity - 1) * ads);
      // Some browsers report single absurd deltas right after locking.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.lookX -= e.movementX * k;
      this.lookY -= e.movementY * k * (s.controls.invertY ? -1 : 1);
    });
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      useSim.setState({ locked });
      if (!locked && !this.releasing && useSim.getState().controlled) this.openPause();
      this.releasing = false;
    });
    document.addEventListener('visibilitychange', () => { this.last = 0; if (document.hidden && useSim.getState().controlled) this.openPause(); });
  }

  openPause(): void { this.release(); useSim.setState({ pauseMenu: true }); this.setRunning(false); }

  private readInput(): Input {
    const k = getSettings().controls.keys, on = (a: KeyAction): boolean => this.pressed.has(k[a]), c = useSim.getState().controlled;
    const i: Input = {
      forward: c ? Number(on('forward')) - Number(on('back')) : 0, right: c ? Number(on('right')) - Number(on('left')) : 0,
      sprint: c && on('sprint'), jump: c && on('jump'), crouch: c && on('crouch'), fire: c && this.buttons.has(0), ads: c && this.buttons.has(2),
      lookX: this.lookX, lookY: this.lookY,
    };
    this.lookX = this.lookY = 0;
    return i;
  }

  private onSettings(s: Settings, p?: Settings): void {
    this.sound.volume = s.simulation.volume / 100;
    for (const { world, view } of this.worlds.values()) {
      if (world instanceof World) { world.apply(s); world.fov = verticalFov(s.simulation.fov); }
      if (s.simulation !== p?.simulation) view.applySettings(s.simulation);
      if (s.world !== p?.world && world.map.id === 'compound') view.applyWorld(s.world);
    }
    if (s.simulation !== p?.simulation) this.size = '';
    const w = this.compound;
    if (w.bots.length !== s.simulation.botCount) {
      while (w.bots.length < s.simulation.botCount) w.spawnBot();
      while (w.bots.length > s.simulation.botCount) w.removeBot(w.bots[w.bots.length - 1]!.id);
      log('simulation', `Bot count set to ${s.simulation.botCount}`);
    }
  }

  // --- Frame -----------------------------------------------------------------------------
  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const s = getSettings();
    if (!s.simulation.unlockFps && now - this.last < 1000 / 60 - 1.5) return;
    const raw = this.last ? now - this.last : 16;
    this.last = now;
    const dt = Math.min(0.1, raw / 1000), cur = this.current, st = useSim.getState();
    this.clock += dt;
    this.frames++;
    this.history.copyWithin(0, 1); this.history[this.history.length - 1] = raw;
    this.frameMs += (raw - this.frameMs) * 0.06;
    if (cur) {
      const t0 = performance.now();
      if (st.running) this.step(cur.world, dt * s.simulation.speed);
      const t1 = performance.now();
      this.stepMs += (t1 - t0 - this.stepMs) * 0.1;
      this.draw(cur, s, dt);
      this.drawMs += (performance.now() - t1 - this.drawMs) * 0.1;
      for (const fn of this.listeners) fn(cur.world, this.clock, dt);
    }
    if (now - this.fpsAt > 500) {
      const fps = Math.round((this.frames * 1000) / (now - this.fpsAt));
      this.fpsAt = now; this.frames = 0;
      useSim.setState({ fps, frameMs: this.frameMs, stepMs: this.stepMs, drawMs: this.drawMs, calls: this.gl.info.render.calls, triangles: this.gl.info.render.triangles });
    }
    if (now - this.snapAt > 180) { this.snapAt = now; this.snapshot(); }
  };

  private step(world: SimWorld, dt: number): void {
    if (world instanceof World) {
      const c = useSim.getState().controlled;
      world.playerControlled = c && world.map.id === 'compound';
      const input = this.readInput(), n = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-6));
      input.lookX /= n; input.lookY /= n;
      for (let i = 0; i < n; i++) world.step(dt / n, input);
    } else (world as SimWorld & { step?: (dt: number) => void }).step?.(dt);
    this.drain(world);
  }

  private drain(world: SimWorld): void {
    const view = this.current!.view, p = world.viewer;
    for (const e of world.events) {
      const own = 'by' in e && e.by === PLAYER_ID;
      const first = own && !getSettings().simulation.thirdPerson && this.opts.weapon !== false;
      view.effects.handle(e, first, first ? this.weapon.muzzleWorld(view.camera, new Vector3()) : null);
      if (e.type === 'shot') {
        const dx = e.from.x - p.pos.x, dz = e.from.z - p.pos.z, d = Math.hypot(dx, dz);
        if (this.host) this.sound.shot(d, d < 1 ? 0 : -Math.sin(wrap(yawTo(dx, dz) - p.yaw)) * 0.8);
      } else if (e.type === 'hit') { this.hitAt = this.clock; this.hitKill = e.killed; this.sound.hit(e.part === 'head'); }
      else if (e.type === 'hurt') { this.hurtAt = this.clock; this.sound.hurt(); }
      else if (e.type === 'reload') this.sound.reload();
      else if (e.type === 'pickup') notice(`${e.name}${e.qty > 1 ? ` x${e.qty}` : ''}`, 'loot', `${e.value} cr`);
      else if (e.type === 'rejected') notice(e.text, 'server');
      else if (e.type === 'correction') notice('Server corrected your position', 'server');
      else if (e.type === 'creatureDown') notice(`${e.name} eliminated`, 'info');
      else if (e.type === 'kill' && world instanceof World) {
        const v = world.bot(e.victim), k = world.bot(e.killer), me = e.killer === PLAYER_ID;
        if (v) {
          const entry = { id: this.killId++, at: this.clock, killer: me ? world.player.name : (k?.name ?? '?'), victim: v.name, killerTeam: me ? world.player.team : (k?.team ?? 'BRAVO'), victimTeam: v.team, head: e.head };
          useSim.setState((s) => ({ kills: [...s.kills.slice(-4), entry] }));
          log('combat', `${entry.killer} eliminated ${v.name}${e.head ? ' (headshot)' : ''}`);
        }
      } else if (e.type === 'playerDown' && world instanceof World) log('combat', `Operator was eliminated by ${world.bot(e.killer)?.name ?? (e.killer ? 'an infected' : 'a fall')}`);
    }
    world.events.length = 0;
  }

  private draw({ world, view }: { world: SimWorld; view: WorldView }, s: Settings, dt: number): void {
    const host = this.host;
    if (!host) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), key = `${w}x${h}@${dpr}*${s.simulation.resolution}`;
    if (key !== this.size) {
      this.size = key;
      this.gl.setPixelRatio((dpr * s.simulation.resolution) / 100);
      this.gl.setSize(w, h, false);
      this.overlay.width = Math.round(w * dpr); this.overlay.height = Math.round(h * dpr);
      useSim.setState({ resolution: `${this.canvas.width} × ${this.canvas.height}` });
    }
    world.aspect = w / h;
    const live = world instanceof World ? world : null, third = !!live && s.simulation.thirdPerson && live.player.alive;
    const { selectedId } = useApp.getState(), esp = this.opts.esp?.() ?? true, v = s.visuals;
    const look = view.sync(this.clock, dt, {
      self: third ? { rig: live.player.rig, team: live.player.team } : null, selectedId,
      silhouette: (id) => { const b = world.bots.find((x) => x.id === id); return esp && v.enabled && v.visibility.silhouette && b && passes(b, v, world.viewerTeam) ? baseColor(b, v, world.viewerTeam) : null; },
    });
    const gl = this.gl;
    gl.toneMappingExposure = view.exposure;
    gl.info.reset();
    gl.clear();
    gl.render(view.scene, view.camera);
    if (live && !third && live.player.alive && this.opts.weapon !== false) {
      this.weapon.update(live.player, w / h, useSim.getState().running ? dt : 0, live.map.id === 'range' ? 0.6 : 0.85);
      gl.clearDepth();
      gl.render(this.weapon.scene, this.weapon.camera);
    }
    const c = this.overlay.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const p = this.projector.set(look, w, h), k = Math.max(0.8, Math.min(1.15, h / 720));
    if (esp) drawEsp(c, p, world, v, { selectedId, time: this.clock, k });
    if (live && esp) {
      if (s.entities.enabled) drawEntities(c, p, live, s, k);
      if (s.world.adminAlert) drawAdmin(c, p, live, k);
      drawSilent(c, p, live, s.aim, s.interface.accent);
    }
    if (live) drawAim(c, p, world, s.aim, s.interface.accent);
    if (this.opts.crosshair !== false && v.crosshair.enabled && (!live || (live.player.alive && (live.player.weapon.ads < 0.6 || third))))
      drawCrosshair(c, w, h, v.crosshair, live ? (Math.tan(live.player.weapon.spread(live.player.speed)) * p.focal * (s.aim.recoil.noSpread ? 0 : 0.5)) : 0, k);
    const hit = 1 - (this.clock - this.hitAt) / 0.28;
    if (hit > 0) {
      c.strokeStyle = this.hitKill ? `rgba(229,72,77,${hit})` : `rgba(255,255,255,${hit})`; c.lineWidth = 2; c.beginPath();
      const a = 7 + (1 - hit) * 3, b = a + 7;
      for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { c.moveTo(w / 2 + x * a, h / 2 + y * a); c.lineTo(w / 2 + x * b, h / 2 + y * b); }
      c.stroke();
    }
    const hurt = Math.max(0, 1 - (this.clock - this.hurtAt) / 0.5) * 0.5 + (live && !live.player.alive ? 0.5 : 0);
    if (hurt > 0) { const g = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.62); g.addColorStop(0, 'rgba(140,10,14,0)'); g.addColorStop(1, `rgba(140,10,14,${hurt})`); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  }

  /** Publishes a compact copy of the state for React. */
  snapshot(): void {
    const cur = this.current;
    if (!cur) return;
    publish(cur.world instanceof World ? cur.world : this.compound, this.clock);
    const { world } = cur, live = world instanceof World ? world : null, pl = live?.player;
    const rows = (this.active === 'compound' ? this.compound : world).bots.map((b): PlayerRow => ({
      id: b.id, name: b.name, team: b.team, health: b.health, alive: b.alive, distance: b.vis.distance, vis: b.vis.state, los: b.vis.los, behavior: b.behavior, action: b.action, weapon: b.weapon, known: b.replicated,
      x: b.pos.x, y: b.pos.y, z: b.pos.z,
    }));
    useSim.setState({
      worldId: this.active, mapName: world.map.name, time: live?.time ?? 0, players: rows,
      ...(pl && { player: { health: Math.round(pl.health), alive: pl.alive, ammo: pl.weapon.ammo, reserve: pl.weapon.reserve, reloading: Math.max(0, pl.weapon.reloading / WEAPON.reload), x: pl.pos.x, z: pl.pos.z, yaw: pl.yaw, team: pl.team } }),
      aim: world.aim ? { targetId: world.aim.targetId, error: world.aim.error, active: world.aim.active, trigger: { ...world.aim.trigger } } : null,
      pilot: this.pilot ? { phase: this.pilot.phase, t: this.pilot.t, manual: { ...this.pilot.results.manual }, assisted: { ...this.pilot.results.assisted } } : null,
      kills: useSim.getState().kills.filter((k) => this.clock - k.at < 6),
    });
  }
}

export const engine = new Engine();
