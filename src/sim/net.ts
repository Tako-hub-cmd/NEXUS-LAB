import type { World } from './world/World';

export const PACKETS = {
  1: { name: 'MOVE', dir: 'up' }, 2: { name: 'PLAYER_STATE', dir: 'down' }, 3: { name: 'ENTITY_STATE', dir: 'down' },
  4: { name: 'SHOT', dir: 'up' }, 5: { name: 'CORRECTION', dir: 'down' }, 6: { name: 'INVENTORY', dir: 'down' },
} as const;
export type PacketType = keyof typeof PACKETS;
export interface Packet { n: number; at: number; type: PacketType; bytes: Uint8Array }
const MAX = 120;

/** Little-endian layout: type u8, count u8, sequence u16, then `count` records. */
function encode(type: PacketType, n: number, size: number, rows: number[][]): Uint8Array {
  const v = new DataView(new ArrayBuffer(4 + rows.length * size));
  v.setUint8(0, type); v.setUint8(1, rows.length); v.setUint16(2, n & 0xffff, true);
  rows.forEach((r, i) => { let o = 4 + i * size; for (const x of r.slice(0, (size - 4) / 4)) { v.setFloat32(o, x, true); o += 4; } v.setUint16(o, r[r.length - 2]!, true); v.setUint16(o + 2, r[r.length - 1]!, true); });
  return new Uint8Array(v.buffer);
}

const LAYOUT: Record<PacketType, { floats: string[]; ints: [string, string] }> = {
  1: { floats: ['x', 'y', 'z', 'yaw', 'pitch'], ints: ['buttons', 'stamina'] }, 2: { floats: ['x', 'y', 'z', 'yaw'], ints: ['id', 'health'] }, 3: { floats: ['x', 'y', 'z', 'yaw'], ints: ['id', 'health'] },
  4: { floats: ['yaw', 'pitch'], ints: ['ammo', 'weapon'] }, 5: { floats: ['x', 'y', 'z'], ints: ['corrections', 'rule'] }, 6: { floats: ['value'], ints: ['stacks', 'revision'] },
};

/** Reads a packet back from its bytes; the inspector shows nothing else. */
export function decode(b: Uint8Array): Record<string, number>[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), l = LAYOUT[v.getUint8(0) as PacketType], size = l.floats.length * 4 + 4;
  return Array.from({ length: v.getUint8(1) }, (_, i) => {
    const o = 4 + i * size, r: Record<string, number> = {}, e = o + l.floats.length * 4;
    r[l.ints[0]] = v.getUint16(e, true);
    l.floats.forEach((f, k) => { r[f] = Math.round(v.getFloat32(o + k * 4, true) * 1000) / 1000; });
    r[l.ints[1]] = v.getUint16(e + 2, true);
    return r;
  });
}

/** Traffic between the client and the simulated server. Nothing leaves the page. */
export class NetTap {
  capture = false;
  readonly packets: Packet[] = [];
  private n = 1; private wait = 0; private ammo = -1; private fixes = 0; private value = -1; private rev = 0;

  clear(): void { this.packets.length = 0; }

  step(w: World, dt: number): void {
    if (!this.capture || (this.wait -= dt) > 0) return;
    this.wait = 0.1;
    const p = w.player, num = (id: string): number => Number(id.slice(2)) || 0;
    this.push(w, 1, [[p.pos.x, p.pos.y, p.pos.z, p.yaw, p.pitch, (p.grounded ? 1 : 0) | (p.height < 1.5 ? 2 : 0), Math.round(p.stamina)]]);
    this.push(w, 2, w.bots.filter((b) => b.replicated).map((b) => [b.pos.x, b.pos.y, b.pos.z, b.yaw, num(b.id), b.health]));
    this.push(w, 3, w.entities.list.filter((e) => e.life && e.replicated).map((e) => [e.pos.x, e.pos.y, e.pos.z, e.yaw, num(e.id), e.life!.health]));
    if (this.ammo > p.weapon.ammo) this.push(w, 4, [[p.yaw, p.pitch, p.weapon.ammo, 1]]);
    this.ammo = p.weapon.ammo;
    if (w.server.corrections > this.fixes) this.push(w, 5, [[p.pos.x, p.pos.y, p.pos.z, w.server.corrections, w.server.flags[0]?.id ?? 0]]);
    this.fixes = w.server.corrections;
    const value = w.inventory.reduce((s, i) => s + i.def.value * i.qty, 0);
    if (this.value >= 0 && value !== this.value) this.push(w, 6, [[value, w.inventory.length, ++this.rev]]);
    this.value = value;
  }

  private push(w: World, type: PacketType, rows: number[][]): void {
    if (!rows.length) return;
    this.packets.unshift({ n: this.n, at: w.time, type, bytes: encode(type, this.n++, LAYOUT[type].floats.length * 4 + 4, rows) });
    this.packets.length = Math.min(MAX, this.packets.length);
  }
}
