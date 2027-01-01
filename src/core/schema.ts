/**
 * Tiny schema language for settings. One declaration provides the TypeScript
 * type, the default value, the slider range shown in the UI and the validator
 * used for imported or persisted data.
 */
export type NumLeaf = { k: 'num'; def: number; min: number; max: number; step: number; unit: string };
export type BoolLeaf = { k: 'bool'; def: boolean };
export type ColorLeaf = { k: 'color'; def: string };
export type KeyLeaf = { k: 'key'; def: string };
export type EnumLeaf<T extends string = string> = { k: 'enum'; def: T; opts: Record<T, string> };
export type Leaf = NumLeaf | BoolLeaf | ColorLeaf | KeyLeaf | EnumLeaf;
export interface Group {
  [key: string]: Leaf | Group;
}

export const num = (def: number, min: number, max: number, step = 1, unit = ''): NumLeaf => ({
  k: 'num', def, min, max, step, unit,
});
export const bool = (def: boolean): BoolLeaf => ({ k: 'bool', def });
export const color = (def: string): ColorLeaf => ({ k: 'color', def });
export const key = (def: string): KeyLeaf => ({ k: 'key', def });
export const oneOf = <T extends string>(def: NoInfer<T>, opts: Record<T, string>): EnumLeaf<T> => ({
  k: 'enum', def, opts,
});

export type Infer<N> = N extends EnumLeaf<infer T>
  ? T
  : N extends NumLeaf
    ? number
    : N extends BoolLeaf
      ? boolean
      : N extends ColorLeaf | KeyLeaf
        ? string
        : { [K in keyof N]: Infer<N[K]> };

export type PathOf<T> = {
  [K in keyof T & string]: T[K] extends object ? `${K}.${PathOf<T[K]>}` : K;
}[keyof T & string];

export type ValueAt<T, P extends string> = P extends `${infer H}.${infer R}`
  ? H extends keyof T ? ValueAt<T[H], R> : never
  : P extends keyof T ? T[P] : never;

export const isLeaf = (n: unknown): n is Leaf =>
  typeof n === 'object' && n !== null && typeof (n as { k?: unknown }).k === 'string';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function defaultsOf<N extends Group>(node: N): Infer<N> {
  const out: Record<string, unknown> = {};
  for (const [k, n] of Object.entries(node)) out[k] = isLeaf(n) ? n.def : defaultsOf(n);
  return out as Infer<N>;
}

function checkLeaf(leaf: Leaf, v: unknown): string | null {
  switch (leaf.k) {
    case 'num':
      if (typeof v !== 'number' || !Number.isFinite(v)) return 'must be a number';
      return v < leaf.min || v > leaf.max ? `must be between ${leaf.min} and ${leaf.max}` : null;
    case 'bool':
      return typeof v === 'boolean' ? null : 'must be true or false';
    case 'color':
      return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? null : 'must be a hex color such as #E5484D';
    case 'key':
      return typeof v === 'string' && /^[A-Za-z0-9]{1,24}$/.test(v) ? null : 'must be a key code';
    case 'enum':
      return typeof v === 'string' && Object.hasOwn(leaf.opts, v)
        ? null
        : `must be one of ${Object.keys(leaf.opts).join(', ')}`;
  }
}

/**
 * Reads untrusted data against a schema. Invalid and missing entries fall back
 * to defaults; every rejected value is reported. Unknown keys are dropped.
 */
export function parse<N extends Group>(node: N, input: unknown, path = ''): { value: Infer<N>; errors: string[] } {
  const errors: string[] = [];
  const src = isRecord(input) ? input : {};
  if (input !== undefined && !isRecord(input)) errors.push(`${path || 'root'} must be an object`);
  const out: Record<string, unknown> = {};
  for (const [k, n] of Object.entries(node)) {
    const p = path ? `${path}.${k}` : k;
    const v = Object.hasOwn(src, k) ? src[k] : undefined;
    if (isLeaf(n)) {
      const err = v === undefined ? null : checkLeaf(n, v);
      if (err) errors.push(`${p} ${err}`);
      out[k] = v === undefined || err ? n.def : v;
    } else {
      const sub = parse(n, v, p);
      out[k] = sub.value;
      errors.push(...sub.errors);
    }
  }
  return { value: out as Infer<N>, errors };
}

export function leafAt(node: Group, path: string): Leaf {
  let cur: Leaf | Group = node;
  for (const part of path.split('.')) cur = (cur as Group)[part]!;
  if (!isLeaf(cur)) throw new Error(`No setting at "${path}"`);
  return cur;
}

export const getAt = (obj: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], obj);

export function setAt<T>(obj: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split('.');
  const src = obj as Record<string, unknown>;
  return { ...src, [head!]: rest.length ? setAt(src[head!], rest.join('.'), value) : value } as T;
}
