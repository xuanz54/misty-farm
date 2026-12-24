import * as THREE from 'three';
import type { GameState } from '../core/types';
import { createOreNode, type OreNodeRig, type OreNodeType } from '../world/models/fauna';
import { MINE_ORIGIN, MINE_ROOM_RADIUS } from '../world/map';
import type { Game } from './Game';

export interface MineNode {
  key: string;
  layer: number;
  index: number;
  type: OreNodeType;
  lx: number;
  lz: number;
  x: number;
  z: number;
  rig: OreNodeRig;
  hp: number;
  maxHp: number;
  alive: boolean;
  shakeT: number;
}

const NODE_HP: Record<OreNodeType, number> = { stone: 2, copper: 2, iron: 3, gold: 3, crystal: 3, gem: 4 };
const NODE_NAMES: Record<OreNodeType, string> = { stone: '岩石', copper: '铜矿脉', iron: '铁矿脉', gold: '金矿脉', crystal: '水晶簇', gem: '稀有宝石矿' };
const LAYER_TYPES: OreNodeType[][] = [
  ['stone', 'stone', 'stone', 'stone', 'stone', 'stone', 'stone', 'copper', 'copper', 'copper', 'copper', 'copper'],
  ['stone', 'stone', 'stone', 'copper', 'copper', 'copper', 'copper', 'iron', 'iron', 'iron', 'iron'],
  ['iron', 'iron', 'iron', 'gold', 'gold', 'gold', 'gold', 'crystal', 'crystal', 'crystal', 'gem', 'gem'],
];

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

export type MineHitResult = 'none' | 'far' | 'hit' | 'break' | 'depleted';

export class MiningSystem {
  nodes: MineNode[][] = [[], [], []];
  layerNames = ['浅层矿洞 · 铜矿脉', '深层矿洞 · 铁矿脉', '水晶矿洞 · 宝石与水晶'];
  private day = -1;
  private removals: { node: MineNode; t: number }[] = [];

  constructor(private game: Game) {}

  static canEnter(layer: number, tiers: GameState['toolTiers']): boolean {
    if (layer <= 0) return true;
    if (layer === 1) return tiers.pickaxe >= 1;
    return tiers.pickaxe >= 2;
  }

  static lockHint(layer: number): string {
    return layer === 1 ? '需要铜镐（在铁匠铺升级或在制作面板打造）' : layer === 2 ? '需要铁镐（铜镐的下一级）' : '';
  }

  nodeKey(layer: number, index: number): string {
    return `node_${layer}_${index}`;
  }

  /** (Re)generate today's nodes for all layers. */
  rebuild(state: GameState): void {
    this.day = state.totalDays;
    this.removals = [];
    for (let layer = 0; layer < 3; layer++) {
      for (const n of this.nodes[layer]) n.rig.group.removeFromParent();
      const types = LAYER_TYPES[layer];
      const rng = seeded(9001 + state.totalDays * 131 + layer * 977);
      const list: MineNode[] = [];
      const c = this.game.world.mineCenter(layer);
      for (let i = 0; i < types.length; i++) {
        const type = types[i];
        let lx = 0, lz = 0, ok = false;
        for (let attempt = 0; attempt < 90 && !ok; attempt++) {
          const a = rng() * Math.PI * 2;
          const r = 4.2 + rng() * 5.6;
          lx = Math.cos(a) * r;
          lz = Math.sin(a) * r;
          if (Math.abs(lx) < 2.3) continue;
          if (Math.abs(lz) > 7.2) continue;
          if (list.some((n) => Math.hypot(n.lx - lx, n.lz - lz) < 2.0)) continue;
          ok = true;
        }
        if (!ok) continue;
        const rig = createOreNode(type, layer, i);
        // Remove per-node point lights to keep the forward renderer fast.
        rig.group.traverse((o) => {
          if ((o as THREE.PointLight).isPointLight) o.parent?.remove(o);
        });
        rig.group.position.set(c.x + lx, 0, c.z + lz);
        rig.group.rotation.y = rng() * 6.28;
        this.game.world.mineGroups[layer].add(rig.group);
        const key = this.nodeKey(layer, i);
        const taken = !!state.takenToday[key];
        rig.group.visible = !taken;
        const node: MineNode = {
          key, layer, index: i, type, lx, lz, x: c.x + lx, z: c.z + lz, rig, hp: NODE_HP[type], maxHp: NODE_HP[type], alive: !taken, shakeT: 0,
        };
        list.push(node);
      }
      this.nodes[layer] = list;
    }
  }

  /** Hide broken nodes for the current day (e.g. right after load). */
  syncTaken(state: GameState): void {
    for (let layer = 0; layer < 3; layer++) {
      for (const n of this.nodes[layer]) {
        const taken = !!state.takenToday[n.key];
        n.alive = !taken;
        n.rig.group.visible = !taken;
        if (!taken) n.hp = n.maxHp;
      }
    }
  }

  aliveNodes(layer: number): MineNode[] {
    return this.nodes[layer].filter((n) => n.alive);
  }

  blockedAt(x: number, z: number, r: number, layer = this.game.world.mineLayer): boolean {
    for (const n of this.nodes[layer]) {
      if (!n.alive) continue;
      if (Math.hypot(x - n.x, z - n.z) < 0.78 + r) return true;
    }
    return false;
  }

