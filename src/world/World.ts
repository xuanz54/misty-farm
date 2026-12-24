import * as THREE from 'three';
import type { GameState, PlaceType } from '../core/types';
import { clamp } from '../core/utils';
import { PhysicsSystem } from '../engine/Physics';
import {
  BEACH, FARM, FIELD_EXPANDED, FOREST_GLADE, MINE_ENTRANCE, MINE_ORIGIN, MINE_ROOM_RADIUS, PATHS, SHRINE,
  SPOTS, TOWN, WORLD, fieldBounds, isOnDeck, landDistance, onPath, pathDistance, terrainHeight,
  withinPlaza, zoneAt,
} from './map';
import { Terrain } from './terrain';
import { SkyWeather } from './sky';
import { SPECIAL_MATS } from './models/core';
import {
  applySeasonToFoliage, createBush, createFlowerBush, createForageModel, createFruitTree,
  createGrassTuftGeometry, createLilyPad, createLog, createMushroomCluster, createPalmTree, createReedCluster,
  createRock, createStump, createTree, type FruitTreeRig, type TreeRig,
} from './models/flora';
import {
  createBenchDecor, createFenceModel, createFountain, createLampPost, createMailbox, createNoticeBoard,
  createPlaceableModel, createShippingBin, createShrine,
} from './models/props';
import {
  createBarn, createCoop, createGreenhouse, createHouse, createShop, createTownHouse, createWell, type ShopKind,
} from './models/buildings';
import { createBridge, createDock, createMineEntrance, createMooringPost, createPier, createSignpost } from './models/landmarks';
import { createHayBale, createTrough } from './models/fauna';

export interface SolidBox { x: number; z: number; hw: number; hd: number; rot: number }
export interface SolidCircle { x: number; z: number; r: number }

export interface TreeEntity {
  id: string;
  x: number;
  z: number;
  y: number;
  kind: 'oak' | 'pine';
  variant: number;
  scale: number;
  rig: TreeRig;
  choppable: boolean;
  hp: number;
  maxHp: number;
  state: 'alive' | 'falling' | 'stump';
  fallT: number;
  shakeT: number;
  stumpHolder?: THREE.Group;
}

export interface ForageEntity {
  id: string;
  itemId: string;
  x: number;
  z: number;
  y: number;
  group: THREE.Group;
}

export interface FruitEntity {
  index: number;
  kind: 'apple' | 'peach';
  x: number;
  z: number;
  y: number;
  rig: FruitTreeRig;
}

export interface PlacedVisual {
  uid: string;
  group: THREE.Group;
  type: string;
}

