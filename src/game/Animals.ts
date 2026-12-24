import * as THREE from 'three';
import type { AnimalState, AnimalType, GameState } from '../core/types';
import { ANIMALS, ANIMAL_NAMES } from '../data/animals';
import { addItem, removeItem } from './Inventory';
import { createAnimalModel, type AnimalRig } from '../world/models/fauna';
import { FARM, groundHeight } from '../world/map';
import { clamp, uid } from '../core/utils';
import type { Game } from './Game';

interface AnimalVis {
  state: AnimalState;
  rig: AnimalRig;
  baby: boolean;
  variant: number;
  tx: number;
  tz: number;
  waitT: number;
  phase: number;
  moving: boolean;
  facing: number;
  soundT: number;
  peckT: number;
  scaleNow: number;
}

const SPEED: Record<AnimalType, number> = { chicken: 1.15, duck: 1.0, cow: 0.62, sheep: 0.7, goat: 1.05 };

function penFor(home: 'coop' | 'barn'): { x: number; z: number; r: number } {
  return home === 'coop' ? FARM.penCoop : FARM.penBarn;
}

/** Farm animals: wandering rigs, feeding, petting, produce collection and buying. */
export class AnimalsSystem {
  private vis: AnimalVis[] = [];
  private group = new THREE.Group();
  private tmpColor = new THREE.Color();

  constructor(private game: Game) {
    this.group.name = 'Animals';
    game.world.scene.add(this.group);
  }

  init(): void {
    this.sync(this.game.state);
  }

  /** Capacity of a housing kind given the buildings currently placed. */
  capacity(kind: 'coop' | 'barn', state: GameState): number {
    let extra = 0;
    for (const p of state.placed) if (p.type === kind) extra++;
    return (kind === 'coop' ? 3 : 2) + extra * 3;
  }

  count(kind: 'coop' | 'barn', state: GameState): number {
    let n = 0;
    for (const a of state.animals) if (ANIMALS[a.type].kind === kind) n++;
    return n;
  }