  /** Map an interaction point to the nearest alive node within reach. */
  nodeNear(px: number, pz: number, tx: number, tz: number, pickReach = 2.9): { node: MineNode | null; far: boolean } {
    const layer = this.game.world.mineLayer;
    let best: MineNode | null = null;
    let bd = 1.9;
    for (const n of this.nodes[layer]) {
      if (!n.alive) continue;
      const d = Math.hypot(n.x - tx, n.z - tz);
      if (d < bd) { bd = d; best = n; }
    }
    if (!best) {
      // fallback: nearest node to the player if they are standing right next to one
      let pd = 2.15;
      for (const n of this.nodes[layer]) {
        if (!n.alive) continue;
        const d = Math.hypot(n.x - px, n.z - pz);
        if (d < pd) { pd = d; best = n; }
      }
    }
    if (!best) return { node: null, far: false };
    const pd2 = Math.hypot(best.x - px, best.z - pz);
    if (pd2 > pickReach) return { node: best, far: true };
    return { node: best, far: false };
  }

  swing(node: MineNode, state: GameState): MineHitResult {
    const g = this.game;
    if (!node.alive) return 'depleted';
    if (!g.spendEnergy(3)) return 'none';
    const tier = state.toolTiers.pickaxe;
    const dmg = 1 + tier * 0.55 + (g.hasBuff('mining') ? 0.3 : 0);
    node.hp -= dmg;
    node.shakeT = 0.3;
    const c = g.world.mineCenter(node.layer);
    if (node.hp <= 0.001) {
      this.removeNode(node, state);
      return 'break';
    }
    g.audio.rockHit();
    g.playerAction('pick', 0.4);
    g.burstDust(node.x, node.z, '#c7c2b4', 8);
    g.player.facing = Math.atan2(node.x - g.playerPos.x, node.z - g.playerPos.z);
    void c;
    return 'hit';
  }

  private removeNode(node: MineNode, state: GameState): void {
    const g = this.game;
    node.alive = false;
    state.takenToday[node.key] = 1;
    this.removals.push({ node, t: 0 });
    g.audio.oreBreak();
    g.playerAction('pick', 0.5);
    g.player.facing = Math.atan2(node.x - g.playerPos.x, node.z - g.playerPos.z);
    g.burstDust(node.x, node.z, node.type === 'stone' ? '#b8b4aa' : node.type === 'copper' ? '#e09a62' : node.type === 'iron' ? '#d7c9b0' : node.type === 'gold' ? '#ffe07a' : node.type === 'crystal' ? '#9adcf2' : '#ef9ae8', 16);
    const y = 0.02;
    const drops: [string, number][] = [];
    switch (node.type) {
      case 'stone': drops.push(['stone', 1 + Math.floor(Math.random() * 2)]); break;
      case 'copper': drops.push(['copper_ore', 2 + Math.floor(Math.random() * 2)]); if (Math.random() < 0.4) drops.push(['stone', 1]); break;
      case 'iron': drops.push(['iron_ore', 2 + Math.floor(Math.random() * 2)]); if (Math.random() < 0.4) drops.push(['stone', 1]); break;
      case 'gold': drops.push(['gold_ore', 2 + Math.floor(Math.random() * 2)]); drops.push(['stone', 1]); break;
      case 'crystal': drops.push(['crystal', 1 + Math.floor(Math.random() * 2)]); if (Math.random() < 0.5) drops.push(['stone', 1]); break;
      case 'gem': drops.push(['gem', 1]); drops.push(['crystal', 1]); break;
    }
    let ores = 0;
    drops.forEach(([id, count], i) => {
      g.physics.spawnDrop(id, count, node.x, y, node.z, 0.8 + i * 0.15);
      ores += count;
    });
    state.stats.oresMined += ores;
  }

  nodeName(type: OreNodeType): string {
    return NODE_NAMES[type];
  }

  update(dt: number): void {
    for (const layer of this.nodes) {
      for (const n of layer) {
        if (n.shakeT > 0) {
          n.shakeT = Math.max(0, n.shakeT - dt);
          const k = n.shakeT / 0.3;
          n.rig.group.position.x = n.x + Math.sin(n.shakeT * 70) * 0.06 * k;
          n.rig.group.position.z = n.z + Math.cos(n.shakeT * 61) * 0.05 * k;
          if (n.shakeT === 0) n.rig.group.position.set(n.x, 0, n.z);
        }
      }
    }
    for (let i = this.removals.length - 1; i >= 0; i--) {
      const r = this.removals[i];
      r.t += dt;
      const k = Math.min(1, r.t / 0.35);
      r.node.rig.group.scale.setScalar(1 - k * 0.85);
      r.node.rig.group.position.y = -k * 0.4;
      if (k >= 1) {
        r.node.rig.group.visible = false;
        r.node.rig.group.scale.setScalar(1);
        r.node.rig.group.position.set(r.node.x, 0, r.node.z);
        this.removals.splice(i, 1);
      }
    }
  }

  /** Positions used by HUD prompt checks. */
  exitPos(layer: number): { x: number; z: number } {
    return { x: MINE_ORIGIN.x + layer * MINE_ORIGIN.layerGap, z: MINE_ORIGIN.z + 8.9 };
  }

  descentPos(layer: number): { x: number; z: number } {
    return { x: MINE_ORIGIN.x + layer * MINE_ORIGIN.layerGap, z: MINE_ORIGIN.z - 8.9 };
  }

  get roomRadius(): number {
    return MINE_ROOM_RADIUS;
  }
}
