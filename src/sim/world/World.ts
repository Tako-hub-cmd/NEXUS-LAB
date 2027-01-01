import type { AimSettings, Settings } from '@/core/settings';
import { NavGrid, type NavPoint } from '../ai/NavGrid';
import { StaticGrid } from '../map/StaticGrid';
import type { MapDef } from '../map/types';
import { DEG, clamp, damp, dirFrom, lerp, mulberry, wrap, type Rng } from '../math';
import { Rig } from '../Rig';
import { canStand, moveBody, type Body } from '../Mover';
import { DAMAGE_MULT, WEAPON, Weapon } from '../Weapon';
import { createAimState, stepAssist, stepTrigger } from './aim';
import { stepBot, type Threat } from './botAI';
import { Bot, CALLSIGNS } from './Bot';
import type { Pilot } from './Pilot';
import { idleInput, type Behavior, type Input, type SimEvent, type SimWorld, type Team, type V3, type View } from './types';
import { updateVisibility } from './visibility';

export const PLAYER_ID = 'P-00';
const EYE = 1.66, EYE_CROUCH = 1.05;
const STAND = 1.8, CROUCH = 1.2;

export class Player implements Body {
  readonly id = PLAYER_ID;
  readonly name = 'Operator';
  readonly pos: V3 = { x: 0, y: 0, z: 0 };
  readonly vel: V3 = { x: 0, y: 0, z: 0 };
  readonly eye: V3 = { x: 0, y: EYE, z: 0 };
  readonly weapon = new Weapon();
  team: Team = 'ALPHA';
  height = STAND;
  grounded = true;
  yaw = 0;
  pitch = 0;
  health = 100;
  alive = true;
  deadFor = 0;
  sinceHurt = 99;
  stride = 0;
  /** Body of the operator, visible in third person. */
  readonly rig = new Rig(3);
  private eyeY = EYE;

  get speed(): number { return Math.hypot(this.vel.x, this.vel.z); }

  move(grid: StaticGrid, input: Input, dt: number): void {
    const crouch = input.crouch || (this.height < STAND && !canStand(grid, this, STAND));
    this.height = crouch ? CROUCH : STAND;
    const sprint = input.sprint && input.forward > 0 && !crouch && !input.ads;
    const max = crouch ? 1.9 : sprint ? 6.1 : input.ads ? 2.5 : 3.9;
    const n = Math.hypot(input.forward, input.right) || 1;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const wx = ((input.right * c - input.forward * s) / n) * max, wz = ((-input.right * s - input.forward * c) / n) * max;
    const k = damp(this.grounded ? 12 : 2.2, dt);
    this.vel.x += (wx - this.vel.x) * k;
    this.vel.z += (wz - this.vel.z) * k;
    if (input.jump && this.grounded) { this.vel.y = 5.3; this.grounded = false; }
    moveBody(grid, this, dt);
    this.settleEye(crouch, dt);
    if (this.grounded) this.stride += this.speed * dt;
    this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.rig.root.rotation.y = this.yaw;
    this.rig.update(dt, {
      forward: -this.vel.x * s - this.vel.z * c, right: this.vel.x * c - this.vel.z * s, aiming: true,
      aimPitch: this.pitch, headYaw: 0, crouch, dead: -1,
    });
  }

  settleEye(crouch: boolean, dt: number): void {
    // The eye follows the feet with a short delay, which smooths stairs and crouching.
    const want = this.pos.y + (crouch ? EYE_CROUCH : EYE);
    this.eyeY = Math.abs(want - this.eyeY) > 1.2 ? want : this.eyeY + (want - this.eyeY) * damp(this.grounded ? 16 : 40, dt);
    this.eye.x = this.pos.x; this.eye.y = this.eyeY; this.eye.z = this.pos.z;
  }
}

/**
 * Central simulation state of one map. It has no dependency on the renderer or
 * React; everything drawn or listed elsewhere reads from here.
 */
