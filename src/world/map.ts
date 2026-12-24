import type { GroundRayHit, WaterZone } from '../core/types';
import { clamp, dist, sstep } from '../core/utils';

export const TILE = 2;

/** Height of the animated water surface (shared by terrain, fishing and effects). */
export const WATER_Y = -0.32;

export const WORLD = {
  minX: -90,
  maxX: 116,
  minZ: -90,
  maxZ: 77,
  waterY: -0.32,
  terrainMinX: -116,
  terrainMaxX: 136,
  terrainMinZ: -112,
  terrainMaxZ: 96,
};

export const FARM = {
  minX: -88,
  maxX: -20,
  minZ: -16,
  maxZ: 53,
  house: { x: -75, z: -3 },
  houseDoor: { x: -72.4, z: 1.1 },
  coop: { x: -78, z: 29 },
  coopDoor: { x: -78, z: 32.2 },
  barn: { x: -78, z: 45 },
  barnDoor: { x: -78, z: 48.4 },
  well: { x: -69, z: 17 },
  pond: { x: -28.5, z: 47, r: 4.2 },
  chest: { x: -66.5, z: 6.5 },
  shippingBin: { x: -62.5, z: 5.2 },
  mailbox: { x: -68.2, z: 1.6 },
  greenhouse: { x: -31.5, z: -2.8 },
  fruitTrees: [
    { x: -85, z: 7, kind: 'apple' },
    { x: -85, z: 14.5, kind: 'peach' },
    { x: -85, z: 22, kind: 'apple' },
  ],
  start: { x: -67.5, z: 4.4 },
  penCoop: { x: -76, z: 36, r: 4.6 },
  penBarn: { x: -72.5, z: 44.2, r: 4.0 },
};

export const FIELD_INITIAL = { cMin: -30, cMax: -21, rMin: 7, rMax: 16 };
export const FIELD_EXPANDED = { cMin: -33, cMax: -18, rMin: 4, rMax: 19 };

export function tileCenter(ix: number, iz: number): { x: number; z: number } {
  return { x: (ix + 0.5) * TILE, z: (iz + 0.5) * TILE };
}

export function tileKey(ix: number, iz: number): string {
  return `${ix},${iz}`;
}

export function worldToTile(x: number, z: number): { ix: number; iz: number; x: number; z: number } {
  const ix = Math.floor(x / TILE);
  const iz = Math.floor(z / TILE);
  const c = tileCenter(ix, iz);
  return { ix, iz, x: c.x, z: c.z };
}

export function isFieldTile(ix: number, iz: number, expanded: boolean): boolean {
  const f = expanded ? FIELD_EXPANDED : FIELD_INITIAL;
  return ix >= f.cMin && ix <= f.cMax && iz >= f.rMin && iz <= f.rMax;
}

export function fieldBounds(expanded: boolean) {
  const f = expanded ? FIELD_EXPANDED : FIELD_INITIAL;
  const a = tileCenter(f.cMin, f.rMin);
  const b = tileCenter(f.cMax, f.rMax);
  return { minX: a.x - TILE / 2, maxX: b.x + TILE / 2, minZ: a.z - TILE / 2, maxZ: b.z + TILE / 2 };
}

// ── Town layout ────────────────────────────────────────────
export const TOWN = {
  plaza: { x: 22, z: 20, r: 8.4 },
  fountain: { x: 22, z: 20, r: 2.15 },
  grocery: { x: 14, z: 6, w: 7, d: 6, rot: 0, door: { x: 14, z: 10.2 }, name: '雾集杂货铺', shop: 'grocery' },
  tackle: { x: 30, z: 6, w: 6.6, d: 6, rot: 0, door: { x: 30, z: 10.2 }, name: '阿澜鱼具店', shop: 'tackle' },
  tavern: { x: 40.2, z: 19, w: 8, d: 6, rot: -Math.PI / 2, door: { x: 35.6, z: 19 }, name: '暖灯酒馆', shop: 'tavern' },
  blacksmith: { x: 6, z: 24, w: 6.4, d: 7, rot: Math.PI / 2, door: { x: 10.1, z: 24 }, name: '巴尔托铁匠铺', shop: 'blacksmith' },
  carpenter: { x: 34.2, z: 34.6, w: 8, d: 6, rot: Math.PI, door: { x: 34.2, z: 30.9 }, name: '木语工坊', shop: 'carpenter' },
  garden: { x: 12.5, z: 29.2, r: 5.0 },
  houses: [
    { x: 3.6, z: 11.2, w: 5.6, d: 5.2, rot: 0.42, style: 0, name: '艾琳的小屋' },
    { x: 50.5, z: 8.6, w: 5.6, d: 5.2, rot: -0.55, style: 1, name: '青禾的旧屋' },
    { x: 49.5, z: 39.5, w: 5.8, d: 5.2, rot: -2.25, style: 2, name: '海风的小屋' },
  ],
  bridge: { x1: 55.5, x2: 78.5, z: 18.5, halfW: 2.35 },
  dock: { x: 44, z1: -31.6, z2: -43.2, halfW: 1.35 },
  pier: { x1: 102.2, x2: 111.6, z: 16, halfW: 1.3 },
};

