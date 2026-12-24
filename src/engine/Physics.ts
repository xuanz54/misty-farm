import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { ITEMS } from '../data/items';
import { MINE_ORIGIN, MINE_ROOM_RADIUS } from '../world/map';

interface Drop {
  itemId: string;
  count: number;
  mesh: THREE.Mesh;
  body: RAPIER.RigidBody | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  magnet: boolean;
  collectCooldown: number;
}

export type CollectHandler = (itemId: string, count: number, x: number, y: number, z: number) => boolean;

/** Small Rapier world for bouncy loot drops, with a pure-JS fallback. */
export class PhysicsSystem {
  private world: RAPIER.World | null = null;
  private drops: Drop[] = [];
  private group = new THREE.Group();
  private geo = new THREE.IcosahedronGeometry(0.2, 0);
  private geoShard = new THREE.OctahedronGeometry(0.23, 0);
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  private ready = false;
  private fallback = false;
  private accumulator = 0;

  get usingRapier(): boolean {
    return !!this.world && !this.fallback;
  }

  get dropCount(): number {
    return this.drops.length;
  }

  async init(scene: THREE.Scene): Promise<void> {
    this.group.name = 'LootDrops';
    scene.add(this.group);
    try {
      await RAPIER.init();
      this.world = new RAPIER.World({ x: 0, y: -13.5, z: 0 });
      this.world.timestep = 1 / 60;
      // Main overland floor (top surface y = 0.1).
      const land = RAPIER.ColliderDesc.cuboid(130, 1.5, 110).setTranslation(5, -1.4, -10).setRestitution(0.35).setFriction(0.85);
      this.world.createCollider(land);
      // One stone floor per mine layer.
      for (let layer = 0; layer < 3; layer++) {
        const cx = MINE_ORIGIN.x + layer * MINE_ORIGIN.layerGap;
        const floor = RAPIER.ColliderDesc.cuboid(MINE_ROOM_RADIUS + 2, 0.5, MINE_ROOM_RADIUS + 2)
          .setTranslation(cx, -0.5, MINE_ORIGIN.z).setRestitution(0.28).setFriction(0.8);
        this.world.createCollider(floor);
      }
      this.ready = true;
    } catch (err) {
      console.warn('Rapier could not initialise, using simple loot physics instead.', err);
      this.world = null;
      this.fallback = true;
      this.ready = true;
    }
  }

