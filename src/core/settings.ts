import { bool, color, defaultsOf, key, num, oneOf, type Infer, type PathOf } from './schema';

/** Settings that belong to a configuration profile (the "cheat" side). */
export const profileSchema = {
  visuals: {
    enabled: bool(true),
    team: oneOf('all', { all: 'All', enemies: 'Enemies', friendlies: 'Friendlies' }),
    showDead: bool(false),
    showNpcs: bool(true),
    visibleOnly: bool(false),
    maxDistance: num(120, 10, 150, 5, 'm'),
    visibleColor: color('#48C78E'),
    hiddenColor: color('#E5484D'),
    friendlyColor: color('#5299D8'),
    textSize: num(12, 8, 20, 1, 'px'),
    textOutline: bool(true),
    lineThickness: num(1.5, 0.5, 4, 0.5, 'px'),
    box: {
      enabled: bool(true),
      style: oneOf('corner', { full: '2D box', corner: 'Corner box', filled: 'Filled box', outlined: 'Outlined box' }),
      color: color('#E5484D'),
      opacity: num(95, 10, 100, 5, '%'),
      thickness: num(1.5, 0.5, 5, 0.5, 'px'),
      fillOpacity: num(16, 0, 80, 2, '%'),
      visibilityColor: bool(true),
    },
    skeleton: {
      enabled: bool(false),
      color: color('#E5EAF0'),
      visibilityColor: bool(false),
      joints: bool(false),
    },
    distance: {
      enabled: bool(true),
      color: color('#E5EAF0'),
      textSize: num(11, 8, 18, 1, 'px'),
      maxDistance: num(120, 10, 150, 5, 'm'),
      decimals: num(0, 0, 2, 1),
    },
    weapon: bool(false),
    /** Keep the overlay out of the capture feed shown under System. */
    hideFromCapture: bool(true),
    featureList: bool(true),
    name: {
      enabled: bool(true),
      showName: bool(true),
      showTeam: bool(false),
      showHealth: bool(false),
      healthBar: bool(true),
    },
    visibility: {
      indicator: bool(true),
      offscreen: bool(true),
      silhouette: bool(false),
      snaplines: bool(false),
    },
    crosshair: {
      enabled: bool(true),
      color: color('#E5EAF0'),
      size: num(6, 2, 20, 1, 'px'),
      gap: num(4, 0, 14, 1, 'px'),
      dot: bool(false),
    },
  },
  radar: {
    enabled: bool(true),
    rotate: bool(true),
    range: num(35, 10, 80, 5, 'm'),
    zoom: num(1, 1, 4, 0.25, 'x'),
    friendlies: bool(true),
    labels: bool(false),
    grid: bool(true),
    map: bool(true),
    direction: bool(true),
    viewCone: bool(true),
    edgeClamp: bool(true),
    opacity: num(88, 30, 100, 2, '%'),
  },
  aim: {
    assist: {
      enabled: bool(false),
      strength: num(70, 1, 100, 1, '%'),
      smoothness: num(2, 1, 10, 0.5),
      fov: num(8, 1, 30, 0.5, '°'),
      showFov: bool(true),
      region: oneOf('head', { head: 'Head', upper: 'Upper body', torso: 'Torso' }),
      priority: oneOf('crosshair', { crosshair: 'Closest to crosshair', distance: 'Closest distance', health: 'Lowest health' }),
      activation: oneOf('ads', { always: 'Always', ads: 'While aiming', fire: 'While firing' }),
      visibleOnly: bool(true),
      switchDelay: num(250, 0, 1000, 25, 'ms'),
      highlight: bool(true),
      prediction: bool(true),
    },
    silent: {
      enabled: bool(false),
      fov: num(6, 1, 30, 0.5, '°'),
      hitChance: num(100, 5, 100, 5, '%'),
      visibleOnly: bool(true),
    },
    trigger: {
      enabled: bool(false),
      delay: num(120, 0, 600, 10, 'ms'),
    },
    recoil: {
      mode: oneOf('normal', { normal: 'Normal recoil', compensated: 'Compensated' }),
      amount: num(85, 10, 100, 5, '%'),
      noSpread: bool(false),
      noSway: bool(false),
    },
    damage: {
      multiplier: num(1, 1, 5, 0.5, 'x'),
      instantHit: bool(false),
    },
  },
  entities: {
    enabled: bool(false),
    infected: bool(true),
    animals: bool(true),
    vehicles: bool(true),
    containers: bool(true),
    items: bool(true),
    doors: bool(false),
    stashes: bool(true),
    bases: bool(true),
    contents: bool(true),
    value: bool(true),
    radar: bool(true),
    maxDistance: num(60, 10, 150, 5, 'm'),
    textSize: num(11, 8, 18, 1, 'px'),
  },
  loot: {
    weapons: bool(true),
    ammo: bool(true),
    medical: bool(true),
    food: bool(true),
    tools: bool(true),
    valuables: bool(true),
    minValue: num(0, 0, 1000, 25, ' cr'),
  },
  movement: {
    speed: bool(false),
    speedFactor: num(1.5, 1.1, 5, 0.1, 'x'),
    noclip: bool(false),
    fly: bool(false),
    flySpeed: num(8, 2, 30, 1, 'm/s'),
    stamina: bool(false),
    climb: bool(false),
    noFall: bool(false),
  },
  interact: {
    extended: bool(false),
    reach: num(8, 3, 30, 1, 'm'),
    throughWalls: bool(false),
    instant: bool(false),
    pullRadius: num(20, 5, 60, 5, 'm'),
  },
  world: {
    time: oneOf('server', { server: 'Server time', dawn: 'Dawn', noon: 'Noon', dusk: 'Dusk', night: 'Night' }),
    weather: oneOf('server', { server: 'Server weather', clear: 'Clear', fog: 'Fog', rain: 'Rain' }),
    adminAlert: bool(true),
  },
};