export interface MineLocalPoint { x: number; z: number }

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class World {
  scene: THREE.Scene;
  terrain: Terrain;
  sky: SkyWeather;
  physics = new PhysicsSystem();
  solids: SolidBox[] = [];
  circles: SolidCircle[] = [];
  placedBoxes: SolidBox[] = [];
  placedCircles: SolidCircle[] = [];
  trees: TreeEntity[] = [];
  treeById = new Map<string, TreeEntity>();
  forages: ForageEntity[] = [];
  fruits: FruitEntity[] = [];
  placedVisuals = new Map<string, PlacedVisual>();
  mineGroups: THREE.Group[] = [];
  mineLights: THREE.PointLight[] = [];
  inMine = false;
  mineLayer = 0;
  totalTime = 0;
  quality: 'low' | 'medium' | 'high';
  private root = new THREE.Group();
  private houseGroup: THREE.Group | null = null;
  private greenhouseGroup: THREE.Group | null = null;
  private homeLights: THREE.PointLight[] = [];
  private falling: TreeEntity[] = [];
  private grassMesh: THREE.InstancedMesh | null = null;
  private extraCoops = new Map<string, THREE.Group>();
  private extraBarns = new Map<string, THREE.Group>();
  private reserved: SolidCircle[] = [];
  private forageCandidates: { x: number; z: number; y: number; item: string; cat: 'forest' | 'beach' | 'meadow' }[] = [];

  constructor(scene: THREE.Scene, quality: 'low' | 'medium' | 'high') {
    this.scene = scene;
    this.quality = quality;
    this.root.name = 'WorldRoot';
    scene.add(this.root);
    this.terrain = new Terrain();
    this.root.add(this.terrain.group);
    this.sky = new SkyWeather(scene, quality);
    scene.fog = new THREE.Fog('#cfe4ee', 42, 180);
  }

  async init(state: GameState): Promise<void> {
    await this.physics.init(this.scene);
    this.buildFarm();
    this.buildTown();
    this.buildLandmarks();
    this.buildLights();
    this.buildMine();
    this.buildNature();
    this.buildGrass();
    this.buildDecor();
    this.buildForageCandidates();
    this.applyState(state, true);
  }

  // ── helpers ────────────────────────────────────────────────
  private addBox(x: number, z: number, w: number, d: number, rot = 0): SolidBox {
    const b = { x, z, hw: w / 2, hd: d / 2, rot };
    this.solids.push(b);
    return b;
  }

  private addCircle(x: number, z: number, r: number): void {
    this.circles.push({ x, z, r });
  }

  private place(obj: THREE.Object3D, x: number, z: number, rot = 0, y?: number): void {
    obj.position.set(x, y ?? terrainHeight(x, z), z);
    obj.rotation.y = rot;
    this.root.add(obj);
  }

  private reserve(x: number, z: number, r: number): void {
    this.reserved.push({ x, z, r });
  }

  // ── farm ───────────────────────────────────────────────────
  private buildFarm(): void {
    const yHouse = terrainHeight(FARM.house.x, FARM.house.z);
    this.houseGroup = createHouse(1);
    this.place(this.houseGroup, FARM.house.x, FARM.house.z, 0, Math.max(0, terrainHeight(FARM.house.x, FARM.house.z)));
    this.addBox(FARM.house.x, FARM.house.z - 0.3, 9.0, 7.0);
    this.reserve(FARM.house.x, FARM.house.z, 7.5);
    this.reserve(FARM.houseDoor.x, FARM.houseDoor.z, 3.5);

    const coop = createCoop();
    this.place(coop, FARM.coop.x, FARM.coop.z, 0, 0);
    this.addBox(FARM.coop.x, FARM.coop.z, 5.2, 4.2);
    this.reserve(FARM.coop.x, FARM.coop.z, 5.5);
    this.reserve(FARM.coopDoor.x, FARM.coopDoor.z, 3.0);

    const barn = createBarn();
    this.place(barn, FARM.barn.x, FARM.barn.z, 0, 0);
    this.addBox(FARM.barn.x - 0.4, FARM.barn.z, 7.6, 5.8);
    this.addCircle(FARM.barn.x - 4.25, FARM.barn.z - 0.8, 1.35);
    this.reserve(FARM.barn.x, FARM.barn.z, 7.5);
    this.reserve(FARM.barnDoor.x, FARM.barnDoor.z, 3.0);

    const well = createWell();
    this.place(well, FARM.well.x, FARM.well.z, 0.3, 0);
    this.addCircle(FARM.well.x, FARM.well.z, 1.45);
    this.reserve(FARM.well.x, FARM.well.z, 3.2);

    this.greenhouseGroup = createGreenhouse(false);
    this.place(this.greenhouseGroup, FARM.greenhouse.x, FARM.greenhouse.z, 0, 0);
    this.addBox(FARM.greenhouse.x, FARM.greenhouse.z, 7.6, 5.4);
    this.reserve(FARM.greenhouse.x, FARM.greenhouse.z, 6.5);

    const mailbox = createMailbox();
    this.place(mailbox, FARM.mailbox.x, FARM.mailbox.z, 0.2, 0);
    this.addCircle(FARM.mailbox.x, FARM.mailbox.z, 0.4);

    const bin = createShippingBin();
    this.place(bin, FARM.shippingBin.x, FARM.shippingBin.z, 0, 0);
    this.addBox(FARM.shippingBin.x, FARM.shippingBin.z, 1.9, 1.25);

    // Fruit trees
    FARM.fruitTrees.forEach((ft, i) => {
      const rig = createFruitTree(ft.kind as 'apple' | 'peach');
      this.place(rig.group, ft.x, ft.z, i * 0.8, terrainHeight(ft.x, ft.z));
      this.addCircle(ft.x, ft.z, 0.62);
      this.reserve(ft.x, ft.z, 2.6);
      this.fruits.push({ index: i, kind: ft.kind as 'apple' | 'peach', x: ft.x, z: ft.z, y: terrainHeight(ft.x, ft.z), rig });
    });
    this.reserve(FARM.start.x, FARM.start.z, 3.2);
    this.place(createSignpost('晨雾农场', 'MISTY FARM'), -62.2, 6.1, -0.5, 0);
    this.addCircle(-62.2, 6.1, 0.3);

    // Pen props
    const hay1 = createHayBale();
    this.place(hay1, FARM.penCoop.x + 3.8, FARM.penCoop.z - 1.8, 0.4, 0);
    this.addCircle(FARM.penCoop.x + 3.8, FARM.penCoop.z - 1.8, 0.7);
    const trough1 = createTrough();
    this.place(trough1, FARM.penCoop.x - 2.6, FARM.penCoop.z + 2.4, 0.6, 0);
    this.addCircle(FARM.penCoop.x - 2.6, FARM.penCoop.z + 2.4, 0.8);
    const hay2 = createHayBale();
    this.place(hay2, -67.6, 43.2, 1.1, 0);
    this.addCircle(-67.6, 43.2, 0.7);
    const trough2 = createTrough();
    this.place(trough2, -68.4, 46.6, 0.2, 0);
    this.addCircle(-68.4, 46.6, 0.9);

    // Pen fences (visual arcs with gaps)
    for (const [cx, cz, r, from, to] of [
      [FARM.penCoop.x, FARM.penCoop.z, 4.3, 0.35, 1.35],
      [FARM.penCoop.x, FARM.penCoop.z, 4.3, 2.0, 3.1],
      [FARM.penCoop.x, FARM.penCoop.z, 4.3, 3.8, 4.75],
      [-71.5, 44.2, 3.4, 0.55, 1.6],
      [-71.5, 44.2, 3.4, 2.35, 3.55],
      [-71.5, 44.2, 3.4, 4.2, 5.35],
    ] as [number, number, number, number, number][]) {
      const segs = 4;
      for (let i = 0; i < segs; i++) {
        const a = from + ((to - from) * i) / segs;
        const fx = cx + Math.cos(a) * r;
        const fz = cz + Math.sin(a) * r;
        const f = createFenceModel();
        f.position.set(fx, 0, fz);
        f.rotation.y = -a + Math.PI / 2;
        this.root.add(f);
      }
    }
  }

  // ── town ───────────────────────────────────────────────────
  private buildTown(): void {
    const shops: { x: number; z: number; w: number; d: number; rot: number; shop: ShopKind; door: { x: number; z: number } }[] = [
      { ...TOWN.grocery, shop: 'grocery' },
      { ...TOWN.tackle, shop: 'tackle' },
      { ...TOWN.tavern, shop: 'tavern' },
      { ...TOWN.blacksmith, shop: 'blacksmith' },
      { ...TOWN.carpenter, shop: 'carpenter' },
    ];
    for (const s of shops) {
      const g = createShop(s.shop, s.w, s.d);
      this.place(g, s.x, s.z, s.rot, 0);
      const rot = s.rot;
      const swapped = Math.abs(Math.sin(rot)) > 0.7;
      this.addBox(s.x, s.z, (swapped ? s.d : s.w) + 0.5, (swapped ? s.w : s.d) + 0.5, 0);
      this.reserve(s.x, s.z, Math.max(s.w, s.d) * 0.8 + 2);
      this.reserve(s.door.x, s.door.z, 2.6);
    }
    for (const h of TOWN.houses) {
      const g = createTownHouse(h.style, h.w, h.d);
      this.place(g, h.x, h.z, h.rot, 0);
      const swapped = Math.abs(Math.sin(h.rot)) > 0.7;
      this.addBox(h.x, h.z, (swapped ? h.d : h.w) + 0.6, (swapped ? h.w : h.d) + 0.6, 0);
      this.reserve(h.x, h.z, 5.2);
    }
    // Fountain & plaza
    const fountain = createFountain();
    this.place(fountain, TOWN.fountain.x, TOWN.fountain.z, 0, 0);
    this.addCircle(TOWN.fountain.x, TOWN.fountain.z, 2.25);
    const lampSpots: [number, number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.35;
      lampSpots.push([TOWN.plaza.x + Math.cos(a) * 7.7, TOWN.plaza.z + Math.sin(a) * 7.7, -a]);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.8;
      const b = createBenchDecor();
      this.place(b, TOWN.plaza.x + Math.cos(a) * 5.6, TOWN.plaza.z + Math.sin(a) * 5.6, -a - Math.PI / 2, 0);
      this.addCircle(TOWN.plaza.x + Math.cos(a) * 5.6, TOWN.plaza.z + Math.sin(a) * 5.6, 0.85);
    }
    // Lamps along roads and around town
    lampSpots.push(
      [-70.3, 5.4, 0.4], [-64.6, 8.6, 0.2], [-53.5, 9.7, 0.2], [-43.2, 8.2, 0.2], [-33.2, 6.6, 0.2], [-22.8, 9.8, 0.2],
      [-13.4, 14.2, 0], [6.4, 21.6, 0], [30.2, 12.6, 0], [36.8, 22.4, 0], [51.0, 15.6, 0], [54.6, 21.4, 0],
      [79.6, 15.8, 0], [84.8, 21.8, 0], [98.6, 17.0, 0], [44.0, -32.8, 0], [44.0, -40.6, 0],
      [24.8, 2.0, 0], [0.8, -46, 0], [3.8, -67, 0],
    );
    for (const [x, z, r] of lampSpots) {
      const y = Math.max(0, terrainHeight(x, z));
      if (isNaN(y) || landDistance(x, z) < 0.4) continue;
      const lp = createLampPost();
      this.place(lp, x, z, r, y);
      this.addCircle(x, z, 0.32);
    }
    // Notice board
    const nb = createNoticeBoard();
    this.place(nb, 18.6, 13.5, -0.6 + Math.PI, 0);
    this.addBox(18.6, 13.5, 1.9, 0.6, 0);
    // Town garden beds (around the gardener's spot)
    const gx = TOWN.garden.x, gz = TOWN.garden.z;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      const r = 3.1 + (i % 2) * 0.9;
      const fx = gx + Math.cos(a) * r;
      const fz = gz + Math.sin(a) * r;
      const col = ['#f3c54b', '#e8786a', '#f2a6c4', '#f2ead8', '#c48be0'][i % 5];
      const fb = createFlowerBush(col, i);
      this.place(fb, fx, fz, i, terrainHeight(fx, fz));
    }
    this.place(createSignpost('小镇花园', 'TOWN GARDEN'), gx + 4.4, gz + 3.4, 0.6, terrainHeight(gx + 4.4, gz + 3.4));
    // Extra benches near lake & beach
    const benchSpots: [number, number, number][] = [
      [41.2, -31.2, 0.7], [46.8, -31.2, -0.7], [88, 22.8, 0.1], [97.2, 22.2, -0.2],
    ];
    for (const [x, z, r] of benchSpots) {
      const b = createBenchDecor();
      this.place(b, x, z, r, Math.max(0, terrainHeight(x, z)));
      this.addCircle(x, z, 0.85);
    }
  }

  private buildLandmarks(): void {
    this.place(createBridge(TOWN.bridge), 0, 0, 0, 0);
    this.place(createDock(TOWN.dock), 0, 0, 0, 0);
    this.place(createPier(TOWN.pier), 0, 0, 0, 0);
    // Mine entrance
    const mine = createMineEntrance();
    this.place(mine, MINE_ENTRANCE.x, MINE_ENTRANCE.z - 0.6, 0, Math.max(0, terrainHeight(MINE_ENTRANCE.x, MINE_ENTRANCE.z) - 0.2));
    this.addCircle(MINE_ENTRANCE.x - 4.6, MINE_ENTRANCE.z - 2.2, 2.6);
    this.addCircle(MINE_ENTRANCE.x + 4.6, MINE_ENTRANCE.z - 2.2, 2.6);
    // Shrine
    const shrine = createShrine();
    const sy = terrainHeight(SHRINE.x, SHRINE.z);
    this.place(shrine, SHRINE.x, SHRINE.z, 0.35, sy);
    this.addCircle(SHRINE.x, SHRINE.z, 1.2);
    this.reserve(SHRINE.x, SHRINE.z, 4.5);
    this.reserve(FOREST_GLADE.x, FOREST_GLADE.z, 5.5);
    this.reserve(SPOTS.mineEntrance.x, SPOTS.mineEntrance.z, 4);
    // Mooring posts along dock & pier
    for (const [x, z] of [[42.3, -33.5], [45.7, -33.5], [42.3, -41.5], [45.7, -41.5], [101.2, 14.3], [101.2, 17.7], [109.4, 14.3], [109.4, 17.7]]) {
      const y = 0.08;
      this.place(createMooringPost(), x, z, 0, y);
    }
    // Signposts for orientation
    const signs: [string, string, number, number, number][] = [
      ['雾溪小镇 →', 'MISTY TOWN', -8.5, 21.8, 0.1],
      ['雾隐湖 · 码头', 'MISTY LAKE', 27.6, -8.0, -0.5],
      ['晨雾海滩 →', 'BEACH', 85.4, 16.2, 0.2],
      ['低语森林', 'WHISPER FOREST', -45.2, -42.4, 0.7],
      ['北山矿脉', 'MISTY MINE', 5.2, -58.4, 0.05],
    ];
    for (const [t, sub, x, z, r] of signs) {
      const y = terrainHeight(x, z);
      if (landDistance(x, z) < 0.6) continue;
      this.place(createSignpost(t, sub), x, z, r, Math.max(0, y));
      this.addCircle(x, z, 0.3);
    }
  }

  private buildLights(): void {
    const spots: [number, number, number, number][] = [
      [FARM.house.x + 3.2, 2.8, FARM.house.z + 4.4, 30],
      [FARM.shippingBin.x, 2.2, FARM.shippingBin.z, 16],
      [FARM.coop.x + 2.8, 2.4, FARM.coop.z + 2.6, 18],
      [TOWN.fountain.x, 4.2, TOWN.fountain.z, 26],
      [TOWN.garden.x, 3.2, TOWN.garden.z, 20],
      [FARM.greenhouse.x, 2.8, FARM.greenhouse.z + 3.4, 18],
    ];
    for (const [x, y, z, dist] of spots) {
      const pl = new THREE.PointLight('#ffd28a', 0, dist, 1.6);
      pl.position.set(x, y, z);
      this.root.add(pl);
      this.homeLights.push(pl);
    }
  }

  // ── mine interiors ─────────────────────────────────────────
  private buildMine(): void {
    const rng = mulberry(7741);
    const wallCols = [['#4a5562', '#3c4652', '#56616c'], ['#4d5268', '#3d4257', '#5b6078'], ['#453f63', '#363052', '#57507a']];
    for (let layer = 0; layer < 3; layer++) {
      const g = new THREE.Group();
      g.name = `MineLayer${layer}`;
      const cx = MINE_ORIGIN.x + layer * MINE_ORIGIN.layerGap;
      const cz = MINE_ORIGIN.z;
      const r = MINE_ROOM_RADIUS;
      // Floor disc
      const floorMat = new THREE.MeshStandardMaterial({ color: layer === 2 ? '#4a4560' : '#5a5f6b', roughness: 0.95, flatShading: true });
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(r + 2.6, r + 3.0, 1.2, 28), floorMat);
      floor.position.set(cx, -0.6, cz);
      floor.receiveShadow = true;
      g.add(floor);
      const innerMat = new THREE.MeshStandardMaterial({ color: layer === 2 ? '#514b6b' : '#646a75', roughness: 0.95, flatShading: true });
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.3, r + 0.5, 0.12, 28), innerMat);
      inner.position.set(cx, 0.01, cz);
      inner.receiveShadow = true;
      g.add(inner);
      // Stone path strip from exit to descent (lighter)
      const pathMat = new THREE.MeshStandardMaterial({ color: '#767b86', roughness: 0.95, flatShading: true });
      for (let i = -7; i <= 7; i++) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(2.2 - (i % 2) * 0.25, 0.05, 1.15), pathMat);
        slab.position.set(cx + (i % 2 ? 0.18 : -0.15), 0.064, cz + i * 1.12);
        slab.rotation.y = (rng() - 0.5) * 0.14;
        slab.receiveShadow = true;
        g.add(slab);
      }
      // Wall rocks
      const cols = wallCols[layer];
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 30 : 22;
        const rad = ring === 0 ? r + 1.9 : r + 4.0;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + (ring ? 0.11 : 0);
          const rr = rad + (rng() - 0.5) * 1.2;
          const x = cx + Math.cos(a) * rr;
          const z = cz + Math.sin(a) * rr;
          const s = ring === 0 ? 1.9 + rng() * 1.3 : 3.0 + rng() * 1.8;
          const geo = new THREE.DodecahedronGeometry(1, 0);
          const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cols[Math.floor(rng() * cols.length)], roughness: 0.96, flatShading: true }));
          rock.position.set(x, ring === 0 ? 1.0 + rng() * 1.6 : 2.4 + rng() * 2.2, z);
          rock.scale.set(s * 1.05, s * (0.95 + rng() * 0.5), s);
          rock.rotation.set(rng() * 3, rng() * 3, rng() * 3);
          rock.castShadow = false;
          rock.receiveShadow = true;
          g.add(rock);
          if (ring === 0) {
            // blocky border colliders are handled by radius clamp, so nothing stored here
          }
        }
      }
      // Stalagmites
      for (let i = 0; i < 12; i++) {
        const a = rng() * Math.PI * 2;
        const rr = 7.4 + rng() * (r - 8.2);
        if (Math.abs(Math.cos(a) * rr) < 2.2) continue;
        const h = 0.9 + rng() * 1.7;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34 + rng() * 0.3, h, 6), new THREE.MeshStandardMaterial({ color: cols[0], roughness: 0.95, flatShading: true }));
        cone.position.set(cx + Math.cos(a) * rr, h / 2, cz + Math.sin(a) * rr);
        cone.castShadow = false;
        cone.receiveShadow = true;
        g.add(cone);
      }
      // Exit ladder (south, +z)
      const exit = new THREE.Group();
      exit.position.set(cx, 0, cz + 8.9);
      const wood = new THREE.MeshStandardMaterial({ color: '#8a6444', roughness: 0.9 });
      for (const sx of [-0.75, 0.75]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 0.16), wood);
        rail.position.set(sx, 1.7, 0);
        exit.add(rail);
      }
      for (let i = 0; i < 6; i++) {
        const rung = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.12), wood);
        rung.position.set(0, 0.4 + i * 0.52, 0);
        exit.add(rung);
      }
      const glow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 2.0), new THREE.MeshStandardMaterial({ color: '#ffe2a3', emissive: '#ffb347', emissiveIntensity: 0.7, roughness: 0.6 }));
      glow.position.set(0, 0.06, 0.9);
      glow.name = 'exitGlow';
      exit.add(glow);
      exit.rotation.y = 0;
      g.add(exit);
      // Descent (north, -z) glowing stairs
      if (layer < 2) {
        const down = new THREE.Group();
        down.position.set(cx, 0, cz - 8.9);
        const arch = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 2.2), new THREE.MeshStandardMaterial({ color: '#ffd591', emissive: '#ff9f43', emissiveIntensity: 0.55, roughness: 0.6 }));
        arch.position.y = 0.05;
        down.add(arch);
        for (let i = 0; i < 3; i++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(2.2 - i * 0.3, 0.16, 0.6), wood);
          step.position.set(0, 0.2 + i * 0.12, -0.4 - i * 0.55);
          down.add(step);
        }
        g.add(down);
      }
      // Lanterns
      const lightPos: [number, number, number][] = [[0, 4.2, 0], [-5.6, 3.2, -3.2], [5.8, 3.2, 3.4], [0, 3.0, -7.4]];
      for (const [lx, ly, lz] of lightPos) {
        const light = new THREE.PointLight(layer === 2 ? '#b9a8ff' : '#ffcf95', 130, 28, 1.5);
        light.position.set(cx + lx, ly, cz + lz);
        g.add(light);
        this.mineLights.push(light);
        if (Math.abs(lx) + Math.abs(lz) > 1) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 5), wood);
          post.position.set(cx + lx, 1.1, cz + lz);
          g.add(post);
          const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), new THREE.MeshStandardMaterial({ color: '#ffdca3', emissive: '#ffb04a', emissiveIntensity: 1.5, roughness: 0.5 }));
          lantern.position.set(cx + lx, 2.35, cz + lz);
          g.add(lantern);
        }
      }
      // Crystals as decor
      for (let i = 0; i < 10; i++) {
        const a = rng() * Math.PI * 2;
        const rr = r + 0.6 + rng() * 2.2;
        const h = 0.5 + rng() * 1.2;
        const mat = layer === 2 ? SPECIAL_MATS.gem : layer === 1 ? SPECIAL_MATS.crystal : SPECIAL_MATS.rune;
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.2 + rng() * 0.2, h, 5), mat);
        c.position.set(cx + Math.cos(a) * rr, h / 2 + 0.15, cz + Math.sin(a) * rr);
        c.rotation.z = (rng() - 0.5) * 0.5;
        g.add(c);
      }
      g.visible = false;
      this.root.add(g);
      this.mineGroups.push(g);
    }
  }

  // ── nature: trees, bushes, rocks, flowers, reeds ───────────
  private treeBlocked(x: number, z: number, pad: number): boolean {
    if (Math.hypot(x - this.terrainCenterX(), z) > 9999) return true;
    for (const b of this.solids) {
      const dx = Math.abs(x - b.x);
      const dz = Math.abs(z - b.z);
      if (dx < b.hw + pad && dz < b.hd + pad) {
        if (Math.abs(b.rot) < 0.05) return true;
        // loose test for rotated boxes
        if (Math.hypot(dx, dz) < Math.max(b.hw, b.hd) + pad) return true;
      }
    }
    for (const c of this.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return true;
    for (const c of this.reserved) if (Math.hypot(x - c.x, z - c.z) < c.r + pad * 0.4) return true;
    return false;
  }

  private terrainCenterX(): number { return 0; }

  private buildNature(): void {
    const rng = mulberry(20240917);
    const fb = fieldBounds(true);
    const nearAny = (arr: [number, number, number][], x: number, z: number): boolean => arr.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r);
    const keep: [number, number, number][] = [
      [fb.minX - 2, fb.minZ - 2, 2], [fb.maxX + 2, fb.minZ - 2, 2], [fb.minX - 2, fb.maxZ + 2, 2], [fb.maxX + 2, fb.maxZ + 2, 2],
      [FARM.start.x, FARM.start.z, 6], [FARM.chest.x, FARM.chest.z, 3.2], [FARM.shippingBin.x, FARM.shippingBin.z, 3.4],
      [FARM.penCoop.x, FARM.penCoop.z, 6.2], [-71.5, 44.2, 5.4], [FARM.barn.x, FARM.barn.z, 7], [FARM.well.x, FARM.well.z, 3.2],
    ];
    // The initial/expanded field is reserved for farming
    const inField = (x: number, z: number) => x > fb.minX - 1.6 && x < fb.maxX + 1.6 && z > fb.minZ - 1.6 && z < fb.maxZ + 1.6;

    // Choppable trees sprinkled in forest, meadow, town edges, mountain foot.
    let tries = 0;
    let placed = 0;
    let idc = 0;
    const maxChoppable = this.quality === 'low' ? 54 : 78;
    while (placed < maxChoppable && tries < 4200) {
      tries++;
      const x = -96 + rng() * 222;
      const z = -98 + rng() * 184;
      if (x > 118 || x < -92) continue;
      const d = landDistance(x, z);
      if (d < 1.8) continue;
      if (inField(x, z)) continue;
      const zone = zoneAt(x, z);
      if (zone === 'beach') continue;
      if (zone === 'farm') {
        // only sparse trees along the farm's outer edges
        if (x > FARM.minX + 2.5 && x < FARM.maxX - 2 && z > FARM.minZ + 2 && z < FARM.maxZ - 2) continue;
      }
      if (zone === 'mine') continue;
      if (zone === 'town' && (Math.hypot(x - 22, z - 20) < 25 || rng() < 0.72)) continue;
      if (onPath(x, z, 2.1)) continue;
      if (withinPlaza(x, z, 2.6)) continue;
      if (isOnDeck(x, z)) continue;
      if (nearAny(keep, x, z)) continue;
      if (this.treeBlocked(x, z, 2.0)) continue;
      // denser in forest & meadow
      const density = zone === 'forest' ? 0.95 : zone === 'meadow' ? 0.8 : zone === 'mountain' ? 0.7 : zone === 'lake' ? 0.75 : 0.55;
      if (rng() > density) continue;
      // avoid clumping
      let tooClose = false;
      for (const t of this.trees) {
        if (Math.hypot(t.x - x, t.z - z) < (zone === 'forest' ? 3.4 : 4.6)) { tooClose = true; break; }
      }
      if (tooClose) continue;
      const kind: 'oak' | 'pine' = zone === 'forest' || z < -60 || rng() < 0.45 ? 'pine' : 'oak';
      const variant = Math.floor(rng() * 3);
      const scale = 0.82 + rng() * 0.36;
      this.addTree(`t${idc++}`, x, z, kind, variant, scale, true);
      placed++;
    }
    // Decorative boundary forest (outside playable range or along far edges)
    const decoCount = this.quality === 'low' ? 62 : 112;
    let decoPlaced = 0;
    tries = 0;
    while (decoPlaced < decoCount && tries < 3600) {
      tries++;
      const x = -114 + rng() * 246;
      const z = -110 + rng() * 204;
      const d = landDistance(x, z);
      if (d < 1.6) continue;
      const edge = x < -89.5 || x > 119.5 || z < -91.5 || z > 77.5;
      const zone = zoneAt(x, z);
      if (!edge && (zone === 'town' || zone === 'beach' || zone === 'farm' || zone === 'mine')) continue;
      if (!edge && rng() < 0.72) continue;
      if (inField(x, z)) continue;
      if (onPath(x, z, 2.4)) continue;
      if (nearAny(keep, x, z)) continue;
      if (this.treeBlocked(x, z, 1.8)) continue;
      let tooClose = false;
      for (const t of this.trees) {
        if (Math.hypot(t.x - x, t.z - z) < 3.0) { tooClose = true; break; }
      }
      if (tooClose) continue;
      const kind: 'oak' | 'pine' = z < -40 || rng() < 0.6 ? 'pine' : 'oak';
      const variant = Math.floor(rng() * 3);
      const scale = 0.95 + rng() * 0.55;
      this.addTree(`d${idc++}`, x, z, kind, variant, scale, false);
      decoPlaced++;
    }
    // Stumps & logs & rocks & bushes & flowers on land
    const scatter = (count: number, pad: number, fn: (x: number, z: number, y: number, i: number) => void, opts: { noFarmField?: boolean; beach?: boolean } = {}) => {
      let n = 0;
      let guard = 0;
      while (n < count && guard < count * 30) {
        guard++;
        const x = -88 + rng() * 206;
        const z = -90 + rng() * 168;
        const d = landDistance(x, z);
        if (d < 1.0) continue;
        if (x > 120) continue;
        if (opts.noFarmField !== false && inField(x, z)) continue;
        const zone = zoneAt(x, z);
        if (zone === 'town' && Math.hypot(x - 22, z - 20) < 15) continue;
        if (withinPlaza(x, z, 1.5) || onPath(x, z, pad)) continue;
        if (opts.beach ? zone !== 'beach' : zone === 'beach') continue;
        if (nearAny(keep, x, z)) continue;
        if (this.treeBlocked(x, z, 0.9)) continue;
        let hit = false;
        for (const t of this.trees) if (Math.hypot(t.x - x, t.z - z) < 1.1) { hit = true; break; }
        if (hit) continue;
        // avoid the farm yard & field edges
        if (zone === 'farm' && x > -82 && z > -8 && z < 52) continue;
        fn(x, z, terrainHeight(x, z), n);
        n++;
      }
    };
    scatter(34, 0.8, (x, z, y, i) => {
      const g = rng() > 0.6 ? createStump() : createLog();
      this.place(g, x, z, rng() * 6.28, y);
      if (i < 12) this.reserved.push({ x, z, r: 0.7 });
    }, {});
    scatter(46, 0.9, (x, z, y, i) => {
      const rock = createRock(0.6 + rng() * 0.9, i % 3 === 0 ? '#9c9a92' : i % 3 === 1 ? '#868a90' : '#aba79c');
      this.place(rock, x, z, rng() * 6.28, y);
      if (i < 22) this.reserved.push({ x, z, r: 0.7 });
    }, {});
    scatter(70, 1.2, (x, z, y, i) => {
      const bush = createBush(i % 4 === 0, i);
      this.place(bush, x, z, rng() * 6.28, y);
    }, {});
    scatter(90, 1.5, (x, z, y, i) => {
      const cols = ['#f3c84b', '#ef8e7c', '#f3b6cf', '#f4eddc', '#b994e6', '#f0a35a'];
      const fb2 = createFlowerBush(cols[i % cols.length], i);
      this.place(fb2, x, z, rng() * 6.28, y);
    }, {});
    // Beach palms
    for (let i = 0; i < 15; i++) {
      const x = 84 + rng() * 30;
      const z = -28 + rng() * 86;
      const d = landDistance(x, z);
      if (d < 1.4 || x > 117) continue;
      if (onPath(x, z, 2.2)) continue;
      if (Math.hypot(x - 92.5, z - 20) < 3.4) continue;
      if (this.treeBlocked(x, z, 1.5)) continue;
      let close = false;
      for (const t of this.trees) if (Math.hypot(t.x - x, t.z - z) < 3.2) close = true;
      if (close) continue;
      const palm = createPalmTree(i % 3);
      this.place(palm, x, z, rng() * 6, terrainHeight(x, z));
      this.addCircle(x, z, 0.5);
    }
    // Reeds & lily pads
    for (let i = 0; i < 26; i++) {
      const x = -88 + rng() * 208;
      const z = -78 + rng() * 152;
      const d = landDistance(x, z);
      if (d > 0.4 || d < -1.6) continue;
      if (isOnDeck(x, z)) continue;
      this.place(createReedCluster(), x, z, rng() * 6, -0.3);
    }
    for (let i = 0; i < 20; i++) {
      const x = -88 + rng() * 200;
      const z = -70 + rng() * 136;
      const d = landDistance(x, z);
      if (d > -1.6) continue;
      if (isOnDeck(x, z)) continue;
      const pad = createLilyPad(i % 3 !== 0);
      this.place(pad, x, z, rng() * 6, -0.3);
    }
    // Mushrooms in the forest
    for (let i = 0; i < 22; i++) {
      const x = -88 + rng() * 60;
      const z = -88 + rng() * 80;
      if (landDistance(x, z) < 1.4 || onPath(x, z, 1.2)) continue;
      this.place(createMushroomCluster('decor'), x, z, rng() * 6, terrainHeight(x, z));
    }
  }

  private addTree(id: string, x: number, z: number, kind: 'oak' | 'pine', variant: number, scale: number, choppable: boolean): TreeEntity {
    const y = terrainHeight(x, z);
    const rig = createTree(kind, variant, choppable);
    rig.group.position.set(x, y - 0.04, z);
    rig.group.scale.setScalar(scale);
    rig.group.rotation.y = (variant * 1.7 + x * 0.13) % 6.28;
    this.root.add(rig.group);
    const maxHp = kind === 'pine' ? 4 : 4;
    const e: TreeEntity = { id, x, z, y, kind, variant, scale, rig, choppable, hp: maxHp, maxHp, state: 'alive', fallT: 0, shakeT: 0 };
    this.trees.push(e);
    this.treeById.set(id, e);
    return e;
  }

  private buildGrass(): void {
    const rng = mulberry(5511);
    const geo = createGrassTuftGeometry();
    const mat = new THREE.MeshStandardMaterial({ color: '#7fae5c', roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
    mat.name = 'grass';
    const count = this.quality === 'low' ? 1200 : this.quality === 'medium' ? 2200 : 3200;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'grassMesh';
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const fb = fieldBounds(true);
    let n = 0;
    let guard = 0;
    while (n < count && guard < count * 12) {
      guard++;
      const x = -88 + rng() * 205;
      const z = -88 + rng() * 165;
      const d = landDistance(x, z);
      if (d < 0.9) continue;
      if (x > 119) continue;
      if (x > fb.minX - 1 && x < fb.maxX + 1 && z > fb.minZ - 1 && z < fb.maxZ + 1) continue;
      if (onPath(x, z, 0.25) || withinPlaza(x, z, 0.4)) continue;
      const zone = zoneAt(x, z);
      if (zone === 'beach' && rng() < 0.88) continue;
      if (zone === 'mine') continue;
      const y = terrainHeight(x, z);
      dummy.position.set(x, y, z);
      dummy.rotation.y = rng() * 6.28;
      const s = 0.75 + rng() * 0.8;
      dummy.scale.set(s, s * (0.8 + rng() * 0.5), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    this.grassMesh = mesh;
    this.root.add(mesh);
  }

  private buildDecor(): void {
    // Wild flower patches near farmhouse & plaza for charm
    const cols = ['#f3c84b', '#ef8e7c', '#f3b6cf', '#f4eddc'];
    const spots: [number, number][] = [[-71.5, 4.6], [-70.2, 4.9], [-74.8, 3.2], [-63.2, 3.4], [-61.4, 4.2], [-76.2, 6.2], [-73.8, 7.4], [-80.2, 3.2], [-64.2, 12.6], [-79.6, 24.8], [-77.2, 25.2]];
    spots.forEach(([x, z], i) => {
      const g = createFlowerBush(cols[i % cols.length], i);
      this.place(g, x, z, i * 0.7, 0);
    });
  }

  // ── forage ─────────────────────────────────────────────────
  private buildForageCandidates(): void {
    const rng = mulberry(9931);
    const add = (cat: 'forest' | 'beach' | 'meadow', item: string, count: number, tester: (x: number, z: number) => boolean) => {
      let n = 0;
      let guard = 0;
      while (n < count && guard < count * 80) {
        guard++;
        let x = 0, z = 0;
        if (cat === 'forest') { x = -88 + rng() * 74; z = -88 + rng() * 64; }
        else if (cat === 'beach') { x = 84 + rng() * 32; z = -28 + rng() * 84; }
        else { x = -40 + rng() * 110; z = 10 + rng() * 42; }
        if (landDistance(x, z) < 1.3) continue;
        if (onPath(x, z, 1.0)) continue;
        if (withinPlaza(x, z, 1)) continue;
        const zone = zoneAt(x, z);
        if (cat === 'forest' && zone !== 'forest') continue;
        if (cat === 'beach' && zone !== 'beach') continue;
        if (cat === 'meadow' && (zone === 'town' || zone === 'farm' || zone === 'beach' || zone === 'forest')) continue;
        if (!tester(x, z)) continue;
        if (this.treeBlocked(x, z, 0.8)) continue;
        let close = false;
        for (const c of this.forageCandidates) if (Math.hypot(c.x - x, c.z - z) < 3) close = true;
        if (close) continue;
        this.forageCandidates.push({ x, z, y: terrainHeight(x, z), item, cat });
        n++;
      }
    };
    add('forest', 'mushroom', 8, (x, z) => landDistance(x, z) > 2.2);
    add('forest', 'berry', 6, () => true);
    add('beach', 'shell', 7, () => true);
    add('beach', 'coconut', 5, () => true);
    add('meadow', 'berry', 6, (x, z) => !(x > -66 && x < -34 && z > 6 && z < 42));
  }

  /** Choose today's forage spawns deterministically from the candidate pool. */
  refreshForage(day: number, taken: Record<string, number>): void {
    const old = this.forages;
    this.forages = [];
    for (const f of old) f.group.visible = false;
    const pools: Record<'forest' | 'beach' | 'meadow', typeof this.forageCandidates> = { forest: [], beach: [], meadow: [] };
    for (const c of this.forageCandidates) pools[c.cat].push(c);
    const rng = mulberry(4100 + day * 131);
    type ForageCandidate = { x: number; z: number; y: number; item: string; cat: 'forest' | 'beach' | 'meadow' };
    const picks: { c: ForageCandidate; slot: number }[] = [];
    const total = [3, 2, 2];
    (['forest', 'beach', 'meadow'] as const).forEach((cat, ci) => {
      const pool = pools[cat].slice();
      // shuffle
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      for (let i = 0; i < Math.min(total[ci], pool.length); i++) picks.push({ c: pool[i], slot: picks.length });
    });
    for (const { c, slot } of picks) {
      const id = `forage_${slot}`;
      const existing = old.find((o) => o.id === id && o.itemId === c.item);
      if (existing) {
        existing.x = c.x; existing.z = c.z; existing.y = c.y;
        existing.group.position.set(c.x, c.y, c.z);
        existing.group.visible = !taken[id];
        this.forages.push(existing);
        continue;
      }
      const group = createForageModel(c.item as 'mushroom' | 'berry' | 'shell' | 'coconut');
      group.position.set(c.x, c.y, c.z);
      group.rotation.y = rng() * 6.28;
      group.visible = !taken[id];
      group.userData.forage = true;
      this.root.add(group);
      this.forages.push({ id, itemId: c.item, x: c.x, z: c.z, y: c.y, group });
    }
  }

  // ── state application ──────────────────────────────────────
  applyState(state: GameState, initial = false): void {
    applySeasonToFoliage(state.season);
    this.terrain.updateSeason(state.season);
    this.applyFlags(state);
    this.refreshForage(state.totalDays, state.takenToday);
    this.refreshFruits(state);
    this.syncTrees(state);
    this.syncPlaced(state);
    if (initial) this.applyWeatherVisuals(state);
  }

  applyFlags(state: GameState): void {
    // House level
    const level = state.flags.houseLevel;
    if (this.houseGroup && this.houseGroup.userData.level !== level) {
      const rot = this.houseGroup.rotation.y;
      this.root.remove(this.houseGroup);
      this.houseGroup = createHouse(level);
      this.houseGroup.position.set(FARM.house.x, 0, FARM.house.z);
      this.houseGroup.rotation.y = rot;
      this.houseGroup.userData.level = level;
      this.root.add(this.houseGroup);
    }
    // Greenhouse
    const restored = state.flags.greenhouse;
    if (this.greenhouseGroup && this.greenhouseGroup.userData.restored !== restored) {
      const pos = this.greenhouseGroup.position.clone();
      this.root.remove(this.greenhouseGroup);
      this.greenhouseGroup = createGreenhouse(restored);
      this.greenhouseGroup.position.copy(pos);
      this.greenhouseGroup.userData.restored = restored;
      this.root.add(this.greenhouseGroup);
    }
    // Extra coop/barn buildings from placed objects
    const seenCoops = new Set<string>();
    const seenBarns = new Set<string>();
    for (const p of state.placed) {
      if (p.type === 'coop') {
        seenCoops.add(p.uid);
        if (!this.extraCoops.has(p.uid)) {
          const g = createCoop();
          g.position.set(p.x, 0, p.z);
          g.rotation.y = p.rot;
          this.root.add(g);
          this.extraCoops.set(p.uid, g);
        }
        const g = this.extraCoops.get(p.uid)!;
        g.position.set(p.x, 0, p.z);
        g.rotation.y = p.rot;
      } else if (p.type === 'barn') {
        seenBarns.add(p.uid);
        if (!this.extraBarns.has(p.uid)) {
          const g = createBarn();
          g.position.set(p.x, 0, p.z);
          g.rotation.y = p.rot;
          this.root.add(g);
          this.extraBarns.set(p.uid, g);
        }
        const g = this.extraBarns.get(p.uid)!;
        g.position.set(p.x, 0, p.z);
        g.rotation.y = p.rot;
      }
    }
    for (const [uid, g] of this.extraCoops) {
      if (!seenCoops.has(uid)) { this.root.remove(g); this.extraCoops.delete(uid); }
    }
    for (const [uid, g] of this.extraBarns) {
      if (!seenBarns.has(uid)) { this.root.remove(g); this.extraBarns.delete(uid); }
    }
    this.rebuildPlacedSolids(state);
  }

  private rebuildPlacedSolids(state: GameState): void {
    this.placedBoxes = [];
    this.placedCircles = [];
    for (const p of state.placed) {
      if (p.type === 'coop') {
        const swapped = Math.abs(Math.sin(p.rot)) > 0.7;
        this.placedBoxes.push({ x: p.x, z: p.z, hw: (swapped ? 4.2 : 5.2) / 2, hd: (swapped ? 5.2 : 4.2) / 2, rot: 0 });
      } else if (p.type === 'barn') {
        const swapped = Math.abs(Math.sin(p.rot)) > 0.7;
        this.placedBoxes.push({ x: p.x - (swapped ? 0 : 0.4), z: p.z, hw: (swapped ? 5.8 : 7.6) / 2, hd: (swapped ? 7.6 : 5.8) / 2, rot: 0 });
      } else if (p.type === 'fence') {
        // fences are thin, allow walking around; no solid
      } else if (p.type === 'bench') {
        this.placedCircles.push({ x: p.x, z: p.z, r: 0.75 });
      } else {
        this.placedCircles.push({ x: p.x, z: p.z, r: p.type === 'chest' ? 0.55 : 0.42 });
      }
    }
  }

  /** Ensure every placed object has a 3D model and return the ones needing creation. */
  syncPlaced(state: GameState): void {
    const seen = new Set<string>();
    for (const p of state.placed) {
      if (p.type === 'coop' || p.type === 'barn') continue;
      seen.add(p.uid);
      let vis = this.placedVisuals.get(p.uid);
      if (!vis) {
        const group = createPlaceableModel(p.type as PlaceType);
        group.position.set(p.x, terrainHeight(p.x, p.z), p.z);
        group.rotation.y = p.rot;
        group.userData.placedUid = p.uid;
        this.root.add(group);
        vis = { uid: p.uid, group, type: p.type };
        this.placedVisuals.set(p.uid, vis);
      }
      vis.group.visible = true;
      if (p.type === 'sprinkler') {
        // spin animation is handled in update via userData.spin
      }
    }
    for (const [uid, vis] of this.placedVisuals) {
      if (!seen.has(uid)) {
        this.root.remove(vis.group);
        this.placedVisuals.delete(uid);
      }
    }
    this.rebuildPlacedSolids(state);
  }

  // ── trees ──────────────────────────────────────────────────
  syncTrees(state: GameState): void {
    for (const t of this.trees) {
      if (!t.choppable) continue;
      const rec = state.trees[t.id];
      if (rec) {
        this.setTreeStump(t);
      } else if (t.state !== 'alive') {
        this.restoreTree(t);
      }
    }
  }

  private setTreeStump(t: TreeEntity): void {
    t.state = 'stump';
    t.hp = 0;
    t.rig.trunk.visible = false;
    t.rig.canopy.visible = false;
    t.rig.stump.visible = true;
    t.rig.group.rotation.set(0, t.rig.group.rotation.y, 0);
    t.rig.group.scale.setScalar(t.scale);
    t.rig.group.visible = true;
  }

  private restoreTree(t: TreeEntity): void {
    if (t.stumpHolder) {
      this.root.remove(t.stumpHolder);
      t.stumpHolder = undefined;
    }
    if (t.rig.stump.parent !== t.rig.group) {
      t.rig.group.add(t.rig.stump);
      t.rig.stump.position.set(0, 0, 0);
      t.rig.stump.rotation.set(0, 0, 0);
    }
    if (!t.rig.group.parent) this.root.add(t.rig.group);
    t.rig.group.visible = true;
    t.rig.trunk.visible = true;
    t.rig.canopy.visible = true;
    t.rig.stump.visible = false;
    t.rig.group.rotation.set(0, (t.variant * 1.7 + t.x * 0.13) % 6.28, 0);
    t.rig.group.scale.setScalar(t.scale);
    t.hp = t.maxHp;
    t.state = 'alive';
    t.fallT = 0;
    t.shakeT = 0;
  }

  chopTree(t: TreeEntity, damage: number): { fell: boolean; hit: boolean } {
    if (t.state !== 'alive' || !t.choppable) return { fell: false, hit: false };
    t.hp -= damage;
    t.shakeT = 0.32;
    if (t.hp <= 0) {
      t.state = 'falling';
      t.fallT = 0;
      // detach stump so it stays upright while the trunk topples
      const stump = t.rig.stump;
      const holder = new THREE.Group();
      holder.position.set(t.x, t.y, t.z);
      stump.position.set(0, 0, 0);
      stump.rotation.set(0, 0, 0);
      holder.add(stump);
      holder.visible = true;
      this.root.add(holder);
      t.stumpHolder = holder;
      stump.visible = true;
      this.falling.push(t);
      return { fell: true, hit: true };
    }
    return { fell: false, hit: true };
  }

  respawnTrees(state: GameState): void {
    for (const t of this.trees) {
      if (!t.choppable) continue;
      const rec = state.trees[t.id];
      if (rec && state.totalDays - rec.choppedDay >= 3 && t.state === 'stump') {
        delete state.trees[t.id];
        this.restoreTree(t);
      }
    }
  }

  refreshFruits(state: GameState): void {
    const winter = state.season === 3;
    for (const f of this.fruits) {
      f.rig.fruits.visible = !winter && !state.takenToday[`fruit_${f.index}`];
      f.rig.group.rotation.y = 0;
    }
  }

  // ── placed object helpers ──────────────────────────────────
  addPlacedModel(obj: { uid: string; type: string; x: number; z: number; rot: number }): THREE.Group | null {
    if (obj.type === 'coop' || obj.type === 'barn') return null;
    const group = createPlaceableModel(obj.type as PlaceType);
    group.position.set(obj.x, terrainHeight(obj.x, obj.z), obj.z);
    group.rotation.y = obj.rot;
    this.root.add(group);
    this.placedVisuals.set(obj.uid, { uid: obj.uid, group, type: obj.type });
    return group;
  }

  removePlacedModel(uid: string): void {
    const vis = this.placedVisuals.get(uid);
    if (vis) {
      this.root.remove(vis.group);
      this.placedVisuals.delete(uid);
    }
  }

  /** Sign/label for a placed object base position plus height used when clicking. */
  placedAt(x: number, z: number, state: GameState, maxDist = 1.6, skipTypes: string[] = []): GameState['placed'][number] | null {
    let best: GameState['placed'][number] | null = null;
    let bd = maxDist;
    for (const p of state.placed) {
      if (skipTypes.includes(p.type)) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // ── collision / walkability ────────────────────────────────
  isBlocked(x: number, z: number, r: number, includePlaced = true): boolean {
    if (this.inMine) return this.mineBlocked(x, z, r);
    if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) return true;
    if (isNaN(x) || isNaN(z)) return true;
    if (landDistance(x, z) < 0.15 && !isOnDeck(x, z)) return true;
    const testBox = (b: SolidBox): boolean => {
      if (Math.abs(b.rot) < 0.01) return Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r;
      const c = Math.cos(-b.rot), s = Math.sin(-b.rot);
      const dx = x - b.x, dz = z - b.z;
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      return Math.abs(lx) < b.hw + r && Math.abs(lz) < b.hd + r;
    };
    for (const b of this.solids) if (testBox(b)) return true;
    if (includePlaced) for (const b of this.placedBoxes) if (testBox(b)) return true;
    for (const c of this.circles) if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2) return true;
    if (includePlaced) for (const c of this.placedCircles) if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2) return true;
    for (const t of this.trees) {
      if (t.state !== 'alive') continue;
      const rr = 0.42 * t.scale + r;
      const dx = x - t.x, dz = z - t.z;
      if (dx * dx + dz * dz < rr * rr) return true;
    }
    return false;
  }

  private mineBlocked(x: number, z: number, r: number): boolean {
    const cx = MINE_ORIGIN.x + this.mineLayer * MINE_ORIGIN.layerGap;
    const cz = MINE_ORIGIN.z;
    const d = Math.hypot(x - cx, z - cz);
    if (d > MINE_ROOM_RADIUS - 0.9 - r) return true;
    return false;
  }

  // ── mine helpers ───────────────────────────────────────────
  mineCenter(layer: number): { x: number; z: number } {
    return { x: MINE_ORIGIN.x + layer * MINE_ORIGIN.layerGap, z: MINE_ORIGIN.z };
  }

  setMine(on: boolean, layer = 0): void {
    this.inMine = on;
    this.mineLayer = layer;
    this.mineGroups.forEach((g, i) => { g.visible = on && i === layer; });
    if (this.grassMesh) this.grassMesh.visible = !on;
  }

  /** World position of a mine-local point (x,z relative to layer center). */
  mineLocal(layer: number, lx: number, lz: number): { x: number; z: number } {
    const c = this.mineCenter(layer);
    return { x: c.x + lx, z: c.z + lz };
  }

  // ── per-frame ──────────────────────────────────────────────
  applyWeatherVisuals(state: GameState): void {
    const snow = state.weather === 'snow' || state.season === 3;
    for (const t of this.trees) {
      for (const s of t.rig.snow) s.visible = snow && t.state === 'alive';
    }
    for (const f of this.fruits) {
      for (const s of f.rig.snow) s.visible = snow;
    }
  }

  update(dt: number, info: { hour: number; weather: string; season: number; inMine: boolean; target: THREE.Vector3 }): void {
    this.totalTime += dt;
    this.sky.update(dt, {
      hour: info.hour, weather: info.weather, season: info.season, inMine: info.inMine, target: info.target, flash: this.sky.flash,
    });
    // Water palette derived from sky
    const nightF = this.sky.night;
    const wDeep = this._c1.set('#1f556b').lerp(this._c2.set('#0a1c2e'), nightF * 0.85);
    const wShallow = this._c1.set('#66b5c4').lerp(this._c2.set('#1a3a55'), nightF * 0.85);
    this.terrain.update(dt, this.totalTime, {
      deep: wDeep, shallow: wShallow, sky: this.sky.skyHor, fog: this.sky.fogColor,
      sunDir: this.sky.sunDir, sunColor: this._c1.set('#fff0cf').lerp(this._c2.set('#b7c8ff'), nightF), sunI: this.sky.sunIntensity / 2.5,
      fogNear: 46, fogFar: this.quality === 'low' ? 145 : 182, flash: info.inMine ? 0 : this.sky.flash,
    });
    // Emissive materials respond to the night cycle
    const glow = info.inMine ? 0.55 : 0.18 + nightF * 1.7;
    SPECIAL_MATS.window.emissiveIntensity = glow;
    SPECIAL_MATS.lamp.emissiveIntensity = glow * 1.15;
    SPECIAL_MATS.torch.emissiveIntensity = 1.7;
    const lampOn = info.inMine ? 0 : nightF;
    for (const l of this.homeLights) l.intensity = lampOn * 90;
    // Spin sprinklers
    for (const vis of this.placedVisuals.values()) {
      if (vis.type === 'sprinkler') vis.group.rotation.y += dt * 0.8;
    }
    // Tree animations
    for (const t of this.trees) {
      if (t.shakeT > 0) {
        t.shakeT = Math.max(0, t.shakeT - dt);
        const k = t.shakeT / 0.32;
        if (t.state === 'alive') t.rig.group.rotation.z = Math.sin(t.shakeT * 46) * 0.035 * k;
      } else if (t.state === 'alive' && t.rig.group.rotation.z !== 0) {
        t.rig.group.rotation.z = 0;
      }
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const t = this.falling[i];
      t.fallT += dt;
      const k = clamp(t.fallT / 0.7, 0, 1);
      const e = k * k * (3 - 2 * k);
      t.rig.group.rotation.x = -e * 1.45;
      t.rig.group.rotation.z = e * 0.12;
      if (k >= 1) {
        t.rig.group.visible = false;
        t.state = 'stump';
        this.falling.splice(i, 1);
      }
    }
    // Season grass tint
    if (this.grassMesh) {
      const gm = this.grassMesh.material as THREE.MeshStandardMaterial;
      gm.color.set(['#7fae5c', '#6c9f55', '#a08f4c', '#c9d4d3'][clamp(info.season, 0, 3)]);
    }
  }

  private _c1 = new THREE.Color();
  private _c2 = new THREE.Color();
  private _c3 = new THREE.Color();

  /** 2D top-down minimap drawing (called by UI map panel). */
  drawMinimap(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, playerX: number, playerZ: number, npcDots: { x: number; z: number; color: string }[]): void {
    const x0 = WORLD.minX - 4, x1 = WORLD.maxX + 4, z0 = WORLD.minZ - 4, z1 = WORLD.maxZ + 4;
    const sx = (x: number) => ((x - x0) / (x1 - x0)) * w;
    const sz = (z: number) => ((z - z0) / (z1 - z0)) * h;
    ctx.clearRect(0, 0, w, h);
    // local map: whole map
    ctx.fillStyle = state.season === 3 ? '#e3e9e6' : state.season === 2 ? '#e7d6a8' : '#cfe0b4';
    ctx.fillRect(0, 0, w, h);
    // water sampling at coarse resolution
    const res = 3;
    for (let py = 0; py < h; py += res) {
      for (let px = 0; px < w; px += res) {
        const wx = x0 + ((px + 1) / w) * (x1 - x0);
        const wz = z0 + ((py + 1) / h) * (z1 - z0);
        const d = landDistance(wx, wz);
        if (d < 0) {
          ctx.fillStyle = d < -3 ? '#5a9db8' : '#7dbcd0';
          ctx.fillRect(px, py, res, res);
        } else {
          const zone = zoneAt(wx, wz);
          if (zone === 'forest') { ctx.fillStyle = 'rgba(80,130,80,0.35)'; ctx.fillRect(px, py, res, res); }
          else if (zone === 'beach') { ctx.fillStyle = '#ecd9a4'; ctx.fillRect(px, py, res, res); }
          else if (zone === 'farm') { ctx.fillStyle = 'rgba(214,190,130,0.55)'; ctx.fillRect(px, py, res, res); }
          else if (zone === 'town') { ctx.fillStyle = 'rgba(214,206,190,0.5)'; ctx.fillRect(px, py, res, res); }
        }
      }
    }
    // Paths
    ctx.strokeStyle = 'rgba(150,120,84,0.85)';
    ctx.lineWidth = Math.max(2, w * 0.006);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const p of this._pathsForMap()) {
      ctx.beginPath();
      p.pts.forEach(([x, z], i) => {
        if (i === 0) ctx.moveTo(sx(x), sz(z));
        else ctx.lineTo(sx(x), sz(z));
      });
      ctx.stroke();
    }
    // Field rectangle
    const fb = fieldBounds(state.flags.farmExpansion);
    ctx.fillStyle = 'rgba(176,138,86,0.75)';
    ctx.fillRect(sx(fb.minX), sz(fb.minZ), sx(fb.maxX) - sx(fb.minX), sz(fb.maxZ) - sz(fb.minZ));
    ctx.strokeStyle = '#8a6a43';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx(fb.minX), sz(fb.minZ), sx(fb.maxX) - sx(fb.minX), sz(fb.maxZ) - sz(fb.minZ));
    // Building markers
    const dot = (x: number, z: number, color: string, r = 4, label = '') => {
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.arc(sx(x), sz(z), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (label) {
        ctx.font = `600 ${Math.max(10, w * 0.026)}px "Segoe UI", sans-serif`;
        ctx.fillStyle = '#2c2a24';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(255,248,230,0.9)';
        ctx.lineWidth = 3;
        ctx.strokeText(label, sx(x), sz(z) - r - 4);
        ctx.fillText(label, sx(x), sz(z) - r - 4);
      }
    };
    dot(FARM.house.x, FARM.house.z, '#c9674f', 5, '农舍');
    dot(FARM.coop.x + 3.5, FARM.coop.z, '#d9a04b', 3.6, '鸡舍');
    dot(FARM.barn.x + 2, FARM.barn.z, '#a5493b', 3.6, '谷仓');
    dot(FARM.greenhouse.x, FARM.greenhouse.z, '#7fb5c4', 3.8, '温室');
    dot(FARM.shippingBin.x, FARM.shippingBin.z, '#8a6a43', 2.8);
    for (const s of [TOWN.grocery, TOWN.tackle, TOWN.tavern, TOWN.blacksmith, TOWN.carpenter]) dot(s.x, s.z, '#c88a55', 4.2, s.name.replace('雾集', '').replace('阿澜', '').replace('巴尔托', '').replace('木语', '').replace('暖灯', ''));
    dot(TOWN.fountain.x, TOWN.fountain.z, '#6fb3cc', 3, '广场');
    dot(MINE_ENTRANCE.x, MINE_ENTRANCE.z - 2, '#55606e', 4, '矿洞');
    dot(SHRINE.x, SHRINE.z, '#8e7ad6', 3, '石龛');
    dot(FOREST_GLADE.x, FOREST_GLADE.z, '#548a60', 3, '林间空地');
    // NPC dots
    for (const n of npcDots) dot(n.x, n.z, n.color, 3.2);
    // Player arrow
    const px = sx(playerX), pz = sz(playerZ);
    ctx.save();
    ctx.translate(px, pz);
    ctx.fillStyle = '#e65a3e';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  private _pathsForMap() {
    return PATHS;
  }

  dispose(): void {
    this.physics.dispose();
    this.scene.remove(this.root);
    this.terrain.dispose();
  }
}


