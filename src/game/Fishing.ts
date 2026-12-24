import * as THREE from 'three';
import type { FishDef, WaterZone } from '../core/types';
import { clamp, angleLerp, dist } from '../core/utils';
import { eligibleFish, rarityName, WATER_ZONE_NAMES } from '../data/fish';
import { WATER_Y, waterZoneAt } from '../world/map';
import type { Game } from './Game';

export type FishPhase = 'idle' | 'charging' | 'casting' | 'waiting' | 'biting' | 'minigame';

export interface FishInput {
  leftDown: boolean;
  leftPressed: boolean;
  leftReleased: boolean;
  ePressed: boolean;
  spacePressed: boolean;
  holdKey: boolean;
}

export interface FishingInfo {
  phase: FishPhase;
  power: number;
  biteLeft: number;
  biteWindow: number;
  fishName: string;
  fishIcon: string;
  rarity: string;
  ctrl: number;
  ctrlSize: number;
  fishPos: number;
  fishSize: number;
  progress: number;
  zoneName: string;
  hold: boolean;
}

export interface CatchInfo {
  fishId: string;
  name: string;
  icon: string;
  size: number;
  price: number;
  record: boolean;
  rarity: string;
  rarityLabel: string;
  zone: WaterZone;
}

export class FishingSystem {
  phase: FishPhase = 'idle';
  power = 0;
  private chargeT = 0;
  private castT = 0;
  private waitT = 0;
  private biteT = 0;
  private biteWindow = 1.8;
  private target = { x: 0, z: 0 };
  private bobberPos = new THREE.Vector3();
  private startPos = new THREE.Vector3();
  private zone: WaterZone = 'pond';
  private candidates: FishDef[] = [];
  private fish: FishDef | null = null;
  private waitDuration = 2;

  // minigame state
  private ctrl = 0.5;
  private fishPos = 0.5;
  private fishTarget = 0.5;
  private retargetT = 0;
  private fishSize = 0.09;
  private ctrlSize = 0.26;
  private progress = 0.35;
  private gameT = 0;
  private tickT = 0;
  private holding = false;