export const MINE_ENTRANCE = { x: 2, z: -80.5 };
export const MINE_ORIGIN = { x: 420, z: 420, layerGap: 46 };
export const MINE_ROOM_RADIUS = 12.5;
export const FOREST_GLADE = { x: -52, z: -52 };
export const SHRINE = { x: -82, z: -78 };
export const BEACH = { x: 82, z: -30, maxX: 118, maxZ: 64 };

// ── Water ──────────────────────────────────────────────────
export function oceanEdge(z: number): number {
  return 109 + 2.2 * Math.sin(z * 0.07) + 1.2 * Math.sin(z * 0.19 + 1);
}

export function riverX(z: number): number {
  let x = 66 + 1.8 * Math.sin((z - 20) * 0.09);
  if (z > 25) {
    x += (z - 25) * 0.62;
    if (z > 70) x += (z - 70) * 0.95;
  }
  return x;
}

export function riverHalf(z: number): number {
  return 3.6 + 0.8 * Math.sin(z * 0.17 + 1.2) + clamp((z - 60) * 0.03, 0, 2.5);
}

export function riverActive(z: number): boolean {
  return z >= -52 && z <= 86;
}

export const LAKE = { x: 44, z: -52, rx: 21, rz: 17 };

function lakeDistance(x: number, z: number): number {
  const wobble = 1 + 0.045 * Math.sin(z * 0.35) + 0.03 * Math.sin(x * 0.4 + 1.2);
  const rx = LAKE.rx * wobble;
  const rz = LAKE.rz * (1 + 0.04 * Math.sin(x * 0.27));
  const k = Math.sqrt(((x - LAKE.x) / rx) ** 2 + ((z - LAKE.z) / rz) ** 2);
  return (k - 1) * (rx + rz) * 0.5;
}

function pondDistance(x: number, z: number): number {
  const k = Math.hypot(x - FARM.pond.x, z - FARM.pond.z);
  return k - FARM.pond.r;
}

function riverDistance(x: number, z: number): number {
  if (!riverActive(z)) return 999;
  return Math.abs(x - riverX(z)) - riverHalf(z);
}

/** Signed distance to nearest water: positive on land, negative in water. */
export function landDistance(x: number, z: number): number {
  const ocean = oceanEdge(z) - x;
  // South and north margins are land, so the ocean is only east.
  let d = Math.min(ocean, lakeDistance(x, z), pondDistance(x, z), riverDistance(x, z));
  if (x > 122) d = Math.min(d, 122 - x + 4);
  return d;
}

export function waterZoneAt(x: number, z: number): WaterZone | null {
  if (landDistance(x, z) >= 0) return null;
  if (pondDistance(x, z) < 0) return 'pond';
  if (oceanEdge(z) - x < 0) return 'sea';
  if (lakeDistance(x, z) < 0) return 'lake';
  if (riverDistance(x, z) < 0) return 'river';
  return 'sea';
}

export function isOnBridge(x: number, z: number): boolean {
  return x >= TOWN.bridge.x1 && x <= TOWN.bridge.x2 && Math.abs(z - TOWN.bridge.z) <= TOWN.bridge.halfW;
}

export function isOnDock(x: number, z: number): boolean {
  return Math.abs(x - TOWN.dock.x) <= TOWN.dock.halfW && z <= TOWN.dock.z1 && z >= TOWN.dock.z2;
}

export function isOnPier(x: number, z: number): boolean {
  return x >= TOWN.pier.x1 && x <= TOWN.pier.x2 && Math.abs(z - TOWN.pier.z) <= TOWN.pier.halfW;
}

export function isOnDeck(x: number, z: number): boolean {
  return isOnBridge(x, z) || isOnDock(x, z) || isOnPier(x, z);
}

export function deckHeight(x: number, z: number): number {
  if (isOnBridge(x, z)) {
    const t = clamp((x - TOWN.bridge.x1) / (TOWN.bridge.x2 - TOWN.bridge.x1), 0, 1);
    return 0.28 + 0.16 * Math.sin(t * Math.PI);
  }
  if (isOnDock(x, z) || isOnPier(x, z)) return 0.08;
  return 0;
}

// ── Terrain ────────────────────────────────────────────────
function rectDist(x: number, z: number, minX: number, maxX: number, minZ: number, maxZ: number): number {
  const dx = Math.max(minX - x, 0, x - maxX);
  const dz = Math.max(minZ - z, 0, z - maxZ);
  return Math.hypot(dx, dz);
}

