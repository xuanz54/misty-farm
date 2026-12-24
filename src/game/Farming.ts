import * as THREE from 'three';
import type { GameState, TileState } from '../core/types';
import { ITEMS } from '../data/items';
import { CROPS, isCropInSeason } from '../data/crops';
import { createDebrisModel, createCropModel, type DebrisRig } from '../world/models/flora';
import { TILE, isFieldTile, tileCenter, tileKey, worldToTile } from '../world/map';
import { clamp } from '../core/utils';
import type { Game } from './Game';

export type DebrisType = 'weed' | 'rock' | 'branch';

const DEBRIS: { ix: number; iz: number; type: DebrisType }[] = [
  { ix: -28, iz: 9, type: 'weed' },
  { ix: -25, iz: 10, type: 'rock' },
  { ix: -23, iz: 8, type: 'branch' },
  { ix: -29, iz: 12, type: 'branch' },
  { ix: -26, iz: 13, type: 'weed' },
  { ix: -22, iz: 14, type: 'rock' },
  { ix: -27, iz: 15, type: 'weed' },
  { ix: -24, iz: 16, type: 'branch' },
  { ix: -28, iz: 8, type: 'rock' },
];

const EXTRA_DEBRIS: { ix: number; iz: number; type: DebrisType }[] = [
  { ix: -32, iz: 6, type: 'weed' },
  { ix: -31, iz: 9, type: 'rock' },
  { ix: -33, iz: 11, type: 'branch' },
  { ix: -30, iz: 14, type: 'weed' },
  { ix: -32, iz: 17, type: 'rock' },
  { ix: -29, iz: 19, type: 'branch' },
  { ix: -21, iz: 18, type: 'weed' },
  { ix: -19, iz: 17, type: 'rock' },
  { ix: -20, iz: 5, type: 'branch' },
  { ix: -32, iz: 4, type: 'weed' },
];

const SOIL_DRY = new THREE.MeshStandardMaterial({ color: '#9c7651', roughness: 1, flatShading: true });
const SOIL_WET = new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.78, flatShading: true });
const WITHER_MAT = new THREE.MeshStandardMaterial({ color: '#8c7152', roughness: 1, flatShading: true });

export type WaterToolResult = 'debris' | 'wrong-tool' | 'done' | 'none';

interface TileVis {
  soil: THREE.Mesh;
  crop: THREE.Group | null;
  cropKey: string;
  stage: number;
}

export class FarmingSystem {
  private soilGeo = new THREE.BoxGeometry(TILE - 0.14, 0.12, TILE - 0.14);
  private root = new THREE.Group();
  private tileVis = new Map<string, TileVis>();
  private debrisGroups = new Map<string, { rig: DebrisRig; type: DebrisType }>();
  private highlight: THREE.Mesh;
  private highlightMat: THREE.MeshBasicMaterial;
  private wetCount = 0;