  private materialFor(itemId: string): THREE.MeshStandardMaterial {
    const item = ITEMS[itemId];
    const key = item?.color ?? '#d8b26a';
    let m = this.mats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: key, roughness: 0.55, metalness: item?.category === 'ore' ? 0.35 : 0.05, flatShading: true });
      this.mats.set(key, m);
    }
    return m;
  }

  spawnDrop(itemId: string, count: number, x: number, y: number, z: number, strength = 1): void {
    const item = ITEMS[itemId];
    const isFish = item?.category === 'fish';
    const mesh = new THREE.Mesh(isFish ? this.geoShard : this.geo, this.materialFor(itemId));
    mesh.castShadow = true;
    mesh.position.set(x, y + 0.45, z);
    mesh.scale.setScalar(0.75 + Math.random() * 0.45);
    this.group.add(mesh);
    const ang = Math.random() * Math.PI * 2;
    const sp = (1.1 + Math.random() * 1.3) * strength;
    const vx = Math.cos(ang) * sp;
    const vz = Math.sin(ang) * sp;
    const vy = 3.6 + Math.random() * 1.8;
    let body: RAPIER.RigidBody | null = null;
    if (this.world) {
      const bd = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, y + 0.55, z)
        .setLinearDamping(0.5)
        .setAngularDamping(0.8)
        .setCanSleep(false);
      body = this.world.createRigidBody(bd);
      const cd = RAPIER.ColliderDesc.ball(0.2).setRestitution(0.42).setFriction(0.75);
      this.world.createCollider(cd, body);
      body.setLinvel({ x: vx, y: vy, z: vz }, true);
      body.setAngvel({ x: Math.random() * 5 - 2.5, y: Math.random() * 4, z: Math.random() * 5 - 2.5 }, true);
    }
    this.drops.push({ itemId, count, mesh, body, x, y: y + 0.55, z, vx, vy, vz, age: 0, magnet: false, collectCooldown: 0 });
  }

  /** Drop an item straight at a spot with no bounce (used for e.g. shop overflow). */
  spawnGentle(itemId: string, count: number, x: number, y: number, z: number): void {
    this.spawnDrop(itemId, count, x, y, z, 0.35);
  }

  update(dt: number, playerX: number, playerZ: number, playerY: number, onCollect: CollectHandler): void {
    if (!this.ready) return;
    const step = Math.min(dt, 0.05);
    if (this.world) {
      this.accumulator += step;
      let guard = 0;
      while (this.accumulator >= 1 / 60 && guard < 4) {
        this.world.step();
        this.accumulator -= 1 / 60;
        guard++;
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += step;
      d.collectCooldown = Math.max(0, d.collectCooldown - step);
      if (d.magnet) {
        const targetY = playerY + 0.9;
        const px = d.mesh.position.x;
        const py = d.mesh.position.y;
        const pz = d.mesh.position.z;
        const k = Math.min(1, step * 14);
        d.mesh.position.x += (playerX - px) * k;
        d.mesh.position.y += (targetY - py) * k;
        d.mesh.position.z += (playerZ - pz) * k;
        d.mesh.rotation.y += step * 9;
        if (Math.hypot(d.mesh.position.x - playerX, d.mesh.position.y - targetY, d.mesh.position.z - playerZ) < 0.42) {
          const ok = onCollect(d.itemId, d.count, playerX, targetY, playerZ);
          if (ok) {
            this.removeDrop(i);
            continue;
          }
          d.magnet = false;
          d.collectCooldown = 3;
          d.mesh.position.y = playerY + 0.25;
        }
        continue;
      }
      if (d.body) {
        const p = d.body.translation();
        const r = d.body.rotation();
        d.mesh.position.set(p.x, p.y, p.z);
        d.mesh.quaternion.set(r.x, r.y, r.z, r.w);
        // Safety: if a drop somehow leaves its floor, remove it.
        if (p.y < -8) {
          this.removeDrop(i);
          continue;
        }
      } else {
        d.vy -= 13.5 * step;
        d.x += d.vx * step;
        d.y += d.vy * step;
        d.z += d.vz * step;
        const floor = Math.floor(playerX) > 250 ? 0.2 : 0.12;
        if (d.y < floor + 0.2) {
          d.y = floor + 0.2;
          d.vy = Math.abs(d.vy) > 1.2 ? -d.vy * 0.4 : 0;
          d.vx *= 0.72;
          d.vz *= 0.72;
        }
        d.mesh.position.set(d.x, d.y, d.z);
        d.mesh.rotation.x += step * 3;
        d.mesh.rotation.z += step * 2;
      }
      const hm = Math.hypot(d.mesh.position.x - playerX, d.mesh.position.z - playerZ);
      if (hm < 1.75 && Math.abs(d.mesh.position.y - (playerY + 0.5)) < 1.8 && d.age > 0.28 && d.collectCooldown <= 0) {
        if (d.body && this.world) {
          this.world.removeRigidBody(d.body);
          d.body = null;
        }
        d.magnet = true;
      }
      if (d.age > 120) this.removeDrop(i);
    }
  }

  private removeDrop(index: number): void {
    const d = this.drops[index];
    if (d.body && this.world) {
      try {
        this.world.removeRigidBody(d.body);
      } catch {
        /* body may already be removed */
      }
    }
    this.group.remove(d.mesh);
    this.drops.splice(index, 1);
  }

  clearDrops(): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.body && this.world) {
        try {
          this.world.removeRigidBody(d.body);
        } catch {
          /* ignore */
        }
      }
      this.group.remove(d.mesh);
    }
    this.drops = [];
  }

  dispose(): void {
    this.clearDrops();
    this.group.removeFromParent();
    this.geo.dispose();
    this.geoShard.dispose();
    this.mats.forEach((m) => m.dispose());
    this.mats.clear();
    this.world?.free();
    this.world = null;
  }
}