/** Settings that belong to this browser, independent of the loaded profile. */
export const systemSchema = {
  interface: {
    theme: oneOf('obsidian', { obsidian: 'Obsidian', graphite: 'Graphite', midnight: 'Midnight' }),
    accent: color('#E5484D'),
    scale: num(100, 80, 130, 5, '%'),
    opacity: num(94, 60, 100, 2, '%'),
    motion: oneOf('full', { full: 'Full', reduced: 'Reduced', off: 'Off' }),
  },
  simulation: {
    quality: oneOf('high', { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', custom: 'Custom' }),
    shadows: oneOf('high', { off: 'Baked only', low: 'Low', high: 'High', ultra: 'Ultra' }),
    resolution: num(100, 50, 200, 5, '%'),
    drawDistance: num(140, 40, 200, 5, 'm'),
    fov: num(90, 60, 120, 1, '°'),
    thirdPerson: bool(false),
    unlockFps: bool(true),
    botCount: num(10, 0, 20, 1),
    speed: num(1, 0.25, 2, 0.25, 'x'),
    hostileFire: bool(true),
    playerDamage: bool(true),
    respawn: bool(true),
    volume: num(35, 0, 100, 5, '%'),
    ballistics: bool(true),
  },
  server: {
    mode: oneOf('log', { trust: 'Trust client', log: 'Log only', enforce: 'Enforce' }),
    relevance: num(150, 15, 150, 5, 'm'),
  },
  controls: {
    sensitivity: num(1, 0.1, 4, 0.05),
    adsSensitivity: num(0.7, 0.1, 2, 0.05),
    invertY: bool(false),
    keys: {
      forward: key('KeyW'),
      back: key('KeyS'),
      left: key('KeyA'),
      right: key('KeyD'),
      sprint: key('ShiftLeft'),
      jump: key('Space'),
      crouch: key('KeyC'),
      reload: key('KeyR'),
      menu: key('Insert'),
      radar: key('F2'),
      esp: key('F3'),
      thirdPerson: key('KeyV'),
      mode: key('KeyM'),
      interact: key('KeyF'),
      noclip: key('KeyN'),
      aimbot: key('F4'),
      panic: key('End'),
    },
  },
  performance: {
    showFps: bool(true),
    monitor: bool(false),
  },
};

export const settingsSchema = { ...profileSchema, ...systemSchema };

export type Profile = Infer<typeof profileSchema>;
export type Settings = Infer<typeof settingsSchema>;
export type SettingPath = PathOf<Settings>;
export type Visuals = Settings['visuals'];
export type RadarSettings = Settings['radar'];
export type AimSettings = Settings['aim'];
export type KeyAction = keyof Settings['controls']['keys'];

export const defaultSettings = (): Settings => defaultsOf(settingsSchema);
export const defaultProfile = (): Profile => defaultsOf(profileSchema);

export const profileOf = (s: Settings): Profile => ({ visuals: s.visuals, radar: s.radar, aim: s.aim, entities: s.entities, loot: s.loot, movement: s.movement, interact: s.interact, world: s.world });

type Quality = Exclude<Settings['simulation']['quality'], 'custom'>;
export const QUALITY_PRESETS: Record<Quality, Pick<Settings['simulation'], 'shadows' | 'resolution' | 'drawDistance'>> = {
  low: { shadows: 'off', resolution: 70, drawDistance: 90 },
  medium: { shadows: 'low', resolution: 85, drawDistance: 110 },
  high: { shadows: 'high', resolution: 100, drawDistance: 140 },
  ultra: { shadows: 'ultra', resolution: 150, drawDistance: 180 },
};
export const QUALITY_KEYS = ['simulation.shadows', 'simulation.resolution', 'simulation.drawDistance'];

const KEY_NAMES: Record<string, string> = {
  ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'L-Alt',
  AltRight: 'R-Alt', Insert: 'INS', Delete: 'DEL', Space: 'Space', Backquote: '`', CapsLock: 'Caps', PageUp: 'PgUp',
  PageDown: 'PgDn', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
};
export const keyName = (code: string): string => KEY_NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