  constructor(private game: Game) {
    this.root.name = 'FarmTiles';
    game.world.scene.add(this.root);
    this.highlightMat = new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.32, depthWrite: false });
    this.highlight = new THREE.Mesh(new THREE.PlaneGeometry(TILE - 0.08, TILE - 0.08), this.highlightMat);
    this.highlight.rotation.x = -Math.PI / 2;
    this.highlight.visible = false;
    this.highlight.renderOrder = 3;
    game.world.scene.add(this.highlight);
  }

  get tileCount(): number {
    return this.tileVis.size;
  }

  init(): void {
    this.refreshDebris();
    this.rebuildAll();
  }

  // ── debris ─────────────────────────────────────────────────
  refreshDebris(): void {
    const s = this.game.state;
    const list = [...DEBRIS, ...(s.flags.farmExpansion ? EXTRA_DEBRIS : [])];
    const wanted = new Set<string>();
    for (const d of list) {
      const key = tileKey(d.ix, d.iz);
      if (s.debrisCleared.includes(key)) continue;
      wanted.add(key);
      if (this.debrisGroups.has(key)) continue;
      const rig = createDebrisModel(d.type);
      const c = tileCenter(d.ix, d.iz);
      rig.group.position.set(c.x, 0.02, c.z);
      rig.group.rotation.y = ((d.ix * 37 + d.iz * 53) % 628) / 100;
      rig.group.scale.setScalar(1.05);
      rig.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = false; } });
      this.root.add(rig.group);
      this.debrisGroups.set(key, { rig, type: d.type });
    }
    for (const [key, d] of this.debrisGroups) {
      if (!wanted.has(key)) {
        this.root.remove(d.rig.group);
        this.debrisGroups.delete(key);
      }
    }
  }

  debrisAt(key: string): DebrisType | null {
    return this.debrisGroups.get(key)?.type ?? null;
  }

  private clearDebris(key: string, x: number, z: number): void {
    const d = this.debrisGroups.get(key);
    if (!d) return;
    this.root.remove(d.rig.group);
    this.debrisGroups.delete(key);
    const s = this.game.state;
    if (!s.debrisCleared.includes(key)) s.debrisCleared.push(key);
    // Small bonus for clearing the overgrown field.
    const drop = d.type === 'weed' ? 'hay' : d.type === 'rock' ? 'stone' : 'wood';
    this.game.giveItem(drop, 1, { x, z });
  }

  // ── tile visuals ───────────────────────────────────────────
  private stageFor(cropId: string, growth: number): number {
    const def = CROPS[cropId];
    if (!def) return 0;
    if (growth >= def.growDays) return 4;
    return clamp(Math.floor((growth / def.growDays) * 4), 0, 3);
  }

  private makeWithered(): THREE.Group {
    const g = new THREE.Group();
    const mk = (rx: number, rz: number, x: number, z: number, h: number) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, h, 5), WITHER_MAT);
      m.position.set(x, h / 2, z);
      m.rotation.set(rx, 0, rz);
      g.add(m);
    };
    mk(0.25, 0.2, 0, 0, 0.42);
    mk(-0.3, -0.15, 0.1, 0.06, 0.34);
    mk(0.1, -0.45, -0.08, -0.05, 0.3);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 5, 4), WITHER_MAT);
    leaf.scale.set(1.5, 0.35, 0.8);
    leaf.position.set(-0.16, 0.2, 0.05);
    leaf.rotation.z = 0.5;
    g.add(leaf);
    return g;
  }

  refreshTile(ix: number, iz: number): void {
    const key = tileKey(ix, iz);
    const ts = this.game.state.tiles[key];
    let vis = this.tileVis.get(key);
    const c = tileCenter(ix, iz);
    if (!ts || !ts.tilled) {
      if (vis) {
        this.root.remove(vis.soil);
        if (vis.crop) this.root.remove(vis.crop);
        this.tileVis.delete(key);
      }
      return;
    }
    if (!vis) {
      const soil = new THREE.Mesh(this.soilGeo, ts.watered ? SOIL_WET : SOIL_DRY);
      soil.position.set(c.x, 0.045, c.z);
      soil.receiveShadow = true;
      soil.castShadow = false;
      this.root.add(soil);
      vis = { soil, crop: null, cropKey: '', stage: -1 };
      this.tileVis.set(key, vis);
    }
    vis.soil.material = ts.watered ? SOIL_WET : SOIL_DRY;
    const variant = (Math.abs(ix * 7 + iz * 13)) % 3;
    if (ts.cropId) {
      const stage = ts.growth < 0 ? -1 : this.stageFor(ts.cropId, ts.growth);
      const ck = `${ts.cropId}|${stage}|${variant}`;
      if (vis.cropKey !== ck) {
        if (vis.crop) this.root.remove(vis.crop);
        if (stage < 0) {
          vis.crop = this.makeWithered();
        } else {
          vis.crop = createCropModel(ts.cropId, stage, variant);
        }
        vis.crop.position.set(c.x, 0.07, c.z + (variant - 1) * 0.06);
        this.root.add(vis.crop);
        vis.cropKey = ck;
        vis.stage = stage;
      }
    } else if (vis.crop) {
      this.root.remove(vis.crop);
      vis.crop = null;
      vis.cropKey = '';
      vis.stage = -1;
    }
  }

  rebuildAll(): void {
    const keys = new Set<string>();
    for (const k of Object.keys(this.game.state.tiles)) keys.add(k);
    for (const k of this.tileVis.keys()) keys.add(k);
    for (const k of keys) {
      const [ix, iz] = k.split(',').map(Number);
      this.refreshTile(ix, iz);
    }
  }

  /** Target info for the pointer highlight; returns null if outside farmable area. */
  tileAtWorld(x: number, z: number): { ix: number; iz: number; key: string; cx: number; cz: number } | null {
    const t = worldToTile(x, z);
    if (!isFieldTile(t.ix, t.iz, this.game.state.flags.farmExpansion)) return null;
    return { ix: t.ix, iz: t.iz, key: tileKey(t.ix, t.iz), cx: t.x, cz: t.z };
  }

  updateHighlight(ix: number | null, iz: number | null, mode: 'ok' | 'warn' | 'none'): void {
    if (ix === null || iz === null || mode === 'none') {
      this.highlight.visible = false;
      return;
    }
    const c = tileCenter(ix, iz);
    this.highlight.position.set(c.x, 0.115, c.z);
    this.highlight.visible = true;
    this.highlightMat.color.set(mode === 'ok' ? '#ffe9a8' : '#ef8a6a');
  }

  // ── actions ────────────────────────────────────────────────
  /** Returns true if a tile/highlight action is valid here. */
  canActAt(x: number, z: number): boolean {
    return this.tileAtWorld(x, z) !== null;
  }

  /** Check debris at a position; handles clearing if the right tool is used. */
  tryDebris(x: number, z: number, tool: 'hoe' | 'can' | 'pickaxe' | 'axe' | 'rod'): boolean | 'wrong' {
    const t = worldToTile(x, z);
    const key = tileKey(t.ix, t.iz);
    const d = this.debrisGroups.get(key);
    if (!d) return false;
    const need = d.type === 'weed' ? 'hoe' : d.type === 'rock' ? 'pickaxe' : 'axe';
    if (tool !== need) return 'wrong';
    this.clearDebris(key, t.x, t.z);
    return true;
  }

  till(ix: number, iz: number): boolean {
    const s = this.game.state;
    if (!isFieldTile(ix, iz, s.flags.farmExpansion)) return false;
    const key = tileKey(ix, iz);
    const c = tileCenter(ix, iz);
    let ts = s.tiles[key];
    if (ts && ts.tilled) {
      if (ts.cropId) {
        if (ts.growth < 0) {
          // clear withered crop
          ts.cropId = undefined;
          ts.growth = 0;
          this.refreshTile(ix, iz);
          this.game.audio.hoe();
          this.game.playerAction('hoe', 0.36);
          return true;
        }
        this.game.toast('这里已经种着作物了', 'info');
        return false;
      }
      // un-till empty soil? keep tilled (no-op)
      this.game.toast('这块地已经开垦好了，可以播种', 'info');
      return false;
    }
    if (!this.game.spendEnergy(2)) return false;
    const raining = s.weather === 'rain' || s.weather === 'storm';
    ts = { tilled: true, watered: raining, cropId: undefined, growth: 0 };
    s.tiles[key] = ts;
    s.stats.tilled++;
    this.refreshTile(ix, iz);
    this.game.audio.hoe();
    this.game.playerAction('hoe', 0.36);
    this.game.burstDust(c.x, c.z, '#b69268');
    return true;
  }

  water(ix: number, iz: number): boolean {
    const s = this.game.state;
    const key = tileKey(ix, iz);
    const ts = s.tiles[key];
    if (!ts || !ts.tilled) {
      this.game.toast('这里还没有开垦，先用锄头翻土吧', 'info');
      return false;
    }
    if (ts.watered) {
      this.game.toast('这块地已经浇过水了', 'info');
      return false;
    }
    if (s.canWater <= 0) {
      this.game.toast('水壶空了，去水边或水井补充水量吧', 'warn');
      this.game.audio.error();
      return false;
    }
    if (!this.game.spendEnergy(1)) return false;
    ts.watered = true;
    s.canWater--;
    this.game.audio.water();
    this.game.playerAction('water', 0.4);
    const c = tileCenter(ix, iz);
    this.game.burstDust(c.x, c.z, '#8fd0e6');
    this.refreshTile(ix, iz);
    return true;
  }

  plant(ix: number, iz: number, seedId: string): boolean {
    const s = this.game.state;
    const def = ITEMS[seedId];
    if (!def || !def.seedCrop) return false;
    const crop = CROPS[def.seedCrop];
    const key = tileKey(ix, iz);
    const ts = s.tiles[key];
    if (!ts || !ts.tilled) {
      this.game.toast('先用锄头开垦这块地，再播种', 'info');
      return false;
    }
    if (ts.cropId) {
      this.game.toast(ts.growth < 0 ? '这里有一株枯萎的作物，先用锄头清理掉' : '这块地已经种了作物', 'info');
      return false;
    }
    if (!s.flags.greenhouse && !isCropInSeason(crop.id, s.season)) {
      this.game.toast(`${crop.name}不适合在${['春', '夏', '秋', '冬'][s.season]}季露天种植${s.flags.greenhouse ? '' : '（修复温室后可解除限制）'}`, 'warn');
      this.game.audio.error();
      return false;
    }
    if (!this.game.spendEnergy(1)) return false;
    ts.cropId = crop.id;
    ts.growth = 0;
    this.refreshTile(ix, iz);
    this.game.audio.plant();
    this.game.playerAction('plant', 0.3);
    return true;
  }

  /** Harvest a mature crop. Returns true if something was harvested. */
  harvest(ix: number, iz: number): boolean {
    const s = this.game.state;
    const key = tileKey(ix, iz);
    const ts = s.tiles[key];
    if (!ts || !ts.cropId || ts.growth < 0) return false;
    const crop = CROPS[ts.cropId];
    if (!crop || ts.growth < crop.growDays) return false;
    if (!this.game.spendEnergy(1)) return false;
    const count = crop.yieldMin + Math.floor(Math.random() * (crop.yieldMax - crop.yieldMin + 1));
    const c = tileCenter(ix, iz);
    this.game.giveItem(crop.id, count, { x: c.x, z: c.z });
    s.stats.harvested += count;
    ts.cropId = undefined;
    ts.growth = 0;
    this.refreshTile(ix, iz);
    this.game.audio.harvest();
    this.game.playerAction('pickup', 0.32);
    this.game.burstDust(c.x, c.z, '#e7c66a', 10);
    return true;
  }

  isMature(ix: number, iz: number): boolean {
    const ts = this.game.state.tiles[tileKey(ix, iz)];
    if (!ts || !ts.cropId || ts.growth < 0) return false;
    const crop = CROPS[ts.cropId];
    return !!crop && ts.growth >= crop.growDays;
  }

  /** Overnight growth using yesterday's watered flags. */
  growAll(): { grown: number; matured: number; withered: number } {
    const s = this.game.state;
    let grown = 0, matured = 0, withered = 0;
    for (const key of Object.keys(s.tiles)) {
      const ts = s.tiles[key];
      if (!ts.tilled || !ts.cropId || ts.growth < 0) continue;
      const crop = CROPS[ts.cropId];
      if (!crop) continue;
      if (!s.flags.greenhouse && !isCropInSeason(crop.id, s.season)) {
        ts.growth = -1;
        withered++;
        continue;
      }
      if (ts.watered && ts.growth < crop.growDays) {
        ts.growth = Math.min(crop.growDays, ts.growth + 1);
        ts.wateredDays = (ts.wateredDays ?? 0) + 1;
        grown++;
        if (ts.growth >= crop.growDays) matured++;
      }
    }
    return { grown, matured, withered };
  }

  /** Reset watering flags after growth and apply rain / sprinklers. */
  resetWater(): void {
    const s = this.game.state;
    const rainy = s.weather === 'rain' || s.weather === 'storm';
    for (const key of Object.keys(s.tiles)) {
      const ts = s.tiles[key];
      if (ts.tilled) ts.watered = rainy;
    }
    // Sprinklers water the four neighbouring tiles.
    let sprinkled = 0;
    for (const p of s.placed) {
      if (p.type !== 'sprinkler') continue;
      const t = worldToTile(p.x, p.z);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
        const ts = s.tiles[tileKey(t.ix + dx, t.iz + dz)];
        if (ts && ts.tilled) { ts.watered = true; sprinkled++; }
      }
    }
    if (sprinkled > 0 && !rainy) this.game.toast(`洒水器在清晨自动浇灌了农田`, 'good');
    this.rebuildAll();
  }

  /** Refill the watering can from a well or water edge. */
  fillCan(): void {
    const s = this.game.state;
    const maxCan = s.toolTiers.can >= 1 ? 40 : 20;
    if (s.canWater >= maxCan) {
      this.game.toast('洒水壶已经装满了', 'info');
      return;
    }
    s.canWater = maxCan;
    this.game.audio.refill();
    this.game.toast(`洒水壶装满了（${maxCan}/${maxCan}）`, 'good');
  }

  /** After buying the farm expansion: remove highlight and spawn extra debris. */
  onExpand(): void {
    this.refreshDebris();
  }

  /** Watering can capacity helper for HUD. */
  canCapacity(state: GameState): number {
    return state.toolTiers.can >= 1 ? 40 : 20;
  }

  /** Debug/test helper: number of tiles currently with crops. */
  cropCount(): number {
    let n = 0;
    const tiles = this.game.state.tiles;
    for (const k of Object.keys(tiles)) if (tiles[k] && tiles[k].cropId) n++;
    return n;
  }

  get soilGeoRef(): THREE.BoxGeometry { return this.soilGeo; }
}

export type { TileState };