export class World implements SimWorld {
  readonly grid: StaticGrid;
  readonly nav: NavGrid;
  readonly player = new Player();
  readonly bots: Bot[] = [];
  readonly events: SimEvent[] = [];
  readonly aim = createAimState();
  readonly viewerId = null;
  readonly rng: Rng;
  time = 0;
  /** Clock of the range targets. */
  targetClock = 0;
  aspect = 16 / 9;
  fov = 80;
  settings: Settings['simulation'];
  aimSettings: AimSettings;
  /** Set while the player has control; otherwise the operator cannot be hurt. */
  playerControlled = false;
  pilot: Pilot | null = null;
  private nextId = 1;
  private pathBudget = 0;
  private visCursor = 0;
  private triggerHeld = false;
  private readonly camera: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, fov: 80 };

  constructor(readonly map: MapDef, settings: Settings, seed = 1337) {
    this.grid = new StaticGrid(map.boxes);
    this.nav = new NavGrid(map, this.grid);
    this.rng = mulberry(seed);
    this.settings = settings.simulation;
    this.aimSettings = settings.aim;
    this.spawnPlayer();
  }

  get viewerTeam(): Team { return this.player.team; }
  get viewer(): { pos: V3; yaw: number } { return this.player; }
  get isRange(): boolean { return this.map.id === 'range'; }

  // --- Bot management --------------------------------------------------------
  spawnBot(opts: { team?: Team; behavior?: Behavior; name?: string } = {}): Bot {
    const n = this.nextId++;
    const count = (t: Team): number => this.bots.filter((b) => b.team === t).length;
    const team = opts.team ?? (this.isRange ? 'BRAVO' : count('ALPHA') * 3 < count('BRAVO') * 2 ? 'ALPHA' : 'BRAVO');
    const order: Behavior[] = ['patrol', 'combat', 'stationary', 'patrol', 'combat', 'passive'];
    const behavior = opts.behavior ?? (this.isRange ? 'strafe' : order[(n - 1) % order.length]!);
    const used = new Set(this.bots.map((b) => b.name));
    const name = opts.name ?? CALLSIGNS.find((c) => !used.has(c)) ?? `Unit ${n}`;
    const b = new Bot(`N-${String(n).padStart(2, '0')}`, name, team, behavior, n);
    b.ai.lane = this.isRange ? this.bots.length : n;
    this.bots.push(b);
    this.respawnBot(b, true);
    return b;
  }

  removeBot(id: string): boolean {
    const i = this.bots.findIndex((b) => b.id === id);
    if (i < 0) return false;
    this.bots.splice(i, 1);
    return true;
  }

  setBehavior(id: string, behavior: Behavior): void {
    const b = this.bot(id);
    if (!b) return;
    b.behavior = behavior;
    b.ai.path = [];
    b.ai.home = null;
    b.ai.wait = 0;
  }

  setTeam(id: string, team: Team): void {
    const b = this.bot(id);
    if (!b) return;
    b.team = team;
    for (const o of this.bots) if (o.ai.targetId === id || o === b) { o.ai.targetId = null; o.ai.lastSeen = null; }
  }

  bot(id: string): Bot | undefined { return this.bots.find((b) => b.id === id); }

  respawnBot(b: Bot, initial = false): void {
    b.health = 100;
    b.alive = true;
    b.deadFor = -1;
    b.ai.home = null;
    if (this.isRange) {
      const p = this.map.spawns.BRAVO[b.ai.lane % this.map.spawns.BRAVO.length]!;
      b.ai.home = { x: p.x, y: 0, z: p.z, yaw: Math.PI };
      b.place({ x: p.x, y: 0, z: p.z }, Math.PI);
      return;
    }
    // At start bots are already spread over the map; later they return at their team's spawn.
    const spread = initial && this.map.waypoints.length > 0;
    const pool = spread ? this.map.waypoints : this.map.spawns[b.team];
    let best = pool[0]!, far = -1;
    for (let i = 0; i < 8; i++) {
      const p = pool[Math.floor(this.rng() * pool.length)]!;
      let d = Math.hypot(p.x - this.player.pos.x, p.z - this.player.pos.z);
      for (const o of this.bots) if (o !== b && o.alive) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) * (o.team === b.team ? 2 : 1));
      if (d > far) { far = d; best = p; }
    }
    b.place(this.nav.snap(best), this.rng() * 6.28);
  }

  resetBots(): void {
    for (const b of this.bots) this.respawnBot(b, true);
  }

  postFor(b: Bot): V3 & { yaw: number } {
    const taken = this.bots.filter((o) => o !== b && o.ai.home).map((o) => o.ai.home!);
    let best = this.map.posts[0], bd = Infinity;
    for (const p of this.map.posts) {
      const s = this.nav.snap(p);
      if (taken.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < 1)) continue;
      const d = Math.hypot(p.x - b.pos.x, p.z - b.pos.z);
      if (d < bd) { bd = d; best = p; }
    }
    return { ...(best ? this.nav.snap(best) : b.pos), yaw: best?.yaw ?? b.yaw };
  }

  restart(): void {
    this.time = 0;
    this.targetClock = 0;
    this.pilot = null;
    this.events.length = 0;
    Object.assign(this.aim, createAimState());
    this.spawnPlayer();
    this.resetBots();
  }

  private spawnPlayer(): void {
    const p = this.player, s = this.map.spawns.player;
    Object.assign(p.pos, { x: s.x, y: 0, z: s.z });
    Object.assign(p.vel, { x: 0, y: 0, z: 0 });
    p.yaw = s.yaw ?? 0;
    p.pitch = 0;
    p.health = 100;
    p.alive = true;
    p.deadFor = 0;
    p.sinceHurt = 99;
    p.weapon.refill();
    p.settleEye(false, 1);
  }

  // --- Queries used by the AI ---------------------------------------------------
  /** At most two A* searches per step keep frame times even. */
  requestPath(a: NavPoint, b: NavPoint): NavPoint[] | null {
    return this.pathBudget-- > 0 ? this.nav.findPath(a, b) : null;
  }

  *threatsOf(b: Bot): Generator<Threat> {
    for (const o of this.bots) if (o.alive && o.team !== b.team && o.behavior !== 'passive') yield { id: o.id, eye: o.rig.joints.head, chest: o.rig.joints.chest, alive: true };
    if (b.team !== this.player.team && this.player.alive && this.playerControlled && this.settings.playerDamage) yield this.playerThreat();
  }

  threat(id: string): Threat | null {
    if (id === PLAYER_ID) return this.player.alive && this.playerControlled ? this.playerThreat() : null;
    const o = this.bot(id);
    return o ? { id, eye: o.rig.joints.head, chest: o.rig.joints.chest, alive: o.alive } : null;
  }

  private playerThreat(): Threat {
    const e = this.player.eye;
    return { id: PLAYER_ID, eye: e, chest: { x: e.x, y: e.y - 0.35, z: e.z }, alive: true };
  }

  // --- Shooting ---------------------------------------------------------------
  private trace(o: V3, d: V3, max: number, skip: Bot | null): { to: V3; normal: V3 | null; bot: Bot | null; part: 'head' | 'body' | 'limb' } {
    const wall = this.grid.raycast(o.x, o.y, o.z, d.x, d.y, d.z, max);
    let t = wall?.t ?? max, bot: Bot | null = null, part: 'head' | 'body' | 'limb' = 'body';
    for (const b of this.bots) {
      if (b === skip || !b.alive) continue;
      const h = b.hitTest(o, d, t);
      if (h) { t = h.t; bot = b; part = h.part; }
    }
    return { to: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, normal: !bot && wall ? { x: wall.nx, y: wall.ny, z: wall.nz } : null, bot, part };
  }

  private damage(b: Bot, amount: number, killer: string, head: boolean): boolean {
    b.health = Math.max(0, Math.round(b.health - amount));
    if (b.health > 0) return false;
    b.alive = false;
    b.deadFor = 0;
    this.events.push({ type: 'kill', victim: b.id, killer, head });
    return true;
  }

  botFire(b: Bot, t: Threat): void {
    const from = { x: 0, y: 0, z: 0 };
    const m = b.rig.bones.weapon.matrixWorld.elements;
    from.x = m[12]! - m[8]! * 0.55; from.y = m[13]! - m[9]! * 0.55; from.z = m[14]! - m[10]! * 0.55;
    const d = Math.hypot(t.chest.x - from.x, t.chest.y - from.y, t.chest.z - from.z) || 1;
    const err = (): number => (this.rng() + this.rng() - 1) * (0.045 + Math.hypot(b.vel.x, b.vel.z) * 0.012);
    const dir = { x: (t.chest.x - from.x) / d + err(), y: (t.chest.y - from.y) / d + err() * 0.7, z: (t.chest.z - from.z) / d + err() };
    const l = Math.hypot(dir.x, dir.y, dir.z);
    dir.x /= l; dir.y /= l; dir.z /= l;
    const r = this.trace(from, dir, 90, b);
    let flesh = r.bot !== null;
    if (t.id === PLAYER_ID && !r.bot) {
      const e = this.player.eye, p = this.player.pos;
      const along = (e.x - from.x) * dir.x + (e.y - 0.4 - from.y) * dir.y + (e.z - from.z) * dir.z;
      const reach = Math.hypot(r.to.x - from.x, r.to.y - from.y, r.to.z - from.z);
      const hx = from.x + dir.x * along, hy = from.y + dir.y * along, hz = from.z + dir.z * along;
      if (along < reach && Math.hypot(hx - p.x, hz - p.z) < 0.28 && hy > p.y && hy < e.y + 0.15) {
        r.to = { x: hx, y: hy, z: hz };
        r.normal = null;
        flesh = true;
        this.hurtPlayer(9, b.id);
      }
    }
    if (r.bot && r.bot.team !== b.team) this.damage(r.bot, 17 * DAMAGE_MULT[r.part] * 0.7, b.id, r.part === 'head');
    this.events.push({ type: 'shot', by: b.id, from, to: r.to, normal: r.normal, flesh });
  }

  private hurtPlayer(n: number, by: string): void {
    const p = this.player;
    if (!p.alive || !this.settings.playerDamage) return;
    p.health = Math.max(0, p.health - n);
    p.sinceHurt = 0;
    this.events.push({ type: 'hurt' });
    if (p.health === 0) {
      p.alive = false;
      p.deadFor = 0;
      this.events.push({ type: 'playerDown', killer: by });
    }
  }

  reload(): void {
    if (this.player.alive && this.player.weapon.startReload()) this.events.push({ type: 'reload' });
  }

  private firePlayer(): void {
    const p = this.player, w = p.weapon;
    const comp = this.aimSettings.recoil.mode === 'compensated' ? this.aimSettings.recoil.amount / 100 : 0;
    const v = this.view(this.camera);
    const spread = this.aimSettings.recoil.noSpread ? 0 : w.spread(p.speed), a = this.rng() * 6.283, r = Math.sqrt(this.rng()) * spread;
    const d = dirFrom(v.yaw + (Math.cos(a) * r) / Math.max(0.2, Math.cos(v.pitch)), v.pitch + Math.sin(a) * r, { x: 0, y: 0, z: 0 });
    w.fire(comp);
    const hit = this.trace(p.eye, this.converge(v, d), WEAPON.range, null);
    if (hit.bot && hit.bot.team !== p.team) {
      const killed = this.damage(hit.bot, WEAPON.damage * DAMAGE_MULT[hit.part], PLAYER_ID, hit.part === 'head');
      this.events.push({ type: 'hit', id: hit.bot.id, part: hit.part, killed });
    }
    this.events.push({ type: 'shot', by: PLAYER_ID, from: { ...p.eye }, to: hit.to, normal: hit.normal, flesh: hit.bot !== null });
  }

  /** In third person the shot leaves the body but lands where the camera looks. */
  private converge(v: View, d: V3): V3 {
    if (!this.settings.thirdPerson) return d;
    const e = this.player.eye, to = this.trace(v, d, WEAPON.range, null).to;
    const x = to.x - e.x, y = to.y - e.y, z = to.z - e.z, l = Math.hypot(x, y, z);
    return l < 1 ? d : { x: x / l, y: y / l, z: z / l };
  }

  /** Enemy exactly under the crosshair with nothing in between. */
  private underCrosshair(): Bot | null {
    const v = this.view(this.camera), p = this.player;
    const hit = this.trace(p.eye, this.converge(v, dirFrom(v.yaw, v.pitch, { x: 0, y: 0, z: 0 })), WEAPON.range, null);
    return hit.bot && hit.bot.team !== p.team ? hit.bot : null;
  }

  // --- Step ----------------------------------------------------------------------
  step(dt: number, input: Input = idleInput()): void {
    this.time += dt;
    this.targetClock += dt;
    this.pathBudget = 2;
    const p = this.player;
    p.sinceHurt += dt;
    if (!p.alive) {
      p.deadFor += dt;
      if (p.deadFor > 3) {
        this.spawnPlayer();
        this.events.push({ type: 'playerRespawn' });
      }
    } else {
      if (this.pilot) {
        this.pilot.step(this, dt);
        input = idleInput();
      }
      p.yaw = wrap(p.yaw + input.lookX);
      p.pitch = clamp(p.pitch + input.lookY, -1.5, 1.5);
      if (p.sinceHurt > 5 && p.health < 100) p.health = Math.min(100, p.health + dt * 12);
      p.move(this.grid, input, dt);
      p.weapon.update(dt, input.ads);
      const v = this.view(this.camera);
      const cfg = this.pilot ? this.pilot.assist(this.aimSettings.assist) : this.aimSettings.assist;
      const fix = stepAssist(this.aim, cfg, { bots: this.bots, team: p.team, eye: p.eye, yaw: v.yaw, pitch: v.pitch, firing: input.fire, ads: input.ads, only: this.pilot?.targetId }, dt);
      p.yaw = wrap(p.yaw + fix.yaw);
      p.pitch = clamp(p.pitch + fix.pitch, -1.5, 1.5);
      const auto = this.aimSettings.trigger.enabled && !this.pilot
        ? stepTrigger(this.aim, this.aimSettings.trigger, this.underCrosshair(), this.time)
        : stepTrigger(this.aim, { enabled: false, delay: 0 }, null, this.time);
      if ((input.fire || auto) && p.weapon.canFire) this.firePlayer();
      else if (input.fire && !this.triggerHeld && p.weapon.ammo === 0) this.reload();
      this.triggerHeld = input.fire;
    }
    for (const b of this.bots) stepBot(this, b, dt);
    this.updateVisibility();
  }

  private updateVisibility(): void {
    const v = this.view(this.camera);
    for (const b of this.bots) updateVisibility(this.grid, b, this.player.eye, v, this.aspect);
    // One ambient probe per step is enough, lighting changes slowly.
    const b = this.bots[this.visCursor++ % Math.max(1, this.bots.length)];
    if (b) {
      const j = b.rig.joints.head;
      let open = 0;
      for (const [x, z] of [[0, 0], [0.5, 0.2], [-0.5, 0.2], [0.1, -0.5]] as const) {
        const l = Math.hypot(x, 1, z);
        if (!this.grid.raycast(j.x, j.y, j.z, x / l, 1 / l, z / l, 14)) open++;
      }
      b.ambient += (lerp(0.55, 1, open / 4) - b.ambient) * 0.5;
    }
  }

  view(out: View): View {
    const p = this.player, r = p.weapon.recoil;
    out.x = p.eye.x; out.y = p.eye.y; out.z = p.eye.z;
    out.yaw = wrap(p.yaw + r.yaw * DEG);
    out.pitch = clamp(p.pitch + r.pitch * DEG, -1.55, 1.55);
    out.roll = p.alive ? 0 : Math.min(1, p.deadFor * 2) * 0.6;
    if (!p.alive) out.y -= Math.min(1, p.deadFor * 2) * 1.2;
    if (this.settings.thirdPerson && p.alive) {
      const d = dirFrom(out.yaw, out.pitch, { x: 0, y: 0, z: 0 });
      const back = lerp(2.7, 1.6, p.weapon.ads), side = 0.55;
      const x = -d.x * back + Math.cos(out.yaw) * side, y = -d.y * back + 0.12, z = -d.z * back - Math.sin(out.yaw) * side;
      const l = Math.hypot(x, y, z), hit = this.grid.raycast(out.x, out.y, out.z, x / l, y / l, z / l, l + 0.25);
      const k = hit ? Math.max(0, hit.t - 0.25) / l : 1;
      out.x += x * k; out.y += y * k; out.z += z * k;
    }
    out.fov = this.fov * lerp(1, 0.68, p.weapon.ads);
    return out;
  }
}