  private line: THREE.Line;
  private lineGeo: THREE.BufferGeometry;
  private bobber: THREE.Group;
  private ripple: THREE.Mesh;
  private rippleT = 1;
  private raycaster = new THREE.Raycaster();
  private waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(WATER_Y + 0.02));
  private hit = new THREE.Vector3();
  private lastRodSlot = -1;

  constructor(private game: Game) {
    this.lineGeo = new THREE.BufferGeometry();
    this.lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this.line = new THREE.Line(this.lineGeo, new THREE.LineBasicMaterial({ color: '#f3ead6', transparent: true, opacity: 0.85 }));
    this.line.frustumCulled = false;
    this.line.visible = false;
    game.world.scene.add(this.line);

    this.bobber = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshStandardMaterial({ color: '#e2533f', roughness: 0.4 }));
    top.position.y = 0.06;
    const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f6f1e6', roughness: 0.5 }));
    bottom.position.y = 0.06;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.26, 5), new THREE.MeshStandardMaterial({ color: '#3d3129' }));
    stick.position.y = 0.25;
    this.bobber.add(top, bottom, stick);
    this.bobber.visible = false;
    game.world.scene.add(this.bobber);

    this.ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.36, 20),
      new THREE.MeshBasicMaterial({ color: '#e9f7fb', transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.ripple.rotation.x = -Math.PI / 2;
    this.ripple.visible = false;
    game.world.scene.add(this.ripple);
  }

  get active(): boolean {
    return this.phase !== 'idle';
  }

  private selectedRod(): boolean {
    const s = this.game.state;
    const st = s.inventory[s.selected];
    return !!st && st.id === 'fishing_rod';
  }

  private pointerWater(): { x: number; z: number } | null {
    const cam = this.game.camera;
    this.raycaster.setFromCamera(new THREE.Vector2(this.game.input.mouse.ndcX, this.game.input.mouse.ndcY), cam);
    const p = this.raycaster.ray.intersectPlane(this.waterPlane, this.hit);
    if (!p) return null;
    return { x: p.x, z: p.z };
  }

  private rodTip(): THREE.Vector3 {
    const p = this.game.playerPos;
    const f = this.game.player.facing;
    return new THREE.Vector3(p.x + Math.sin(f) * 0.55, p.y + 2.02, p.z + Math.cos(f) * 0.55);
  }

  private resetVisuals(): void {
    this.line.visible = false;
    this.bobber.visible = false;
  }

  private toIdle(): void {
    this.phase = 'idle';
    this.fish = null;
    this.holding = false;
    this.resetVisuals();
  }

  cancel(): void {
    if (this.phase === 'idle') return;
    this.toIdle();
    this.game.toast('收起了鱼竿', 'info');
  }

  private pickWeighted(list: FishDef[]): FishDef {
    const fishingBuff = this.game.hasBuff('fishing');
    const weights = list.map((f) => {
      let w = f.weight;
      if (fishingBuff && (f.rarity === 'rare' || f.rarity === 'legendary')) w *= 1.25;
      return w;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  private startCharge(tx: number, tz: number): void {
    const s = this.game.state;
    const px = this.game.playerPos.x, pz = this.game.playerPos.z;
    const d = dist(px, pz, tx, tz);
    if (d > 10.5) {
      this.game.toast('太远了，走到水边再抛竿吧', 'info');
      return;
    }
    // Make sure the click actually landed on water.
    if (!waterZoneAt(tx, tz)) {
      this.game.toast('把鱼漂抛到水面上（点击水面）', 'info');
      return;
    }
    if (s.energy < 4) {
      this.game.spendEnergy(4);
      return;
    }
    this.target = { x: tx, z: tz };
    this.phase = 'charging';
    this.chargeT = 0;
    this.power = 0;
    this.game.audio.uiClick();
  }

  private lockCast(): void {
    const g = this.game;
    const s = g.state;
    const px = g.playerPos.x, pz = g.playerPos.z;
    const dx = this.target.x - px, dz = this.target.z - pz;
    const full = Math.hypot(dx, dz) || 1;
    const ux = dx / full, uz = dz / full;
    const wanted = clamp(full * (0.42 + 0.58 * this.power), 1.2, 10.4);
    // march outward and remember the last point that is still water
    let bestT = 0;
    for (let t = 0.8; t <= wanted + 0.001; t += 0.3) {
      const wx = px + ux * t, wz = pz + uz * t;
      if (waterZoneAt(wx, wz)) bestT = t;
      else if (bestT > 0) break;
    }
    // If the straight line from the player starts on land far from water, try tiny lateral offsets.
    if (bestT === 0) {
      outer: for (let off = 0.6; off <= 2.4; off += 0.6) {
        for (const sgn of [-1, 1]) {
          const nx = -uz * off * sgn, nz = ux * off * sgn;
          for (let t = 1.0; t <= wanted; t += 0.4) {
            const wx = px + ux * t + nx, wz = pz + uz * t + nz;
            if (waterZoneAt(wx, wz)) { bestT = t; break outer; }
          }
        }
      }
    }
    if (bestT === 0) {
      g.toast('鱼漂落在岸上了，瞄准水面再试一次', 'warn');
      this.toIdle();
      return;
    }
    const bx = px + ux * bestT, bz = pz + uz * bestT;
    const zone = waterZoneAt(bx, bz);
    if (!zone) { this.toIdle(); return; }
    const hour = (s.time / 60) % 24;
    const list = eligibleFish(zone, hour, s.weather, s.season).filter((f) => f.minDist <= bestT + 0.9);
    if (!list.length) {
      g.toast(`${WATER_ZONE_NAMES[zone]}此刻没有鱼儿活动…换个时段、天气，或抛得更远试试`, 'info');
      this.toIdle();
      return;
    }
    if (!g.spendEnergy(4)) {
      this.toIdle();
      return;
    }
    this.zone = zone;
    this.candidates = list;
    this.target = { x: bx, z: bz };
    this.startPos.copy(this.rodTip());
    this.bobberPos.copy(this.bobber.position);
    this.phase = 'casting';
    this.castT = 0;
    this.biteWindow = 1.8 + s.toolTiers.rod * 0.55 + (g.hasBuff('fishing') ? 0.25 : 0);
    this.waitDuration = 1.3 + Math.random() * 2.8 - (g.hasBuff('fishing') ? 0.35 : 0) - s.toolTiers.rod * 0.12;
    this.waitDuration = Math.max(0.9, this.waitDuration);
    g.player.facing = Math.atan2(ux, uz);
    g.audio.fishCast();
    g.playerAction('cast', 0.55);
    this.rippleT = 1;
  }

  private startMinigame(): void {
    const s = this.game.state;
    this.fish = this.pickWeighted(this.candidates);
    const diff = clamp(this.fish.difficulty - s.toolTiers.rod * 0.04, 0.1, 0.97);
    this.ctrlSize = clamp(0.31 - diff * 0.145 + s.toolTiers.rod * 0.028 + (this.game.hasBuff('fishing') ? 0.025 : 0), 0.16, 0.36);
    this.fishSize = 0.075 + diff * 0.045;
    this.ctrl = 0.5;
    this.fishPos = 0.35 + Math.random() * 0.3;
    this.fishTarget = this.fishPos;
    this.retargetT = 0.3;
    this.progress = 0.36;
    this.gameT = 0;
    this.tickT = 0;
    this.phase = 'minigame';
    this.game.audio.reelTick();
  }

  private finishCatch(): void {
    if (!this.fish) return;
    const g = this.game;
    const s = g.state;
    const f = this.fish;
    const size = Math.round((f.sizeMin + (f.sizeMax - f.sizeMin) * Math.pow(Math.random(), 0.72)) * 10) / 10;
    const price = f.price;
    const prev = s.fishRecord[f.id] ?? 0;
    const record = size > prev;
    if (record) s.fishRecord[f.id] = size;
    s.stats.fishCaught++;
    s.stats.fishSpecies = Object.keys(s.fishRecord).length;
    g.giveItem(f.id, 1, { x: g.playerPos.x, z: g.playerPos.z, silent: true });
    g.audio.fishCaught();
    g.playerAction('celebrate', 1.0);
    const info: CatchInfo = {
      fishId: f.id, name: f.name, icon: f.icon, size, price, record, rarity: f.rarity, rarityLabel: rarityName(f.rarity), zone: this.zone,
    };
    this.toIdle();
    g.onFishCaught(info);
  }

  private failFish(msg: string): void {
    this.game.audio.fishFail();
    this.game.toast(msg, 'warn');
    this.toIdle();
  }

  update(dt: number, inp: FishInput, hour: number): void {
    const g = this.game;
    // Cancel if rod is no longer selected or we entered the mine
    if (this.phase !== 'idle' && (!this.selectedRod() || g.world.inMine)) {
      if (g.world.inMine) this.cancel();
      else this.toIdle();
      return;
    }
    // Ripple animation
    if (this.rippleT < 1) {
      this.rippleT = Math.min(1, this.rippleT + dt * 1.6);
      this.ripple.visible = true;
      const s = 1 + this.rippleT * 3.4;
      this.ripple.scale.set(s, s, s);
      (this.ripple.material as THREE.MeshBasicMaterial).opacity = (1 - this.rippleT) * 0.65;
    } else {
      this.ripple.visible = false;
    }
    this.holding = inp.leftDown || inp.holdKey;

    switch (this.phase) {
      case 'idle': {
        this.updateLine();
        if (this.selectedRod() && inp.leftPressed) {
          const w = this.pointerWater();
          if (w) this.startCharge(w.x, w.z);
        }
        break;
      }
      case 'charging': {
        this.chargeT += dt;
        this.power = 0.5 - 0.5 * Math.cos(this.chargeT * 3.3);
        const px = g.playerPos.x, pz = g.playerPos.z;
        g.player.facing = angleLerp(g.player.facing, Math.atan2(this.target.x - px, this.target.z - pz), Math.min(1, dt * 14));
        // face water, rod raised: handled in Game pose
        if (inp.leftReleased || inp.ePressed || inp.spacePressed || this.chargeT > 4.5) {
          this.lockCast();
        }
        this.updateLine();
        break;
      }
      case 'casting': {
        this.castT += dt;
        const k = clamp(this.castT / 0.55, 0, 1);
        const p = g.playerPos;
        const tip = this.rodTip();
        this.bobber.position.set(
          tip.x + (this.target.x - tip.x) * k,
          tip.y + (WATER_Y + 0.06 - tip.y) * k + Math.sin(k * Math.PI) * 1.5,
          tip.z + (this.target.z - tip.z) * k,
        );
        this.bobber.visible = true;
        if (k >= 1) {
          this.phase = 'waiting';
          this.waitT = 0;
          this.ripple.position.set(this.target.x, WATER_Y + 0.04, this.target.z);
          this.rippleT = 0;
          g.audio.splash();
        }
        this.updateLine();
        void p;
        break;
      }
      case 'waiting': {
        this.waitT += dt;
        this.floatBobber(dt, false);
        if (this.waitT >= this.waitDuration) {
          const list = this.candidates.length ? this.candidates : [];
          this.fish = this.pickWeighted(list);
          this.phase = 'biting';
          this.biteT = this.biteWindow;
          g.audio.bite();
          this.ripple.position.set(this.target.x, WATER_Y + 0.04, this.target.z);
          this.rippleT = 0;
        } else if (inp.leftPressed) {
          // Early yank: lose the fish.
          this.failFish('收竿太早了，鱼儿被吓跑了…等鱼漂下沉再收竿！');
        }
        this.updateLine();
        break;
      }
      case 'biting': {
        this.biteT -= dt;
        this.floatBobber(dt, true);
        if (inp.leftPressed || inp.ePressed || inp.spacePressed) {
          this.startMinigame();
        } else if (this.biteT <= 0) {
          this.failFish('鱼儿吐钩溜走了…下次要快一点收竿！');
        }
        this.updateLine();
        break;
      }
      case 'minigame': {
        if (!this.fish) { this.toIdle(); break; }
        const s = g.state;
        const f = this.fish;
        const diff = clamp(f.difficulty - s.toolTiers.rod * 0.04, 0.1, 0.97);
        this.gameT += dt;
        // Control zone: hold to raise, release to sink
        if (this.holding) this.ctrl += dt * 1.18;
        else this.ctrl -= dt * 0.9;
        this.ctrl = clamp(this.ctrl, 0, 1);
        // Fish AI
        this.retargetT -= dt;
        if (this.retargetT <= 0) {
          this.retargetT = 0.3 + Math.random() * (0.75 - diff * 0.35);
          const r = Math.random();
          if (r < 0.18 + diff * 0.2) this.fishTarget = 0.08 + Math.random() * 0.18; // dive
          else if (r > 0.82 - diff * 0.12) this.fishTarget = 0.72 + Math.random() * 0.26; // jump
          else this.fishTarget = 0.12 + Math.random() * 0.76;
        }
        const speed = 0.52 + diff * 0.86 + (this.gameT % 7 > 5.5 ? 0.25 : 0);
        const delta = clamp(this.fishTarget - this.fishPos, -speed * dt, speed * dt);
        this.fishPos = clamp(this.fishPos + delta + Math.sin(this.gameT * 11) * 0.0016, 0.02, 0.98);
        // Progress
        const totalHalf = (this.ctrlSize + this.fishSize) / 2;
        const inZone = Math.abs(this.ctrl - this.fishPos) <= totalHalf + 0.012;
        if (inZone) {
          this.progress += dt * (0.33 + (1 - diff) * 0.17) * (s.toolTiers.rod >= 1 ? 1.05 : 1) * (g.hasBuff('fishing') ? 1.08 : 1);
        } else {
          this.progress -= dt * (0.14 + diff * 0.18);
        }
        this.progress = clamp(this.progress, 0, 1);
        // Bobber / line visuals while reeling
        this.bobber.position.set(this.target.x + Math.sin(this.gameT * 9) * 0.05, WATER_Y + 0.02, this.target.z + (1 - this.progress) * 0.6);
        this.bobber.visible = true;
        this.updateLine();
        if (inZone) {
          this.tickT -= dt;
          if (this.tickT <= 0) { this.tickT = 0.16; g.audio.reelTick(); }
        }
        if (this.progress >= 1) {
          this.finishCatch();
        } else if (this.progress <= 0) {
          this.failFish(`${f.name}挣脱了鱼钩…别灰心，再试一次！`);
        } else if (this.gameT > 34) {
          this.failFish('鱼线僵持太久，最终松脱了…');
        }
        break;
      }
    }
  }

  private floatBobber(dt: number, biting: boolean): void {
    const t = performance.now() * 0.001;
    const y = WATER_Y + 0.05 + (biting ? -0.13 + Math.sin(t * 26) * 0.06 : Math.sin(t * 2.6) * 0.025);
    this.bobber.position.set(this.target.x + (biting ? Math.sin(t * 21) * 0.03 : 0), y, this.target.z);
    this.bobber.visible = true;
    void dt;
  }

  private updateLine(): void {
    let tip: THREE.Vector3 | null = null;
    let end: THREE.Vector3 | null = null;
    if (this.phase === 'charging') {
      // show only the short ready line while charging
      this.line.visible = false;
      return;
    }
    if (this.phase === 'idle') {
      this.line.visible = false;
      return;
    }
    tip = this.rodTip();
    if (this.phase === 'casting' || this.phase === 'waiting' || this.phase === 'biting' || this.phase === 'minigame') {
      end = this.bobber.position.clone();
      end.y += 0.18;
    }
    if (!tip || !end) { this.line.visible = false; return; }
    const arr = this.lineGeo.getAttribute('position') as THREE.BufferAttribute;
    arr.setXYZ(0, tip.x, tip.y, tip.z);
    arr.setXYZ(1, end.x, end.y, end.z);
    arr.needsUpdate = true;
    this.line.visible = true;
  }

  info(): FishingInfo {
    return {
      phase: this.phase,
      power: this.power,
      biteLeft: Math.max(0, this.biteT),
      biteWindow: this.biteWindow,
      fishName: this.fish?.name ?? '',
      fishIcon: this.fish?.icon ?? '🐟',
      rarity: this.fish ? rarityName(this.fish.rarity) : '',
      ctrl: this.ctrl,
      ctrlSize: this.ctrlSize,
      fishPos: this.fishPos,
      fishSize: this.fishSize,
      progress: this.progress,
      zoneName: WATER_ZONE_NAMES[this.zone],
      hold: this.holding,
    };
  }

  /** Preview target line for charging bar / bobber landing marker. */
  get castTarget(): { x: number; z: number } {
    return this.target;
  }
}
