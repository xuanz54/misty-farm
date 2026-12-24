import * as THREE from 'three';
import type { Commission, GameState, NpcState } from '../core/types';
import { NPCS, NPC_MAP, npcSpotAt, npcStatusAt, type NpcDef, type NpcSpot } from '../data/npcs';
import { ITEMS } from '../data/items';
import { createFigure, type FigureRig } from '../world/models/core';
import { countItem, removeFromSlot, removeItem } from './Inventory';
import { clamp } from '../core/utils';
import { groundHeight } from '../world/map';
import type { Game } from './Game';

interface NpcVis {
  def: NpcDef;
  rig: FigureRig;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  spotLabel: string;
  stage: boolean;
  everPlaced: boolean;
  commuteT: number;
  facing: number;
  phase: number;
  moving: boolean;
  visibleNow: boolean;
  talkAnim: number;
}

export interface GiftResult {
  ok: boolean;
  reaction?: string;
  label?: string;
  delta?: number;
}

export interface QuestResult {
  ok: boolean;
  message: string;
  gold?: number;
  affection?: number;
}

function angDelta(cur: number, target: number, k: number): number {
  let d = target - cur;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return cur + d * clamp(k, 0, 1);
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Town residents: schedules, walking rigs, dialogue, gifting and commissions. */
export class NpcSystem {
  vis: NpcVis[] = [];
  private group = new THREE.Group();
  private tmp = new THREE.Vector3();

  constructor(private game: Game) {
    this.group.name = 'Npcs';
    game.world.scene.add(this.group);
  }

  init(state: GameState): void {
    for (const def of NPCS) {
      if (!state.npcs[def.id]) state.npcs[def.id] = { affection: 0, talkedToday: false, giftedToday: false, questDone: false };
    }
    for (const def of NPCS) {
      const rig = createFigure(def.look);
      rig.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; }
      });
      rig.root.visible = false;
      this.group.add(rig.root);
      const spot = npcSpotAt(def, 8);
      const vis: NpcVis = {
        def, rig,
        x: spot?.x ?? 0, z: spot?.z ?? 0,
        targetX: spot?.x ?? 0, targetZ: spot?.z ?? 0,
        spotLabel: spot?.label ?? '',
        stage: false, everPlaced: false, commuteT: 0,
        facing: Math.random() * Math.PI * 2, phase: Math.random() * 6, moving: false, visibleNow: false, talkAnim: 0,
      };
      this.vis.push(vis);
    }
  }

  byId(id: string): NpcVis | undefined {
    return this.vis.find((v) => v.def.id === id);
  }

  def(id: string): NpcDef | undefined {
    return NPC_MAP[id];
  }

  /** Update the cached "max hearts across all residents" stat. */
  refreshHearts(state: GameState): void {
    let best = 0;
    for (const def of NPCS) {
      const st = state.npcs[def.id];
      if (!st) continue;
      best = Math.max(best, Math.floor(st.affection / 10));
    }
    state.stats.npcHearts = Math.max(0, best);
  }

  private startCommute(v: NpcVis, spot: NpcSpot, delay = 2.6): void {
    v.commuteT = delay + Math.random() * 1.4;
    v.targetX = spot.x;
    v.targetZ = spot.z;
    v.spotLabel = spot.label;
    v.rig.root.visible = false;
    v.visibleNow = false;
  }

  update(dt: number, hour: number, playerX: number, playerZ: number): void {
    const world = this.game.world;
    for (const v of this.vis) {
      const root = v.rig.root;
      const spot = npcSpotAt(v.def, hour);
      if (v.commuteT > 0) {
        v.commuteT -= dt;
        root.visible = false;
        v.visibleNow = false;
        if (v.commuteT <= 0) {
          v.x = v.targetX; v.z = v.targetZ;
          v.facing = Math.random() * Math.PI * 2;
        }
        continue;
      }
      if (!spot) {
        root.visible = false;
        v.visibleNow = false;
        v.stage = false;
        continue;
      }
      if (!v.stage) {
        v.stage = true;
        if (!v.everPlaced) {
          v.everPlaced = true;
          v.x = spot.x; v.z = spot.z;
          v.targetX = spot.x; v.targetZ = spot.z;
          v.spotLabel = spot.label;
          v.facing = Math.random() * Math.PI * 2;
        } else if (Math.hypot(v.x - spot.x, v.z - spot.z) > 24) {
          this.startCommute(v, spot, 2.4);
          continue;
        } else {
          v.targetX = spot.x; v.targetZ = spot.z; v.spotLabel = spot.label;
        }
      } else if (Math.abs(v.targetX - spot.x) > 0.05 || Math.abs(v.targetZ - spot.z) > 0.05) {
        if (Math.hypot(v.x - spot.x, v.z - spot.z) > 24) {
          this.startCommute(v, spot, 2.4);
          continue;
        }
        v.targetX = spot.x; v.targetZ = spot.z; v.spotLabel = spot.label;
      }
      root.visible = true;
      v.visibleNow = true;
      // Face the player when close, otherwise walk toward the scheduled spot.
      const nearPlayer = Math.hypot(playerX - v.x, playerZ - v.z) < 3.1 && !world.inMine;
      const dx = v.targetX - v.x, dz = v.targetZ - v.z;
      const dd = Math.hypot(dx, dz);
      if (nearPlayer) {
        v.moving = false;
        v.facing = angDelta(v.facing, Math.atan2(playerX - v.x, playerZ - v.z), dt * 6);
      } else if (dd > 0.18) {
        v.moving = true;
        const sp = 1.85;
        const step = Math.min(dd, sp * dt);
        const nx = v.x + (dx / dd) * step;
        const nz = v.z + (dz / dd) * step;
        const bx = world.isBlocked(nx, v.z, 0.34, false);
        const bz = world.isBlocked(v.x, nz, 0.34, false);
        if (!world.isBlocked(nx, nz, 0.34, false)) { v.x = nx; v.z = nz; }
        else if (!bx) { v.x = nx; }
        else if (!bz) { v.z = nz; }
        else {
          // Stuck on a prop: hop to the spot if it's close, else wait.
          if (dd < 4) { v.x = v.targetX; v.z = v.targetZ; }
        }
        v.facing = angDelta(v.facing, Math.atan2(dx, dz), dt * 7);
      } else {
        v.moving = false;
        v.facing = angDelta(v.facing, Math.atan2(playerX - v.x, playerZ - v.z), dt * 1.5);
      }
      // Animate
      const rig = v.rig;
      if (v.moving) {
        v.phase += dt * 8.2;
        const sw = Math.sin(v.phase);
        rig.legL.rotation.x = sw * 0.62;
        rig.legR.rotation.x = -sw * 0.62;
        rig.armL.rotation.x = -sw * 0.5;
        rig.armR.rotation.x = sw * 0.5;
        rig.body.position.y = Math.abs(Math.cos(v.phase)) * 0.028;
        rig.torso.rotation.x = 0.04;
      } else {
        rig.legL.rotation.x += (0 - rig.legL.rotation.x) * Math.min(1, dt * 8);
        rig.legR.rotation.x += (0 - rig.legR.rotation.x) * Math.min(1, dt * 8);
        const t = world.totalTime;
        const talk = v.talkAnim > 0 ? Math.sin(t * 14) * 0.18 : 0;
        if (v.talkAnim > 0) v.talkAnim -= dt;
        rig.armL.rotation.x += ((Math.sin(t * 1.6 + v.phase) * 0.04) - rig.armL.rotation.x) * Math.min(1, dt * 5);
        rig.armR.rotation.x += ((Math.sin(t * 1.6 + v.phase + 1) * 0.04 - talk) - rig.armR.rotation.x) * Math.min(1, dt * 8);
        rig.armR.rotation.z = -0.06 - (v.talkAnim > 0 ? 0.25 + Math.sin(t * 10) * 0.2 : 0);
        rig.body.position.y = Math.sin(t * 1.8 + v.phase) * 0.012;
        rig.torso.rotation.x = 0;
        rig.head.rotation.y = Math.sin(t * 0.7 + v.phase) * 0.18;
      }
      rig.root.position.set(v.x, world.inMine ? 0 : this.groundY(v.x, v.z), v.z);
      rig.root.rotation.y = v.facing;
    }
  }

  private groundY(x: number, z: number): number {
    // groundHeight handles bridge/dock; terrain elsewhere
    const y = this.game.world ? groundHeightSafe(x, z) : 0;
    return y;
  }

  /** Nearest on-stage NPC the player can talk to. */
  nearest(px: number, pz: number, maxDist = 2.8): NpcVis | null {
    let best: NpcVis | null = null;
    let bd = maxDist;
    for (const v of this.vis) {
      if (!v.visibleNow || v.commuteT > 0) continue;
      const d = Math.hypot(v.x - px, v.z - pz);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  dots(): { x: number; z: number; color: string }[] {
    const out: { x: number; z: number; color: string }[] = [];
    for (const v of this.vis) {
      if (v.visibleNow && v.commuteT <= 0) out.push({ x: v.x, z: v.z, color: v.def.color });
    }
    return out;
  }

  status(id: string, hour: number): { text: string; active: boolean } {
    return npcStatusAt(NPC_MAP[id], hour);
  }

  /** Pick today's greeting line; marks the first talk of the day. */
  talk(state: GameState, npcId: string, hour: number): { text: string; first: boolean } {
    const def = NPC_MAP[npcId];
    const st = state.npcs[npcId];
    const v = this.byId(npcId);
    if (v) v.talkAnim = 2.2;
    const d = def.dialogues;
    const completed = state.completedCommissions.includes(def.quest.id);
    const active = state.activeCommissions.find((c) => c.npcId === npcId);
    const firstEver = !st.talkedToday && st.affection === 0 && !completed && !active && !st.questDone;
    let text: string;
    const h = hashStr(npcId) + state.totalDays * 7;
    if (firstEver) {
      text = d.first;
    } else if (completed && st.affection < 30) {
      text = d.afterQuest;
    } else if (st.affection >= 80 && (h % 3 === 0)) {
      text = d.special;
    } else if (st.affection >= 55) {
      text = d.close[h % d.close.length];
    } else if (st.affection >= 20) {
      text = d.friend[h % d.friend.length];
    } else {
      text = d.greet[h % d.greet.length];
    }
    if (!st.talkedToday) {
      st.talkedToday = true;
      st.affection = Math.min(100, st.affection + (firstEver ? 3 : 2));
      this.refreshHearts(state);
    }
    this.game.audio.talk(def.look.hairStyle >= 2 ? 0.7 : 0.45);
    return { text, first: firstEver };
  }

  /** Offer/check commission state for a resident. */
  questInfo(state: GameState, npcId: string): { status: 'none' | 'offer' | 'active' | 'ready' | 'done'; commission?: Commission; have: number } {
    const def = NPC_MAP[npcId];
    const st = state.npcs[npcId];
    const active = state.activeCommissions.find((c) => c.npcId === npcId);
    const have = countItem(state.inventory, def.quest.itemId);
    if (active) return { status: have >= active.count ? 'ready' : 'active', commission: active, have };
    if (state.completedCommissions.includes(def.quest.id) || st.questDone) return { status: 'done', have };
    return { status: 'offer', have };
  }

  accept(state: GameState, npcId: string): Commission | null {
    const def = NPC_MAP[npcId];
    const st = state.npcs[npcId];
    if (state.completedCommissions.includes(def.quest.id) || st.questDone) return null;
    const existing = state.activeCommissions.find((c) => c.npcId === npcId);
    if (existing) return existing;
    if (state.activeCommissions.length >= 3) {
      this.game.toast('同时最多接受 3 个委托，先完成手头的吧', 'info');
      return null;
    }
    const q = def.quest;
    const c: Commission = {
      id: q.id, npcId, title: q.title, itemId: q.itemId, count: q.count,
      rewardGold: q.rewardGold, rewardAffection: q.rewardAffection, acceptedDay: state.totalDays,
    };
    state.activeCommissions.push(c);
    this.game.audio.uiOpen();
    return c;
  }

  turnIn(state: GameState, npcId: string): QuestResult {
    const def = NPC_MAP[npcId];
    const st = state.npcs[npcId];
    const c = state.activeCommissions.find((x) => x.npcId === npcId);
    if (!c) return { ok: false, message: '没有可交付的委托' };
    if (!removeItem(state.inventory, c.itemId, c.count)) {
      this.game.toast(`${ITEMS[c.itemId]?.name ?? '物品'} 还不够（${countItem(state.inventory, c.itemId)}/${c.count}）`, 'warn');
      this.game.audio.error();
      return { ok: false, message: '物品不足' };
    }
    state.activeCommissions = state.activeCommissions.filter((x) => x !== c);
    if (!state.completedCommissions.includes(c.id)) state.completedCommissions.push(c.id);
    st.questDone = true;
    st.affection = Math.min(100, st.affection + c.rewardAffection);
    this.refreshHearts(state);
    state.gold += c.rewardGold;
    state.stats.totalEarned += c.rewardGold;
    this.game.audio.purchase();
    this.game.audio.gift();
    this.game.toast(`📜 委托「${def.quest.title}」完成！获得 ${c.rewardGold} 金币，${def.name}好感 +${c.rewardAffection}`, 'good');
    return { ok: true, message: def.dialogues.questComplete, gold: c.rewardGold, affection: c.rewardAffection };
  }

  gift(state: GameState, npcId: string, invIndex: number): GiftResult {
    const def = NPC_MAP[npcId];
    const st = state.npcs[npcId];
    const stk = state.inventory[invIndex];
    if (!stk) return { ok: false };
    if (st.giftedToday) {
      this.game.toast(`今天已经送过${def.name}礼物了，明天再来吧`, 'info');
      return { ok: false };
    }
    const item = ITEMS[stk.id];
    if (!item || item.category === 'tool') {
      this.game.toast('工具可不能拿来送人哦', 'info');
      return { ok: false };
    }
    if (!removeFromSlot(state.inventory, invIndex, 1)) return { ok: false };
    let label: string, delta: number, reaction: string;
    if (def.loves.includes(stk.id)) { label = '最爱'; delta = 8; reaction = def.dialogues.giftLove; }
    else if (def.likes.includes(stk.id)) { label = '喜欢'; delta = 4; reaction = def.dialogues.giftLike; }
    else if (def.dislikes.includes(stk.id)) { label = '不喜欢'; delta = -3; reaction = def.dialogues.giftHate; }
    else { label = '一般'; delta = 1; reaction = def.dialogues.giftNeutral; }
    st.giftedToday = true;
    st.affection = clamp(st.affection + delta, 0, 100);
    state.stats.giftsGiven++;
    this.refreshHearts(state);
    const v = this.byId(npcId);
    if (v) { v.talkAnim = 2.2; this.game.burstDust(v.x, v.z, delta > 0 ? '#f08a9a' : '#9aa0a6', 8); }
    if (delta > 0) this.game.audio.gift(); else this.game.audio.error();
    this.game.toast(`🎁 送给${def.name}「${item.name}」：${label}（好感 ${delta >= 0 ? '+' : ''}${delta}）`, delta > 0 ? 'good' : 'warn');
    return { ok: true, reaction, label, delta };
  }

  dispose(): void {
    this.group.removeFromParent();
    this.vis = [];
  }
}

function groundHeightSafe(x: number, z: number): number {
  return groundHeight(x, z);
}

export type { NpcState };