function flatMask(x: number, z: number): number {
  const dFarm = rectDist(x, z, FARM.minX - 6, FARM.maxX + 3, FARM.minZ - 4, FARM.maxZ + 4);
  const dTown = rectDist(x, z, -5, 56, -3, 45);
  const dMine = Math.max(0, Math.hypot(x - MINE_ENTRANCE.x, z - (MINE_ENTRANCE.z + 8)) - 10);
  const dForest = Math.max(0, Math.hypot(x - FOREST_GLADE.x, z - FOREST_GLADE.z) - 7);
  const dDock = Math.hypot(x - 44, z + 32) - 8;
  const dBeach = x > 80 ? 0 : 12;
  const d = Math.min(dFarm, dTown, dMine, dForest, dDock, dBeach);
  return sstep(0, 14, d);
}

export function landHeight(x: number, z: number): number {
  const amp = flatMask(x, z);
  let h = 0;
  h += (Math.sin(x * 0.11 + 0.6) * Math.cos(z * 0.085 - 0.3) * 0.55 + Math.sin(x * 0.047 + z * 0.06) * 0.35) * amp;
  h += (Math.sin(x * 0.23 + z * 0.17) * 0.12) * amp;
  // Mountain rise behind the mine (north).
  const m = sstep(-82, -100, z) * (1 - sstep(-12, 4, Math.abs(x - 2)) * 0.35);
  h += m * (5.2 + Math.sin(x * 0.2) * 0.9 + Math.cos(x * 0.09 + 1) * 0.8);
  // Gentle western ridge for depth.
  const west = sstep(-92, -112, x) * (2.4 + Math.sin(z * 0.13) * 0.6);
  h += west;
  return h;
}

export function terrainHeight(x: number, z: number): number {
  const d = landDistance(x, z);
  if (d <= 0) {
    // Riverbeds are a little deeper than the lake shelf.
    const dz = riverDistance(x, z);
    if (dz < 0) return -2.35 - Math.min(0.45, -dz * 0.1);
    return -2.5 + Math.min(0.2, d * 0.1);
  }
  const bank = sstep(0, 2.6, d);
  return -2.5 * (1 - bank) + landHeight(x, z) * bank;
}

/** Ground height for walking entities (accounts for decks). */
export function groundHeight(x: number, z: number): number {
  if (x > 250 && z > 250) return 0; // mine interior
  if (isOnBridge(x, z)) return deckHeight(x, z);
  if (isOnDock(x, z)) return 0.08;
  if (isOnPier(x, z)) return 0.08;
  return terrainHeight(x, z);
}

// ── Zones ──────────────────────────────────────────────────
export type ZoneId = 'farm' | 'town' | 'forest' | 'lake' | 'beach' | 'mountain' | 'mine' | 'meadow';

export function zoneAt(x: number, z: number): ZoneId {
  if (x > 250 && z > 250) return 'mine';
  if (x >= FARM.minX - 2 && x <= FARM.maxX + 4 && z >= FARM.minZ - 3 && z <= FARM.maxZ + 4) return 'farm';
  if (x >= -6 && x <= 57 && z >= -4 && z <= 46) return 'town';
  if (z < -24 && x < 10) return 'forest';
  if (z < -22 && x >= 10) return 'lake';
  if (x >= 81) return 'beach';
  if (z < -70) return 'mountain';
  if (z < -18 && x < -8) return 'forest';
  return 'meadow';
}

export const ZONE_NAMES: Record<ZoneId, string> = {
  farm: '晨雾农场', town: '雾溪小镇', forest: '低语森林', lake: '雾隐湖',
  beach: '晨雾海滩', mountain: '北山矿脉', mine: '雾隐矿洞', meadow: '青草小径',
};

// ── Paths (for terrain coloring, props and grass exclusion) ──
export interface PathDef {
  pts: [number, number][];
  width: number;
  kind: 'dirt' | 'stone' | 'sand';
}

