import type { SettingPath } from '@/core/settings';

export interface Item { path: SettingPath; label: string; tip?: string; /** Disabled unless this switch is on. */ needs?: SettingPath; words?: string }
export interface ItemGroup { id: string; title: string; toggle?: SettingPath; items: Item[] }
export type Tab = 'visuals' | 'aim' | 'radar' | 'misc';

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
      { path: 'visuals.name.showName', label: 'Player Name', needs: 'visuals.name.enabled' }, { path: 'visuals.name.showTeam', label: 'Team', needs: 'visuals.name.enabled' }, { path: 'visuals.name.showHealth', label: 'Health Value', needs: 'visuals.name.enabled' }, { path: 'visuals.name.healthBar', label: 'Health Bar' },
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
      { path: 'aim.assist.priority', label: 'Priority', needs: 'aim.assist.enabled' }, { path: 'aim.assist.region', label: 'Target Bone', needs: 'aim.assist.enabled' }, { path: 'aim.assist.visibleOnly', label: 'Visible Only', needs: 'aim.assist.enabled' }, { path: 'aim.assist.switchDelay', label: 'Switch Delay', needs: 'aim.assist.enabled' }, { path: 'aim.assist.highlight', label: 'Highlight Target', needs: 'aim.assist.enabled' },
    ] },
    { id: 'trigger', title: 'Triggerbot', toggle: 'aim.trigger.enabled', items: [{ path: 'aim.trigger.delay', label: 'Reaction Delay', needs: 'aim.trigger.enabled', tip: 'Time between detection and shot' }] },
    { id: 'recoil', title: 'Recoil', items: [{ path: 'aim.recoil.mode', label: 'Recoil Mode' }, { path: 'aim.recoil.amount', label: 'Compensation' }, { path: 'aim.recoil.noSpread', label: 'No Spread' }] },
  ],
  radar: [
    { id: 'radar', title: 'Radar', toggle: 'radar.enabled', items: [{ path: 'radar.range', label: 'Range' }, { path: 'radar.zoom', label: 'Zoom' }, { path: 'radar.opacity', label: 'Opacity' }, { path: 'radar.rotate', label: 'Rotate with View' }] },
    { id: 'layers', title: 'Layers', items: [{ path: 'radar.friendlies', label: 'Teammates' }, { path: 'radar.labels', label: 'Player Names' }, { path: 'radar.direction', label: 'View Direction' }, { path: 'radar.viewCone', label: 'Own View Cone' }, { path: 'radar.map', label: 'Floor Plan' }, { path: 'radar.grid', label: 'Grid' }, { path: 'radar.edgeClamp', label: 'Pin to Edge', tip: 'Keep distant players at the border' }] },
  ],
  misc: [
    { id: 'crosshair', title: 'Crosshair', toggle: 'visuals.crosshair.enabled', items: [{ path: 'visuals.crosshair.color', label: 'Color', needs: 'visuals.crosshair.enabled' }, { path: 'visuals.crosshair.size', label: 'Length', needs: 'visuals.crosshair.enabled' }, { path: 'visuals.crosshair.gap', label: 'Gap', needs: 'visuals.crosshair.enabled' }, { path: 'visuals.crosshair.dot', label: 'Center Dot', needs: 'visuals.crosshair.enabled' }] },
    { id: 'view', title: 'View', items: [{ path: 'simulation.fov', label: 'FOV Changer' }, { path: 'simulation.thirdPerson', label: 'Third Person' }, { path: 'simulation.unlockFps', label: 'Unlock FPS', tip: 'Off limits rendering to 60 frames per second' }] },
    { id: 'sim', title: 'Simulation', items: [{ path: 'simulation.botCount', label: 'Bot Count' }, { path: 'simulation.speed', label: 'Speed' }, { path: 'simulation.hostileFire', label: 'Bots Shoot' }, { path: 'simulation.playerDamage', label: 'Player Damage' }, { path: 'simulation.respawn', label: 'Respawn' }, { path: 'simulation.volume', label: 'Volume' }] },
  ],
};