  /** Create / remove rigs so visuals match state. */
  sync(state: GameState): void {
    const ids = new Set(state.animals.map((a) => a.id));
    for (let i = this.vis.length - 1; i >= 0; i--) {
      const v = this.vis[i];
      if (!ids.has(v.state.id)) {
        this.group.remove(v.rig.root);
        this.vis.splice(i, 1);
      }
    }
    for (const a of state.animals) {
      const existing = this.vis.find((v) => v.state.id === a.id);
      const def = ANIMALS[a.type];
      const baby = a.age < def.adultDays;
      if (existing) {
        existing.state = a;
        if (existing.baby !== baby) {
          // Grow up / swap model
          this.group.remove(existing.rig.root);
          const rig = createAnimalModel(a.type, baby, existing.variant);
          this.group.add(rig.root);
          existing.rig = rig;
          existing.baby = baby;
        }
        continue;
      }
      const variant = state.animals.indexOf(a);
      const rig = createAnimalModel(a.type, baby, variant);
      rig.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) { m.castShadow = true; }
      });
      this.group.add(rig.root);
      const pen = penFor(def.kind);
      let ax = a.x, az = a.z;
      if (!isFinite(ax) || !isFinite(az) || Math.hypot(ax - pen.x, az - pen.z) > pen.r) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * (pen.r - 1.4);
        ax = pen.x + Math.cos(ang) * r;
        az = pen.z + Math.sin(ang) * r;
        a.x = ax; a.z = az;
      }
      const vis: AnimalVis = {
        state: a, rig, baby, variant, tx: ax, tz: az, waitT: Math.random() * 3, phase: Math.random() * 6,
        moving: false, facing: Math.random() * 6.28, soundT: 6 + Math.random() * 16, peckT: Math.random() * 3,
        scaleNow: 1,
      };
      this.vis.push(vis);
      this.place(vis, 0);
    }
  }

  /** A short heart-coloured puff above an animal. */
  private hearts(a: AnimalState): void {
    const def = ANIMALS[a.type];
    const pen = penFor(def.kind);
    void pen;
    this.game.burstDust(a.x, a.z, '#f08a9a', 6);
  }

  feed(state: GameState, id: string): boolean {
    const a = state.animals.find((x) => x.id === id);
    if (!a) return false;
    const def = ANIMALS[a.type];
    if (a.fedToday) {
      this.game.toast(`${a.name} 今天已经喂过了`, 'info');
      return false;
    }
    if (!removeItem(state.inventory, 'hay', 1)) {
      this.game.toast('背包里没有干草了，去杂货铺买一些吧', 'warn');
      this.game.audio.error();
      return false;
    }
    a.fedToday = true;
    a.affection = Math.min(100, a.affection + 2);
    this.game.audio.animal(a.type);
    this.game.toast(`🌾 ${a.name} 吃了干草，开心地摇了摇尾巴`, 'good');
    this.hearts(a);
    return true;
  }

  pet(state: GameState, id: string): boolean {
    const a = state.animals.find((x) => x.id === id);
    if (!a) return false;
    const def = ANIMALS[a.type];
    if (a.pettedToday) {
      this.game.toast(`${a.name} 今天已经被你摸得很满足了`, 'info');
      return false;
    }
    a.pettedToday = true;
    a.affection = Math.min(100, a.affection + (a.fedToday ? 5 : 4));
    this.game.audio.animal(a.type);
    this.game.toast(`💗 ${a.name} 眯起眼睛蹭了蹭你的手（好感 +${a.fedToday ? 5 : 4}）`, 'good');
    this.hearts(a);
    return true;
  }

  collect(state: GameState, id: string): string | null {
    const a = state.animals.find((x) => x.id === id);
    if (!a) return null;
    const def = ANIMALS[a.type];
    if (a.age < def.adultDays) {
      this.game.toast(`${a.name} 还小，再长大一些就能产出了`, 'info');
      return null;
    }
    if (!a.produceReady) {
      this.game.toast(`${a.name} 今天还没有产出，记得每天喂食哦`, 'info');
      return null;
    }
    a.produceReady = false;
    const count = a.affection >= 85 ? 2 : 1;
    this.game.giveItem(def.product, count, { x: a.x, z: a.z, silent: true });
    this.game.audio.pop();
    this.game.toast(`✨ 从 ${a.name} 那里收获了 ${count} 个${def.productName}`, 'good');
    return def.product;
  }

  /** Buy a new animal; returns the created state or null. */
  buy(state: GameState, type: AnimalType): AnimalState | null {
    const def = ANIMALS[type];
    const kind = def.kind;
    if (this.count(kind, state) >= this.capacity(kind, state)) {
      this.game.toast(`${kind === 'coop' ? '鸡舍' : '谷仓'}已经住满了，可以在木语工坊新建${kind === 'coop' ? '鸡舍' : '畜棚'}` , 'warn');
      this.game.audio.error();
      return null;
    }
    if (state.gold < def.price) {
      this.game.toast(`金币不足，还需要 ${def.price - state.gold} 金币`, 'warn');
      this.game.audio.error();
      return null;
    }
    state.gold -= def.price;
    const pen = penFor(kind);
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * (pen.r - 1.6);
    const names = ANIMAL_NAMES[type];
    const used = new Set(state.animals.map((a) => a.name));
    const pick = names.find((n) => !used.has(n)) ?? `${names[0]}${state.animals.length + 1}`;
    const a: AnimalState = {
      id: uid('animal'),
      type,
      name: pick,
      age: 0,
      fedToday: false,
      pettedToday: false,
      affection: 12,
      produceReady: false,
      x: pen.x + Math.cos(angle) * rad,
      z: pen.z + Math.sin(angle) * rad,
      home: kind,
    };
    state.animals.push(a);
    state.stats.animalsBought++;
    this.sync(state);
    this.game.audio.purchase();
    this.game.audio.animal(type);
    this.game.toast(`${def.icon} 欢迎新成员「${a.name}」来到农场！`, 'good');
    return a;
  }

  /** Overnight: age, hunger, affection, produce. Returns count of animals that produced. */
  dailyUpdate(state: GameState): { produced: number; hungry: number; grownUp: number } {
    let produced = 0, hungry = 0, grownUp = 0;
    for (const a of state.animals) {
      const def = ANIMALS[a.type];
      const wasBaby = a.age < def.adultDays;
      a.age += 1;
      if (wasBaby && a.age >= def.adultDays) grownUp++;
      if (a.fedToday) {
        a.affection = Math.min(100, a.affection + 2);
        if (a.age >= def.adultDays && !a.produceReady) {
          // Sheep only produce every other day; everyone else produces daily when fed.
          if (a.type === 'sheep' && Math.floor(a.age) % 2 !== 0) {
            // skip today
          } else {
            a.produceReady = true;
            produced++;
          }
        }
      } else {
        a.affection = Math.max(0, a.affection - 3);
        hungry++;
      }
      a.fedToday = false;
      a.pettedToday = false;
    }
    return { produced, hungry, grownUp };
  }

  update(dt: number, hour: number): void {
    const state = this.game.state;
    const px = this.game.playerPos.x, pz = this.game.playerPos.z;
    const inMine = this.game.world.inMine;
    for (const v of this.vis) {
      const a = v.state;
      const def = ANIMALS[a.type];
      const pen = penFor(def.kind);
      const root = v.rig.root;
      // Move toward target
      if (v.waitT > 0) {
        v.waitT -= dt;
        v.moving = false;
        if (v.waitT <= 0) {
          // choose a new grazing spot inside the pen
          for (let tries = 0; tries < 8; tries++) {
            const ang = Math.random() * Math.PI * 2;
            const rr = Math.random() * (pen.r - 1.3);
            const nx = pen.x + Math.cos(ang) * rr;
            const nz = pen.z + Math.sin(ang) * rr;
            if (!this.game.world.isBlocked(nx, nz, 0.35, false)) { v.tx = nx; v.tz = nz; break; }
          }
          v.waitT = 0;
        }
      } else {
        const dx = v.tx - a.x, dz = v.tz - a.z;
        const d = Math.hypot(dx, dz);
        const sp = SPEED[a.type] * (v.baby ? 0.72 : 1) * (def.kind === 'coop' ? 1 : 0.9);
        if (d < 0.15) {
          v.waitT = 1.6 + Math.random() * 4.2;
          v.moving = false;
        } else {
          v.moving = true;
          const step = Math.min(d, sp * dt);
          const nx = a.x + (dx / d) * step;
          const nz = a.z + (dz / d) * step;
          // keep inside pen even if pushed by physics-less drift
          const fromPen = Math.hypot(nx - pen.x, nz - pen.z);
          if (fromPen > pen.r - 0.7) {
            a.x += (pen.x - a.x) * Math.min(1, dt * 1.6);
            a.z += (pen.z - a.z) * Math.min(1, dt * 1.6);
            v.waitT = 0.4;
            v.moving = false;
          } else {
            a.x = nx; a.z = nz;
          }
          v.facing = Math.atan2(dx, dz);
        }
      }
      // Animation
      const t = this.game.world.totalTime;
      if (v.moving) {
        v.phase += dt * (5.5 + SPEED[a.type] * 3.2);
        const amp = def.kind === 'coop' ? 0.7 : 0.45;
        v.rig.legs.forEach((leg, i) => {
          leg.rotation.x = Math.sin(v.phase + (i % 2 === 0 ? 0 : Math.PI)) * amp;
        });
        v.rig.body.position.y = Math.abs(Math.sin(v.phase)) * 0.045 * (v.baby ? 0.6 : 1);
        v.rig.body.rotation.z = Math.sin(v.phase) * 0.035;
        v.rig.head.rotation.x = Math.sin(v.phase * 2) * 0.06;
      } else {
        v.rig.legs.forEach((leg) => { leg.rotation.x += (0 - leg.rotation.x) * Math.min(1, dt * 8); });
        v.rig.body.position.y += (0 - v.rig.body.position.y) * Math.min(1, dt * 8);
        v.rig.body.rotation.z += (0 - v.rig.body.rotation.z) * Math.min(1, dt * 8);
        v.peckT -= dt;
        if (v.peckT < 0) v.peckT = 2 + Math.random() * 4;
        const peck = v.peckT < 0.5 ? Math.sin((0.5 - v.peckT) * Math.PI * 2) * 0.55 : 0;
        v.rig.head.rotation.x += (peck - v.rig.head.rotation.x) * Math.min(1, dt * 10);
      }
      if (v.rig.tail) v.rig.tail.rotation.y = Math.sin(t * 5 + v.variant) * 0.35;
      // Scale babies smoothly so the swap to adult is less abrupt
      const targetScale = v.baby ? 0.62 : 1;
      v.scaleNow += (targetScale - v.scaleNow) * Math.min(1, dt * 3);
      if (v.baby) v.scaleNow = 0.62;
      root.scale.setScalar(v.scaleNow);
      v.facing = v.moving ? angLerpDelta(v.facing, Math.atan2(v.tx - (root.position.x || a.x), v.tz - (root.position.z || a.z)), dt * 5) : v.facing;
      root.rotation.y = v.facing;
      const y = inMine ? 0 : groundHeight(a.x, a.z);
      root.position.set(a.x, y, a.z);
      // Occasional animal sounds near the player
      v.soundT -= dt;
      if (v.soundT <= 0) {
        v.soundT = 9 + Math.random() * 16;
        const near = Math.hypot(px - a.x, pz - a.z);
        if (near < 26 && hour > 6 && hour < 20 && !inMine) {
          this.game.audio.animal(a.type);
          if (near < 6) {
            const c = new THREE.Color(a.type === 'chicken' ? '#f2e4c8' : a.type === 'cow' ? '#d9c7b0' : '#ffffff');
            void c; void this.tmpColor;
          }
        }
      }
    }
  }

  private place(v: AnimalVis, dt: number): void {
    const y = groundHeight(v.state.x, v.state.z);
    v.rig.root.position.set(v.state.x, y, v.state.z);
    v.rig.root.rotation.y = v.facing;
    void dt;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.vis = [];
  }
}

function angLerpDelta(cur: number, target: number, k: number): number {
  let d = target - cur;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return cur + d * clamp(k, 0, 1);
}
