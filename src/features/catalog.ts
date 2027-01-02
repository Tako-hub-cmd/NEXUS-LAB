import type { SettingPath } from '@/core/settings';

export interface Item { path: SettingPath; label: string; tip?: string; /** Disabled unless this switch is on. */ needs?: SettingPath; words?: string }
export interface ItemGroup { id: string; title: string; toggle?: SettingPath; items: Item[]; /** Who decides whether this works in a multiplayer game. */ authority?: 'client' | 'server' }
export type Tab = 'visuals' | 'aim' | 'radar' | 'misc' | 'entities' | 'combat' | 'movement' | 'items' | 'world' | 'system';
const E = 'entities.enabled' as const, S = 'aim.silent.enabled' as const;

const V = 'visuals.enabled' as const;
/** One description of all feature settings, used by pages, the internal menu, the external panel and search. */
export const CATALOG: Record<Tab, ItemGroup[]> = {
  visuals: [
    { id: 'esp', title: 'Player ESP', toggle: V, items: [
      { path: 'visuals.team', label: 'Team Filter', needs: V, words: 'enemy friendly' }, { path: 'visuals.maxDistance', label: 'Max Distance', needs: V },
      { path: 'visuals.visibleOnly', label: 'Visible Only', needs: V, tip: 'Hide players without line of sight' }, { path: 'visuals.showDead', label: 'Show Dead', needs: V }, { path: 'visuals.showNpcs', label: 'Show NPCs', needs: V, tip: 'Passive bots that never fight' },
    ] },
    { id: 'box', title: 'Bounding Box', toggle: 'visuals.box.enabled', items: [
      { path: 'visuals.box.style', label: 'Box Style', needs: 'visuals.box.enabled' }, { path: 'visuals.box.visibilityColor', label: 'Visibility Check', needs: 'visuals.box.enabled', tip: 'Colour by line of sight instead of the box colour' }, { path: 'visuals.box.color', label: 'Box Color', needs: 'visuals.box.enabled', tip: 'Used while the visibility check is off' },
      { path: 'visuals.box.opacity', label: 'Opacity', needs: 'visuals.box.enabled' }, { path: 'visuals.box.thickness', label: 'Thickness', needs: 'visuals.box.enabled' }, { path: 'visuals.box.fillOpacity', label: 'Fill Opacity', needs: 'visuals.box.enabled', tip: 'Applies to the filled box style' },
    ] },
    { id: 'skeleton', title: 'Skeleton', toggle: 'visuals.skeleton.enabled', items: [
      { path: 'visuals.skeleton.color', label: 'Bone Color', needs: 'visuals.skeleton.enabled' }, { path: 'visuals.skeleton.visibilityColor', label: 'Visibility Color', needs: 'visuals.skeleton.enabled' }, { path: 'visuals.skeleton.joints', label: 'Show Joints', needs: 'visuals.skeleton.enabled' }, { path: 'visuals.lineThickness', label: 'Line Thickness', needs: 'visuals.skeleton.enabled' },
    ] },
    { id: 'name', title: 'Name and Health', toggle: 'visuals.name.enabled', items: [
      { path: 'visuals.name.showName', label: 'Player Name', needs: 'visuals.name.enabled' }, { path: 'visuals.name.showTeam', label: 'Team', needs: 'visuals.name.enabled' }, { path: 'visuals.name.showHealth', label: 'Health Value', needs: 'visuals.name.enabled' }, { path: 'visuals.name.healthBar', label: 'Health Bar' }, { path: 'visuals.weapon', label: 'Weapon' },
      { path: 'visuals.textSize', label: 'Font Size' }, { path: 'visuals.textOutline', label: 'Text Outline' },
    ] },
    { id: 'distance', title: 'Distance', toggle: 'visuals.distance.enabled', items: [
      { path: 'visuals.distance.color', label: 'Text Color', needs: 'visuals.distance.enabled' }, { path: 'visuals.distance.textSize', label: 'Text Size', needs: 'visuals.distance.enabled' }, { path: 'visuals.distance.maxDistance', label: 'Max Distance', needs: 'visuals.distance.enabled' }, { path: 'visuals.distance.decimals', label: 'Decimals', needs: 'visuals.distance.enabled' },
    ] },
    { id: 'vis', title: 'Visibility States', items: [
      { path: 'visuals.visibleColor', label: 'Visible', words: 'color' }, { path: 'visuals.hiddenColor', label: 'Behind Cover', words: 'color hidden' }, { path: 'visuals.friendlyColor', label: 'Teammates', words: 'color' },
      { path: 'visuals.visibility.indicator', label: 'State Indicator', tip: 'Dot below the box' }, { path: 'visuals.visibility.offscreen', label: 'Off-screen Arrows' }, { path: 'visuals.visibility.silhouette', label: 'Silhouettes', tip: 'Shows the body through walls', words: 'chams' }, { path: 'visuals.visibility.snaplines', label: 'Snaplines' },
    ] },
  ],
  aim: [
    { id: 'assist', title: 'Aim Assist', toggle: 'aim.assist.enabled', items: [
      { path: 'aim.assist.strength', label: 'Strength', needs: 'aim.assist.enabled' }, { path: 'aim.assist.smoothness', label: 'Smoothness', needs: 'aim.assist.enabled', tip: 'Higher values correct more slowly' }, { path: 'aim.assist.activation', label: 'Activation', needs: 'aim.assist.enabled' },
      { path: 'aim.assist.showFov', label: 'Show FOV Circle', needs: 'aim.assist.enabled' }, { path: 'aim.assist.fov', label: 'FOV', needs: 'aim.assist.enabled' },
    ] },
    { id: 'target', title: 'Target Selection', items: [
      { path: 'aim.assist.priority', label: 'Priority', needs: 'aim.assist.enabled' }, { path: 'aim.assist.region', label: 'Target Bone', needs: 'aim.assist.enabled' }, { path: 'aim.assist.visibleOnly', label: 'Visible Only', needs: 'aim.assist.enabled' }, { path: 'aim.assist.switchDelay', label: 'Switch Delay', needs: 'aim.assist.enabled' }, { path: 'aim.assist.highlight', label: 'Highlight Target', needs: 'aim.assist.enabled' }, { path: 'aim.assist.prediction', label: 'Prediction', needs: 'aim.assist.enabled', tip: 'Aims ahead of moving targets by the flight time of the bullet' },
    ] },
    { id: 'trigger', title: 'Triggerbot', toggle: 'aim.trigger.enabled', items: [{ path: 'aim.trigger.delay', label: 'Reaction Delay', needs: 'aim.trigger.enabled', tip: 'Time between detection and shot' }] },
    { id: 'recoil', title: 'Recoil', items: [{ path: 'aim.recoil.mode', label: 'Recoil Mode' }, { path: 'aim.recoil.amount', label: 'Compensation' }, { path: 'aim.recoil.noSpread', label: 'No Spread' }, { path: 'aim.recoil.noSway', label: 'No Sway', tip: 'Removes the weapon movement while aiming' }] },
  ],
  radar: [
    { id: 'radar', title: 'Radar', toggle: 'radar.enabled', items: [{ path: 'radar.range', label: 'Range' }, { path: 'radar.zoom', label: 'Zoom' }, { path: 'radar.opacity', label: 'Opacity' }, { path: 'radar.rotate', label: 'Rotate with View' }] },
    { id: 'layers', title: 'Layers', items: [{ path: 'radar.friendlies', label: 'Teammates' }, { path: 'radar.labels', label: 'Player Names' }, { path: 'radar.direction', label: 'View Direction' }, { path: 'radar.viewCone', label: 'Own View Cone' }, { path: 'radar.map', label: 'Floor Plan' }, { path: 'radar.grid', label: 'Grid' }, { path: 'radar.edgeClamp', label: 'Pin to Edge', tip: 'Keep distant players at the border' }] },
  ],
  misc: [
    { id: 'crosshair', title: 'Crosshair', toggle: 'visuals.crosshair.enabled', items: [{ path: 'visuals.crosshair.color', label: 'Color', needs: 'visuals.crosshair.enabled' }, { path: 'visuals.crosshair.size', label: 'Length', needs: 'visuals.crosshair.enabled' }, { path: 'visuals.crosshair.gap', label: 'Gap', needs: 'visuals.crosshair.enabled' }, { path: 'visuals.crosshair.dot', label: 'Center Dot', needs: 'visuals.crosshair.enabled' }] },
    { id: 'view', title: 'View', items: [{ path: 'simulation.fov', label: 'FOV Changer' }, { path: 'simulation.thirdPerson', label: 'Third Person' }, { path: 'visuals.featureList', label: 'Active Features', tip: 'Lists enabled features in the game view' }, { path: 'simulation.unlockFps', label: 'Unlock FPS', tip: 'Off limits rendering to 60 frames per second' }] },
    { id: 'sim', title: 'Simulation', items: [{ path: 'simulation.botCount', label: 'Bot Count' }, { path: 'simulation.speed', label: 'Speed' }, { path: 'simulation.hostileFire', label: 'Bots Shoot' }, { path: 'simulation.playerDamage', label: 'Player Damage' }, { path: 'simulation.respawn', label: 'Respawn' }, { path: 'simulation.volume', label: 'Volume' }] },
  ],
  entities: [
    { id: 'entity', title: 'Entity ESP', toggle: E, authority: 'client', items: [
      { path: 'entities.infected', label: 'Infected', needs: E, words: 'zombies' }, { path: 'entities.animals', label: 'Animals', needs: E }, { path: 'entities.vehicles', label: 'Vehicles', needs: E }, { path: 'entities.containers', label: 'Containers', needs: E }, { path: 'entities.items', label: 'Items', needs: E, words: 'loot' }, { path: 'entities.doors', label: 'Doors', needs: E },
    ] },
    { id: 'markers', title: 'World Markers', items: [{ path: 'entities.bases', label: 'Bases', needs: E, words: 'territory' }, { path: 'entities.stashes', label: 'Stashes', needs: E }, { path: 'entities.radar', label: 'Show on Radar', needs: E }] },
    { id: 'entlook', title: 'Display', items: [{ path: 'entities.maxDistance', label: 'Max Distance', needs: E }, { path: 'entities.textSize', label: 'Font Size', needs: E }, { path: 'entities.contents', label: 'Container Contents', needs: E }, { path: 'entities.value', label: 'Item Value', needs: E, words: 'price' }] },
    { id: 'filter', title: 'Loot Filter', items: [{ path: 'loot.weapons', label: 'Weapons' }, { path: 'loot.ammo', label: 'Ammo' }, { path: 'loot.medical', label: 'Medical' }, { path: 'loot.food', label: 'Food' }, { path: 'loot.tools', label: 'Tools' }, { path: 'loot.valuables', label: 'Valuables' }, { path: 'loot.minValue', label: 'Min Value', words: 'price' }] },
  ],
  combat: [
    { id: 'silent', title: 'Silent Aim', toggle: S, authority: 'server', items: [{ path: 'aim.silent.fov', label: 'FOV', needs: S }, { path: 'aim.silent.hitChance', label: 'Hit Chance', needs: S }, { path: 'aim.silent.visibleOnly', label: 'Visible Only', needs: S }] },
    { id: 'damage', title: 'Damage', authority: 'server', items: [{ path: 'aim.damage.multiplier', label: 'Multiplier' }, { path: 'aim.damage.instantHit', label: 'Instant Hit', tip: 'Bullets arrive without flight time' }] },
  ],
  movement: [
    { id: 'speed', title: 'Speed', toggle: 'movement.speed', authority: 'server', items: [{ path: 'movement.speedFactor', label: 'Factor', needs: 'movement.speed' }] },
    { id: 'flight', title: 'Flight', authority: 'server', items: [{ path: 'movement.noclip', label: 'Noclip', tip: 'Fly through walls in the view direction' }, { path: 'movement.fly', label: 'Fly', tip: 'Hover with collision, jump and crouch change height' }, { path: 'movement.flySpeed', label: 'Fly Speed' }] },
    { id: 'body', title: 'Body', authority: 'server', items: [{ path: 'movement.stamina', label: 'Infinite Stamina' }, { path: 'movement.climb', label: 'Fast Climb', tip: 'Walk straight onto ledges up to 1.4 m' }, { path: 'movement.noFall', label: 'No Fall Damage' }] },
  ],
  items: [
    { id: 'interact', title: 'Interaction', authority: 'server', items: [{ path: 'interact.extended', label: 'Extended Reach' }, { path: 'interact.reach', label: 'Reach', needs: 'interact.extended' }, { path: 'interact.throughWalls', label: 'Through Walls' }, { path: 'interact.instant', label: 'Instant Actions' }] },
  ],
  world: [
    { id: 'env', title: 'Environment', authority: 'client', items: [{ path: 'world.time', label: 'Time' }, { path: 'world.weather', label: 'Weather' }] },
    { id: 'admin', title: 'Admin Detection', authority: 'client', items: [{ path: 'world.adminAlert', label: 'Alert and Marker', words: 'moderator spectator' }] },
  ],
  system: [
    { id: 'server', title: 'Simulated Server', items: [{ path: 'server.mode', label: 'Validation', tip: 'Log only records violations, Enforce also undoes them' }, { path: 'server.relevance', label: 'Data Range', tip: 'The client receives nothing beyond this distance' }, { path: 'simulation.ballistics', label: 'Bullet Flight Time' }] },
    { id: 'capture', title: 'Capture', items: [{ path: 'visuals.hideFromCapture', label: 'Hide Overlay', tip: 'Keeps the overlay out of the built-in capture feed', words: 'stream' }] },
  ],
};