export const PATHS: PathDef[] = [
  // farm yard → town
  { pts: [[-72.4, 1.6], [-68, 6], [-62, 8], [-52, 8.5], [-42, 6], [-32, 4.5], [-22, 8], [-14, 15], [-4, 18.5], [6, 19.5]], width: 1.75, kind: 'dirt' },
  // branch from yard around field east side? small path to field gate
  { pts: [[-60, 8.5], [-57, 11], [-50, 12.5]], width: 1.15, kind: 'dirt' },
  // farm → forest
  { pts: [[-68, 4], [-64, -6], [-59, -20], [-55, -36], [-52, -48], [-52, -52]], width: 1.55, kind: 'dirt' },
  // town west → plaza
  { pts: [[-4, 18.5], [8, 19.2], [13.6, 19.5]], width: 2.3, kind: 'dirt' },
  // plaza ring & spokes
  { pts: [[13.6, 19.5], [15.5, 14.8], [21.8, 12.2], [28.5, 15]], width: 1.8, kind: 'stone' },
  // plaza → grocery & tackle
  { pts: [[14, 10.4], [14, 13.5], [18, 16]], width: 1.5, kind: 'stone' },
  { pts: [[30, 10.4], [29.5, 13.2], [27.8, 15.2]], width: 1.5, kind: 'stone' },
  // plaza → blacksmith & garden
  { pts: [[15.5, 22], [12.5, 23.2], [9.8, 24]], width: 1.5, kind: 'stone' },
  { pts: [[16.2, 24.5], [14, 27], [12.6, 29]], width: 1.25, kind: 'dirt' },
  // plaza → tavern
  { pts: [[30.2, 19.6], [35.8, 19.2]], width: 2.0, kind: 'stone' },
  // plaza → carpenter
  { pts: [[24.5, 26.5], [28.5, 28.2], [34, 30.8]], width: 1.5, kind: 'dirt' },
  // plaza → lake & dock
  { pts: [[22, 12.2], [24, 4], [24, -4], [28, -14], [36, -24], [42.5, -30.5], [44, -33]], width: 1.5, kind: 'dirt' },
  // plaza east → bridge → beach → pier
  { pts: [[29.5, 19.2], [40, 18.8], [52, 18.5], [56.5, 18.5], [77.5, 18.5], [86, 19], [95, 20], [101, 18.2], [103.5, 16]], width: 1.85, kind: 'dirt' },
  // town → forest
  { pts: [[4, 17], [-6, 10], [-12, -4], [-22, -16], [-36, -28], [-46, -41], [-52, -52]], width: 1.45, kind: 'dirt' },
  // town → mine
  { pts: [[19, 12.5], [13, 4], [8, -8], [4, -24], [0, -44], [0, -62], [2, -76]], width: 1.45, kind: 'dirt' },
];

export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

export function pathDistance(x: number, z: number): { d: number; width: number; kind: PathDef['kind'] } {
  let best = { d: 999, width: 1, kind: 'dirt' as PathDef['kind'] };
  for (const p of PATHS) {
    for (let i = 0; i < p.pts.length - 1; i++) {
      const a = p.pts[i];
      const b = p.pts[i + 1];
      const d = distToSegment(x, z, a[0], a[1], b[0], b[1]);
      if (d - p.width < best.d - best.width) {
        best = { d, width: p.width, kind: p.kind };
      }
    }
  }
  return best;
}

export function onPath(x: number, z: number, extra = 0): boolean {
  const info = pathDistance(x, z);
  return info.d <= info.width + extra;
}

export function isInFarm(x: number, z: number, margin = 0): boolean {
  return x >= FARM.minX + margin && x <= FARM.maxX - margin && z >= FARM.minZ + margin && z <= FARM.maxZ - margin;
}

export function isOnBeachSand(x: number, z: number): boolean {
  return x >= 82 && x <= 120 && z >= -34 && z <= 66 && landDistance(x, z) > -0.5;
}

/** Nearest point on water within reach, used for E-key casting and prompts. */
export function nearestWaterPoint(x: number, z: number, maxRange = 10): { x: number; z: number; d: number; zone: WaterZone } | null {
  let best: { x: number; z: number; d: number; zone: WaterZone } | null = null;
  for (let r = 1; r <= maxRange; r += 0.7) {
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const px = x + Math.cos(ang) * r;
      const pz = z + Math.sin(ang) * r;
      const zone = waterZoneAt(px, pz);
      if (zone && (!best || r < best.d)) {
        best = { x: px, z: pz, d: r, zone };
      }
    }
    if (best) break;
  }
  return best;
}

export function withinPlaza(x: number, z: number, pad = 0): boolean {
  return dist(x, z, TOWN.plaza.x, TOWN.plaza.z) <= TOWN.plaza.r + pad;
}

export interface WorldPropPoint {
  x: number;
  z: number;
  rot?: number;
}

/** A few fixed world coordinates that gameplay modules reuse. */
export const SPOTS = {
  lakeDockEnd: { x: 44, z: -42.4 },
  lakeDockMid: { x: 44, z: -37.5 },
  riverBridgeWest: { x: 54.6, z: 18.5 },
  riverBridgeEast: { x: 79.4, z: 18.5 },
  pierEnd: { x: 110.4, z: 16 },
  beachCenter: { x: 93, z: 20 },
  forestGlade: { x: -52, z: -52 },
  shrine: { x: -82, z: -78 },
  mineEntrance: { x: 2, z: -77.5 },
} as const;

// Silence unused import warnings for utility helpers used by modules built later.
void sstep;
export type { GroundRayHit };
