export type MaterialId =
  | 'concrete' | 'concreteDark' | 'plaster' | 'corrugated' | 'metal' | 'rust' | 'asphalt' | 'gravel'
  | 'wood' | 'sandbag' | 'grating' | 'paint' | 'fence' | 'glass' | 'emissive';

/** Axis-aligned box: the only collision primitive, and the main building block of every map. */
export interface Box {
  x0: number; y0: number; z0: number;
  x1: number; y1: number; z1: number;
  mat: MaterialId;
  tint?: string;
  /** 'fit' stretches the texture once over each face instead of tiling in world space. */
  uv?: 'world' | 'fit';
  /** Rendered but not part of collision or raycasts. */
  ghost?: boolean;
  /** Collides, but is not rendered (stands in for a decor shape). */
  hidden?: boolean;
  /** Blocks movement, but not sight or bullets (chain-link fence, railings). */
  porous?: boolean;
  /** Door leaf that is currently open: ignored by every query. */
  open?: boolean;
}

export interface Decor {
  shape: 'cylinder' | 'cone' | 'box';
  x: number; y: number; z: number;
  /** Cylinder: radius, height, radius. Box: full extents. */
  w: number; h: number; d: number;
  rx?: number; ry?: number; rz?: number;
  mat: MaterialId;
  tint?: string;
}

export interface Lamp { x: number; y: number; z: number; color: string; power: number; range: number }
export interface Point { x: number; z: number; y?: number; yaw?: number }
export interface Label { x: number; z: number; text: string }

/** Interactive parts of a map; their collision boxes are part of `boxes`. */
export interface Props {
  doors: { box: Box; alongX: boolean; x: number; y: number; z: number; w: number; h: number }[];
  vehicles: { name: string; x: number; z: number; alongX: boolean; tint: string }[];
  stashes: Point[];
  bases: { name: string; x: number; z: number; r: number; owner: 'ALPHA' | 'BRAVO' }[];
}

export interface MapDef {
  id: string;
  name: string;
  bounds: { x0: number; z0: number; x1: number; z1: number };
  ground: MaterialId;
  boxes: Box[];
  decor: Decor[];
  lamps: Lamp[];
  labels: Label[];
  /** Pines: position and height. */
  trees: { x: number; z: number; h: number }[];
  /** Areas with grass tufts: rectangle and count. */
  grass: { x0: number; z0: number; x1: number; z1: number; n: number }[];
  spawns: { player: Point; ALPHA: Point[]; BRAVO: Point[] };
  /** Patrol destinations. */
  waypoints: Point[];
  props?: Props;
  /** Posts for stationary guards. */
  posts: Point[];
  sky: { top: string; horizon: string; fog: string; sun: string; sunDir: [number, number, number]; sunPower: number; ambient: number; fogDensity: number };
}
