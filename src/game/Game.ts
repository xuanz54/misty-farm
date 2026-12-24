import * as THREE from 'three';
import type {
  ActionName, AnimalType, BuffType, GameState, Interactable, ItemStack, PlaceType, Season, Settings, ToolType, Weather,
} from '../core/types';
import { clamp, angleLerp, dist, uid } from '../core/utils';
import {
  FARM, TOWN, MINE_ENTRANCE, SHRINE, SPOTS, TILE, groundHeight, terrainHeight, waterZoneAt, nearestWaterPoint,
  zoneAt, landDistance, isOnDeck, pathDistance, isInFarm, isFieldTile, worldToTile,
} from '../world/map';
import { World } from '../world/World';
import { Input } from '../engine/Input';
import { audio } from '../engine/Audio';
import { SaveManager } from '../engine/Save';
import { ITEMS, TOOL_NAMES, PLACE_INFO, FOOD_ENERGY } from '../data/items';
import { CROPS, SEED_LIST, SEASONS, WEATHER_INFO, isCropInSeason } from '../data/crops';
import { COOK_RECIPES, CRAFT_RECIPES, SMELT_RECIPES, TOOL_UPGRADE_PATHS, BUILDINGS, DECOR_PRICES, type Ingredient } from '../data/recipes';
import { GOALS } from '../data/goals';
import { ANIMALS } from '../data/animals';
import { NPCS, NPC_MAP } from '../data/npcs';
import {
  addItem, canAdd, removeItem, removeFromSlot, swapSlots, countItem, hasIngredients, consumeIngredients,
  selectedStack, INV_SIZE, HOTBAR_SIZE,
} from './Inventory';
import { FarmingSystem } from './Farming';
import { FishingSystem, type CatchInfo } from './Fishing';
import { MiningSystem } from './Mining';
import { AnimalsSystem } from './Animals';
import { NpcSystem } from './Npcs';
import { createFigure, createToolMesh, toFigureLook, type FigureRig, type ToolMeshRig } from '../world/models/core';
import type { UI } from '../ui/UI';

export interface DaySummary {
  day: number;
  season: number;
  year: number;
  weather: Weather;
  grown: number;
  matured: number;
  withered: number;
  produced: number;
  hungry: number;
  grownUp: number;
  earnings: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number; vy: number; vz: number;
  life: number; max: number;
}

type Surface = 'grass' | 'dirt' | 'stone' | 'sand' | 'wood' | 'cave';

const DAY_START = 6 * 60;
const DAY_END = 26 * 60;

export class Game {
  state: GameState;
  settings: Settings;
  ui: UI;
  audio = audio;
  input: Input;
  world: World;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  farming: FarmingSystem;
  fishing: FishingSystem;
  mining: MiningSystem;
  animals: AnimalsSystem;
  npcs: NpcSystem;

  playerPos = new THREE.Vector3();
  player: { facing: number; rig: FigureRig } & Record<string, unknown>;
  private rig: FigureRig;
  private toolRig: ToolMeshRig | null = null;
  private toolKind: string = '';
  private toolTier = -1;

  private raf = 0;
  private running = false;
  private lastT = 0;
  private sleeping = false;
  private disposed = false;

  // player motion / animation
  private velX = 0;
  private velZ = 0;
  private walkPhase = 0;
  private stepT = 0;
  private actionName: ActionName = 'idle';
  private actionT = 0;
  private actionDur = 0.3;

  // camera
  private camTarget = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private camSnap = true;

  // pointer & placement
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private pointerGround: { x: number; z: number } | null = null;
  private pendingPlace: { type: string; cost: number; isBuilding: boolean; ingredients: Ingredient[] | null } | null = null;
  private placeRot = 0;
  private previewGroup: THREE.Group | null = null;
  private placeValid = false;
  private interact: Interactable | null = null;

  // fx
  private particles: Particle[] = [];
  private partGeo = new THREE.IcosahedronGeometry(0.09, 0);
  private partMats = new Map<string, THREE.MeshBasicMaterial>();

  // timers
  private autosaveT = 0;
  private audioT = 0;
  private lastSceneSig = '';
  private lastPrompt: string | null = null;
  private lastFishingActive = false;

  constructor(canvas: HTMLCanvasElement, state: GameState, settings: Settings, ui: UI) {
    this.state = state;
    this.settings = settings;
    this.ui = ui;
    const q = settings.quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q !== 'low', powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = q !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 520);
    this.input = new Input(canvas);
    this.world = new World(this.scene, q);
    this.farming = new FarmingSystem(this);
    this.fishing = new FishingSystem(this);
    this.mining = new MiningSystem(this);
    this.animals = new AnimalsSystem(this);
    this.npcs = new NpcSystem(this);
    // placeholder rig; replaced in init()
    this.rig = createFigure(toFigureLook(state.player.look));
    this.player = { facing: state.player.facing, rig: this.rig };
    window.addEventListener('resize', this.onResize);
  }

  get playerFacing(): number { return this.player.facing; }
  set playerFacing(v: number) { this.player.facing = v; }

  // ── boot ───────────────────────────────────────────────────
  async init(): Promise<void> {
    this.ensureDefaults(this.state);
    await this.world.init(this.state);
    this.rig.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = true;
    });
    this.rig.root.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    this.bindPlayerModel();
    this.placePlayerAt(this.state.player.x, this.state.player.z, this.state.player.facing);
    this.world.setMine(false, 0);
    this.farming.init();
    this.mining.rebuild(this.state);
    this.animals.init();
    this.npcs.init(this.state);
    this.refreshCamera(1, true);
    this.updateHeldTool(true);
    SaveManager.save(this.state);
    this.running = true;
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private bindPlayerModel(): void {
    this.scene.add(this.rig.root);
  }

  /** Add the starter farm chest and two chickens to brand new saves. */
  private ensureDefaults(s: GameState): void {
    if (!s.placed.some((p) => p.uid === 'farm_chest')) {
      const storage: (ItemStack | null)[] = new Array(20).fill(null);
      storage[0] = { id: 'wood', count: 6 };
      storage[1] = { id: 'stone', count: 4 };
      s.placed.push({ uid: 'farm_chest', type: 'chest', x: FARM.chest.x, z: FARM.chest.z, rot: -0.35, storage });
    }
    const fresh = s.totalDays === 0 && s.stats.animalsBought === 0 && s.animals.length === 0 && s.stats.tilled === 0
      && s.gold === 500 && s.inventory[0]?.id === 'hoe' && s.inventory[1]?.id === 'watering_can';
    if (fresh) {
      const pen = FARM.penCoop;
      s.animals.push(
        { id: uid('animal'), type: 'chicken', name: '咕咕', age: 3, fedToday: false, pettedToday: false, affection: 22, produceReady: true, x: pen.x - 1.2, z: pen.z + 0.7, home: 'coop' },
        { id: uid('animal'), type: 'chicken', name: '团团', age: 3, fedToday: false, pettedToday: false, affection: 16, produceReady: true, x: pen.x + 1.1, z: pen.z - 0.8, home: 'coop' },
      );
    }
    for (const def of NPCS) {
      if (!s.npcs[def.id]) s.npcs[def.id] = { affection: 0, talkedToday: false, giftedToday: false, questDone: false };
    }
    while (s.inventory.length < INV_SIZE) s.inventory.push(null);
  }

  private placePlayerAt(x: number, z: number, facing: number): void {
    this.playerPos.set(x, groundHeight(x, z), z);
    this.player.facing = facing;
    this.velX = 0; this.velZ = 0;
    this.camSnap = true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.removePreview();
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];
    this.world.dispose();
    this.rig.root.removeFromParent();
    this.renderer.dispose();
  }

  onResize = (): void => {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    const q = this.settings.quality;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1));
  };

  applySettings(): void {
    document.body.classList.toggle('show-fps', this.settings.showFps);
    this.onResize();
    audio.setVolumes(this.settings);
  }

  // ── helpers & economy ──────────────────────────────────────
  toast(text: string, kind: 'info' | 'good' | 'warn' | 'error' | 'item' = 'info'): void {
    this.ui.toast(text, kind);
  }

  get physics() { return this.world.physics; }

  hour(): number {
    return (this.state.time / 60) % 24;
  }

  hasBuff(type: BuffType): boolean {
    return this.state.buffs.some((b) => b.type === type && b.remaining > 0);
  }

  spendEnergy(n: number): boolean {
    const s = this.state;
    if (s.energy <= 0 || s.energy < n) {
      if (s.energy < 1) {
        this.toast('体力耗尽了…吃点东西或回家睡一觉吧', 'warn');
        this.audio.error();
        return false;
      }
    }
    s.energy = Math.max(0, s.energy - n);
    return true;
  }

  playerAction(name: ActionName, duration = 0.35): void {
    this.actionName = name;
    this.actionT = duration;
    this.actionDur = Math.max(0.05, duration);
  }

  burstDust(x: number, z: number, color = '#d8c39a', count = 8): void {
    let mat = this.partMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.partMats.set(color, mat);
    }
    const y0 = this.world.inMine ? 0.3 : groundHeight(x, z) + 0.35;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.partGeo, mat);
      const a = Math.random() * Math.PI * 2;
      const sp = 0.6 + Math.random() * 1.6;
      mesh.position.set(x + (Math.random() - 0.5) * 0.5, y0 + Math.random() * 0.3, z + (Math.random() - 0.5) * 0.5);
      mesh.scale.setScalar(0.6 + Math.random() * 0.7);
      this.scene.add(mesh);
      this.particles.push({
        mesh, vx: Math.cos(a) * sp, vy: 1.6 + Math.random() * 2.4, vz: Math.sin(a) * sp,
        life: 0.55 + Math.random() * 0.3, max: 0.85,
      });
    }
  }

  giveItem(id: string, count = 1, opts?: { x?: number; z?: number; silent?: boolean }): number {
    const s = this.state;
    const def = ITEMS[id];
    const left = addItem(s.inventory, id, count);
    const added = count - left;
    if (added > 0) {
      audio.pickup();
      if (!opts?.silent) this.toast(`${def?.icon ?? '📦'} ${def?.name ?? id} ×${added}`, 'item');
      this.ui.onInventoryChanged();
    }
    if (left > 0) {
      const x = opts?.x ?? this.playerPos.x;
      const z = opts?.z ?? this.playerPos.z;
      const y = this.world.inMine ? 0.3 : groundHeight(x, z) + 0.3;
      this.world.physics.spawnDrop(id, left, x, y, z, 0.35);
      this.toast('背包已满，多出的物品掉在了脚边', 'warn');
    }
    return added;
  }

  addGold(n: number): void {
    if (n <= 0) return;
    this.state.gold += n;
    this.state.dailyEarnings += n;
    this.state.stats.totalEarned += n;
  }

  buyPrice(id: string): number {
    const def = ITEMS[id];
    if (!def) return 0;
    if (def.buy != null) return def.buy;
    if (def.place && DECOR_PRICES[def.place] != null) return Math.round((DECOR_PRICES[def.place] as number) * 2);
    if (def.category === 'food') return Math.round(def.sell * 1.8);
    return Math.round(def.sell * 2);
  }

  sellPrice(id: string, bonus = 1): number {
    const def = ITEMS[id];
    if (!def) return 0;
    return Math.round(def.sell * bonus);
  }

  buyItem(id: string, count = 1): boolean {
    const s = this.state;
    const def = ITEMS[id];
    if (!def) return false;
    const price = this.buyPrice(id) * count;
    if (s.gold < price) {
      this.toast(`金币不足，还差 ${price - s.gold} 金币`, 'warn');
      audio.error();
      return false;
    }
    if (!canAdd(s.inventory, id, count)) {
      this.toast('背包空间不足', 'warn');
      audio.error();
      return false;
    }
    s.gold -= price;
    addItem(s.inventory, id, count);
    audio.purchase();
    this.toast(`购买了 ${def.name} ×${count}（-${price} 金币）`, 'good');
    this.ui.refresh();
    return true;
  }

  sellSlot(index: number, bonus = 1): number {
    const s = this.state;
    const stk = s.inventory[index];
    if (!stk) return 0;
    const def = ITEMS[stk.id];
    if (!def || def.sell <= 0 || def.category === 'tool') {
      this.toast('这件物品无法出售', 'info');
      audio.error();
      return 0;
    }
    const total = this.sellPrice(stk.id, bonus) * stk.count;
    const name = def.name;
    const n = stk.count;
    s.inventory[index] = null;
    this.addGold(total);
    audio.coin();
    this.toast(`卖出 ${name} ×${n}，获得 ${total} 金币`, 'good');
    this.ui.refresh();
    return total;
  }

  sellAll(bonus = 1, filter?: (def: (typeof ITEMS)[string]) => boolean): number {
    const s = this.state;
    let total = 0, kinds = 0, items = 0;
    for (let i = 0; i < s.inventory.length; i++) {
      const stk = s.inventory[i];
      if (!stk) continue;
      const def = ITEMS[stk.id];
      if (!def || def.sell <= 0 || def.category === 'tool') continue;
      if (filter && !filter(def)) continue;
      total += this.sellPrice(stk.id, bonus) * stk.count;
      items += stk.count;
      kinds++;
      s.inventory[i] = null;
    }
    if (total <= 0) {
      this.toast('没有可以出售的物品', 'info');
      return 0;
    }
    this.addGold(total);
    audio.coin();
    this.toast(`卖出 ${kinds} 种共 ${items} 件物品，获得 ${total} 金币`, 'good');
    this.ui.refresh();
    return total;
  }

  swapInv(a: number, b: number): void {
    if (a === b) return;
    swapSlots(this.state.inventory, a, this.state.inventory, b);
    audio.uiClick();
    this.updateHeldTool(true);
    this.ui.refresh();
  }

  selectHotbar(i: number): void {
    if (i < 0 || i >= HOTBAR_SIZE) return;
    if (this.state.selected !== i) {
      this.state.selected = i;
      this.fishing.cancel();
      this.updateHeldTool(true);
    }
  }

  eatFromSlot(index: number): boolean {
    const s = this.state;
    const stk = s.inventory[index];
    if (!stk) return false;
    const def = ITEMS[stk.id];
    if (!def) return false;
    const energy = def.energy ?? FOOD_ENERGY[stk.id];
    const edible = def.edible || energy != null;
    if (!edible) {
      this.toast(`${def.name} 不能直接吃`, 'info');
      return false;
    }
    if (s.energy >= s.maxEnergy && !def.buff) {
      this.toast('现在还不饿，体力已经满了', 'info');
      return false;
    }
    removeFromSlot(s.inventory, index, 1);
    const gain = energy ?? 30;
    const beforeEnergy = s.energy;
    s.energy = Math.min(s.maxEnergy, s.energy + gain);
    const restored = Math.round(s.energy - beforeEnergy);
    if (def.buff) {
      s.buffs = s.buffs.filter((b) => b.type !== def.buff!.type);
      s.buffs.push({ type: def.buff.type, mult: def.buff.mult, remaining: def.buff.duration });
    }
    audio.eat();
    const healTxt = restored > 0 ? `恢复 ${restored} 体力` : '体力已满';
    this.toast(`😋 吃下 ${def.name}，${healTxt}${def.buff ? '，并获得临时增益' : ''}`, 'good');
    this.ui.refresh();
    return true;
  }

  // ── crafting & cooking ─────────────────────────────────────
  private grantCrafted(id: string, count: number, verb: string): boolean {
    const def = ITEMS[id];
    if (!def) return false;
    if (!canAdd(this.state.inventory, id, count)) {
      this.toast('背包空间不足', 'warn');
      audio.error();
      return false;
    }
    addItem(this.state.inventory, id, count);
    this.state.stats.itemsCrafted++;
    audio.craft();
    this.toast(`${verb} ${def.name} ×${count}`, 'good');
    this.ui.onInventoryChanged();
    return true;
  }

  craftRecipe(recipeId: string): boolean {
    const s = this.state;
    const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    if (!hasIngredients(s.inventory, recipe.ingredients)) {
      this.toast('材料不足，看看还需要什么', 'warn');
      audio.error();
      return false;
    }
    if (recipe.upgrade) {
      const tool = recipe.upgrade.tool;
      const cur = s.toolTiers[tool] ?? 0;
      if (cur >= 2 || cur + 1 !== recipe.upgrade.tier) {
        this.toast(cur >= 2 ? '这件工具已经是最高等级了' : '需要先升级到上一级工具', 'info');
        audio.error();
        this.ui.refresh();
        return false;
      }
      if (!consumeIngredients(s.inventory, recipe.ingredients)) return false;
      s.toolTiers[tool] = recipe.upgrade.tier;
      s.stats.itemsCrafted++;
      if (tool === 'can') s.canWater = 40;
      audio.craft();
      audio.purchase();
      this.toast(`⚒️ 工具升级成功：${TOOL_NAMES[tool][recipe.upgrade.tier]}`, 'good');
      this.updateHeldTool(true);
      this.ui.refresh();
      return true;
    }
    if (!recipe.output) return false;
    if (!consumeIngredients(s.inventory, recipe.ingredients)) return false;
    const ok = this.grantCrafted(recipe.output, recipe.outputCount ?? 1, '制作了');
    if (!ok) {
      // refund
      for (const ing of recipe.ingredients) this.refundIngredient(ing);
    }
    this.ui.refresh();
    return ok;
  }

  private refundIngredient(ing: Ingredient): void {
    if (ing.item) { addItem(this.state.inventory, ing.item, ing.count); return; }
    // category ingredients are not used by recipes today; nothing to refund
  }

  cookRecipe(recipeId: string): boolean {
    const r = COOK_RECIPES.find((x) => x.id === recipeId);
    if (!r) return false;
    if (!hasIngredients(this.state.inventory, r.ingredients)) {
      this.toast('食材不足，还不能做这道料理', 'warn');
      audio.error();
      return false;
    }
    if (!canAdd(this.state.inventory, r.output, 1)) {
      this.toast('背包空间不足', 'warn');
      audio.error();
      return false;
    }
    if (!consumeIngredients(this.state.inventory, r.ingredients)) return false;
    const ok = this.grantCrafted(r.output, 1, '做好了');
    this.ui.refresh();
    return ok;
  }

  smeltRecipe(recipeId: string): boolean {
    const r = SMELT_RECIPES.find((x) => x.id === recipeId);
    if (!r) return false;
    if (!hasIngredients(this.state.inventory, r.ingredients)) {
      this.toast('熔炼材料不足（矿石 + 木材）', 'warn');
      audio.error();
      return false;
    }
    if (!canAdd(this.state.inventory, r.output, r.outputCount)) {
      this.toast('背包空间不足', 'warn');
      audio.error();
      return false;
    }
    if (!consumeIngredients(this.state.inventory, r.ingredients)) return false;
    addItem(this.state.inventory, r.output, r.outputCount);
    this.state.stats.itemsCrafted++;
    audio.smelt();
    this.toast(`🔥 熔炼出 ${ITEMS[r.output]?.name ?? r.output} ×${r.outputCount}`, 'good');
    this.ui.refresh();
    return true;
  }

  upgradeToolGold(tool: ToolType): boolean {
    const s = this.state;
    const tier = s.toolTiers[tool] ?? 0;
    const path = TOOL_UPGRADE_PATHS[tool];
    const next = path[tier];
    if (!next) {
      this.toast('这件工具已经升到最高级了', 'info');
      return false;
    }
    if (s.gold < next.price) {
      this.toast(`金币不足，还需要 ${next.price - s.gold} 金币`, 'warn');
      audio.error();
      return false;
    }
    if (!hasIngredients(s.inventory, next.ingredients)) {
      this.toast('打造材料不足，先看看还需要哪些材料', 'warn');
      audio.error();
      this.ui.refresh();
      return false;
    }
    if (!consumeIngredients(s.inventory, next.ingredients)) return false;
    s.gold -= next.price;
    s.toolTiers[tool] = tier + 1;
    s.stats.itemsCrafted++;
    if (tool === 'can') s.canWater = 40;
    audio.craft();
    audio.purchase();
    this.toast(`⚒️ 铁匠为你打造了「${next.name}」！`, 'good');
    this.updateHeldTool(true);
    this.ui.refresh();
    return true;
  }

  // ── buildings, decor & placement ───────────────────────────
  buildingCount(def: (typeof BUILDINGS)[number]): number {
    const s = this.state;
    if (def.kind === 'place' && def.placeType) return s.placed.filter((p) => p.type === def.placeType).length;
    if (def.flag === 'houseLevel') return s.flags.houseLevel;
    if (def.flag === 'farmExpansion') return s.flags.farmExpansion ? 1 : 0;
    if (def.flag === 'greenhouse') return s.flags.greenhouse ? 1 : 0;
    return 0;
  }

  buildingState(id: string): 'available' | 'maxed' | 'locked' {
    const def = BUILDINGS.find((b) => b.id === id);
    if (!def) return 'locked';
    const count = this.buildingCount(def);
    if (def.flag === 'houseLevel') return count >= (def.max ?? 2) ? 'maxed' : 'available';
    if (def.kind === 'place') return count >= (def.max ?? 1) ? 'maxed' : 'available';
    return count >= (def.max ?? 1) ? 'maxed' : 'available';
  }

  buyBuilding(id: string): boolean {
    const s = this.state;
    const def = BUILDINGS.find((b) => b.id === id);
    if (!def) return false;
    if (this.buildingState(id) === 'maxed') {
      this.toast('这项建设已经完成了', 'info');
      return false;
    }
    if (!hasIngredients(s.inventory, def.ingredients)) {
      this.toast('建造材料不足', 'warn');
      audio.error();
      return false;
    }
    if (s.gold < def.price) {
      this.toast(`金币不足，还差 ${def.price - s.gold} 金币`, 'warn');
      audio.error();
      return false;
    }
    if (def.kind === 'place' && def.placeType) {
      // Pay the gold up front, but only consume building materials once the placement is confirmed.
      s.gold -= def.price;
      audio.purchase();
      this.ui.closeModal();
      this.startPlacement(def.placeType, def.price, true, def.ingredients.map((ing) => ({ ...ing })));
      return true;
    }
    if (!consumeIngredients(s.inventory, def.ingredients)) return false;
    s.gold -= def.price;
    let done = false;
    if (def.flag === 'farmExpansion') {
      s.flags.farmExpansion = true;
      this.farming.onExpand();
      this.toast('🌾 农田扩建完成！可耕种范围扩大到 16×16，新的荒地也已清理出杂物', 'good');
      done = true;
    } else if (def.flag === 'greenhouse') {
      s.flags.greenhouse = true;
      this.world.applyFlags(s);
      this.toast('🏛️ 温室修复完成！现在所有作物都不再受季节限制', 'good');
      done = true;
    } else if (def.flag === 'houseLevel') {
      s.flags.houseLevel = Math.min(def.max ?? 2, s.flags.houseLevel + 1);
      this.world.applyFlags(s);
      s.maxEnergy = 120 + (s.flags.houseLevel - 1) * 20;
      s.energy = s.maxEnergy;
      this.toast(`🏡 住宅扩建到 Lv${s.flags.houseLevel}！最大体力提升到 ${s.maxEnergy}`, 'good');
      done = true;
    }
    if (done) {
      s.stats.itemsCrafted++;
      audio.craft();
      audio.purchase();
      this.ui.refresh();
    }
    return done;
  }

  buyDecor(type: PlaceType): boolean {
    const price = DECOR_PRICES[type];
    if (price == null) return false;
    if (this.state.gold < price) {
      this.toast(`金币不足，还差 ${price - this.state.gold} 金币`, 'warn');
      audio.error();
      return false;
    }
    this.state.gold -= price;
    audio.purchase();
    this.ui.closeModal();
    this.startPlacement(type, price, false, null);
    return true;
  }

  startPlacement(type: string, cost: number, isBuilding: boolean, ingredients: Ingredient[] | null = null): void {
    this.removePreview();
    this.pendingPlace = { type, cost, isBuilding, ingredients };
    this.placeRot = 0;
    this.previewGroup = this.createPreviewMesh(type);
    if (this.previewGroup) this.scene.add(this.previewGroup);
    if (!this.placeRing) {
      this.placeRing = new THREE.Mesh(
        new THREE.RingGeometry(0.98, 1.22, 40),
        new THREE.MeshBasicMaterial({ color: '#8fd06a', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }),
      );
      this.placeRing.rotation.x = -Math.PI / 2;
      this.placeRing.renderOrder = 4;
    }
    this.placeRing.visible = true;
    if (!this.placeRing.parent) this.scene.add(this.placeRing);
    this.toast('移动鼠标选址：左键 / E 确认，右键 / ESC 取消，R 旋转', 'info');
  }

  private createPreviewMesh(type: string): THREE.Group | null {
    // Lazy import-free creation via world model factories already used for real placement
    const g = new THREE.Group();
    let inner: THREE.Object3D;
    if (type === 'coop' || type === 'barn') {
      inner = createBuildingPreview(type);
    } else {
      const base = createPlaceableModel(type as PlaceType);
      if (!base) return null;
      inner = base;
    }
    g.add(inner);
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = false;
        m.receiveShadow = false;
        (m as THREE.Mesh).userData.__preview = true;
        if (Array.isArray(m.material)) {
          m.material = m.material.map((mm) => { const c = mm.clone(); c.transparent = true; c.opacity = 0.62; c.depthWrite = false; return c; });
        } else if (m.material) {
          const c = (m.material as THREE.MeshStandardMaterial).clone();
          c.transparent = true; c.opacity = 0.62; c.depthWrite = false;
          m.material = c;
        }
      }
    });
    return g;
  }

  private removePreview(): void {
    if (this.placeRing) this.placeRing.visible = false;
    this.ui.setBuildHint(null);
    if (this.previewGroup) {
      this.previewGroup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material?.dispose();
        }
      });
      this.previewGroup.removeFromParent();
      this.previewGroup = null;
    }
  }

  cancelPlacement(refund = true): void {
    if (!this.pendingPlace) return;
    const p = this.pendingPlace;
    if (refund && p.cost > 0) {
      this.state.gold += p.cost;
      this.toast(p.ingredients ? `取消放置，已退还 ${p.cost} 金币（材料未消耗）` : `取消放置，已退还 ${p.cost} 金币`, 'info');
    }
    this.pendingPlace = null;
    this.removePreview();
    audio.uiClose();
  }

  private validPlacement(x: number, z: number, type: string): boolean {
    const s = this.state;
    if (this.world.inMine) return false;
    if (this.world.isBlocked(x, z, 0.55, true)) return false;
    if (this.farming.tileAtWorld(x, z)) return false;
    if (landDistance(x, z) < 1.2) return false;
    if (Math.hypot(x - this.playerPos.x, z - this.playerPos.z) > 10) return false;
    if (Math.hypot(x - this.playerPos.x, z - this.playerPos.z) < 1.2) return false;
    // Keep clear of interactable landmarks
    const near = (px: number, pz: number, r: number) => Math.hypot(x - px, z - pz) < r;
    if (near(FARM.houseDoor.x, FARM.houseDoor.z, 2.2) || near(FARM.well.x, FARM.well.z, 1.8)
      || near(FARM.mailbox.x, FARM.mailbox.z, 1.4) || near(FARM.shippingBin.x, FARM.shippingBin.z, 2.0)
      || near(FARM.coopDoor.x, FARM.coopDoor.z, 2.2) || near(FARM.barnDoor.x, FARM.barnDoor.z, 2.2)
      || near(MINE_ENTRANCE.x, MINE_ENTRANCE.z, 4.5) || near(SHRINE.x, SHRINE.z, 3.0)) return false;
    for (const f of this.world.forages) if (Math.hypot(x - f.x, z - f.z) < 1.2) return false;
    for (const fr of this.world.fruits) if (Math.hypot(x - fr.x, z - fr.z) < 1.2) return false;
    if (type === 'coop' || type === 'barn') {
      if (!isInFarm(x, z, 6)) return false;
      const r = type === 'coop' ? 3.4 : 4.4;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (landDistance(px, pz) < 1.0 || this.world.isBlocked(px, pz, 0.3, false) || this.farming.tileAtWorld(px, pz)) return false;
      }
    }
    void s;
    return true;
  }

  private confirmPlacement(): void {
    const p = this.pendingPlace;
    const g = this.pointerGround;
    if (!p || !g) return;
    if (!this.placeValid) {
      this.toast('这里不能放置，换个位置试试', 'warn');
      audio.error();
      return;
    }
    const s = this.state;
    if (p.ingredients) {
      if (!consumeIngredients(s.inventory, p.ingredients)) {
        this.toast('建造材料不足，已取消放置并退还金币', 'warn');
        audio.error();
        this.cancelPlacement(true);
        this.ui.refresh();
        return;
      }
    }
    const x = Math.round(g.x * 10) / 10, z = Math.round(g.z * 10) / 10;
    const rot = this.placeRot;
    if (p.type === 'coop' || p.type === 'barn') {
      const obj = { uid: uid('bld'), type: p.type as 'coop' | 'barn', x, z, rot };
      s.placed.push(obj);
      this.world.applyFlags(s);
      audio.craft();
      this.toast(p.type === 'coop' ? '🐔 新鸡舍建好了！可以多养 3 只鸡鸭' : '🐄 新畜棚建好了！可以多养 3 头牲畜', 'good');
    } else {
      const type = p.type as PlaceType;
      const obj: GameState['placed'][number] = { uid: uid('pl'), type, x, z, rot };
      if (type === 'chest') obj.storage = new Array(20).fill(null);
      if (type === 'beehive') obj.honeyDay = s.totalDays;
      s.placed.push(obj);
      this.world.addPlacedModel({ uid: obj.uid, type: obj.type, x, z, rot });
      this.world.applyFlags(s);
      audio.plant();
      this.toast(`${PLACE_INFO[type]?.name ?? '装饰'} 已放置在农场`, 'good');
    }
    this.pendingPlace = null;
    this.removePreview();
    audio.uiOpen();
    this.ui.refresh();
  }

  // ── main loop ──────────────────────────────────────────────
  private loop = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.0001, (now - this.lastT) / 1000));
    this.lastT = now;
    try {
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
    } catch (err) {
      console.error('Game frame error', err);
    }
    this.input.endFrame();
  };

  private update(dt: number): void {
    const s = this.state;
    const paused = this.ui.isPaused() || this.sleeping;
    this.pointerGround = this.pointerWorld();
    this.handleInput(paused);
    const hour = this.hour();
    if (!paused) {
      s.playSeconds += dt;
      s.time += dt / 0.22;
      if (s.time >= DAY_END) this.forceSleep();
      if (s.buffs.length) {
        for (const b of s.buffs) b.remaining -= dt;
        s.buffs = s.buffs.filter((b) => b.remaining > 0);
      }
      if (!this.sleeping) {
        this.updateFishingInput(dt, hour);
        this.updatePlayer(dt);
        this.updateInteraction();
        this.handleWorldClick();
        this.updatePlacement();
      }
    } else {
      this.farming.updateHighlight(null, null, 'none');
      if (this.lastPrompt !== null) { this.lastPrompt = null; this.ui.setPrompt(null); }
    }
    // Ambient + world visuals keep animating even while a panel is open.
    this.world.update(dt, { hour, weather: s.weather, season: s.season, inMine: this.world.inMine, target: this.camTarget });
    this.mining.update(dt);
    if (!paused) {
      this.animals.update(dt, hour);
      this.npcs.update(dt, hour, this.playerPos.x, this.playerPos.z);
    }
    this.world.physics.update(dt, this.playerPos.x, this.playerPos.z, this.playerPos.y, (itemId, count, x, y, z) => this.collectDrop(itemId, count, x, y, z));
    this.updateParticles(dt);
    this.animatePlayer(dt);
    this.refreshCamera(dt, this.camSnap);
    this.camSnap = false;
    if (!paused) {
      this.autosaveT += dt;
      if (this.autosaveT > 75) {
        this.autosaveT = 0;
        this.save();
        this.toast('💾 已自动保存', 'info');
      }
    }
    this.audioT -= dt;
    if (this.audioT <= 0) { this.audioT = 0.3; this.updateAudioScene(hour); }
    audio.update(dt, hour);
    this.ui.updateHud(this);
    this.ui.updateFishing(this.fishing.active ? this.fishing.info() : null);
  }

  private handleInput(paused: boolean): void {
    const inp = this.input;
    const s = this.state;
    const modal = this.ui.modalKind();
    if (inp.wasPressed('Escape')) {
      if (this.pendingPlace) this.cancelPlacement();
      else if (modal) this.ui.closeModal();
      else if (!this.sleeping) this.ui.openModal('pause');
      return;
    }
    if (paused || modal) return;
    if (this.pendingPlace) {
      if (inp.wasPressed('KeyR')) this.placeRot = (this.placeRot + Math.PI / 2) % (Math.PI * 2);
      if (this.pendingPlace && (inp.wasPressed('KeyE') || inp.mouse.leftPressed)) { this.confirmPlacement(); inp.consumeMouse(); return; }
      if (this.pendingPlace && inp.mouse.rightPressed) { this.cancelPlacement(); return; }
      return;
    }
    if (inp.wasPressed('KeyI') || inp.wasPressed('Tab')) { this.ui.openModal('inventory'); return; }
    if (inp.wasPressed('KeyM')) { this.ui.openModal('map'); return; }
    if (inp.wasPressed('KeyJ')) { this.ui.openModal('goals'); return; }
    if (inp.wasPressed('KeyB')) { this.ui.openModal('craft'); return; }
    if (inp.wasPressed('KeyH')) { this.ui.openModal('help'); return; }
    if (this.fishing.phase === 'idle') {
      const digits = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
      for (let i = 0; i < 10; i++) if (inp.wasPressed(digits[i])) { this.selectHotbar(i); break; }
      if (inp.mouse.wheel !== 0) this.selectHotbar((s.selected + (inp.mouse.wheel > 0 ? 1 : -1) + HOTBAR_SIZE) % HOTBAR_SIZE);
      if (inp.mouse.rightPressed || inp.wasPressed('KeyQ')) this.eatFromSlot(s.selected);
    }
  }

  private pointerWorld(): { x: number; z: number } | null {
    const m = this.input.mouse;
    this.ray.setFromCamera(this.ndc.set(m.ndcX, m.ndcY), this.camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction;
    if (Math.abs(d.y) < 1e-5) return null;
    const t = -o.y / d.y;
    if (t <= 0 || !isFinite(t)) return null;
    return { x: o.x + d.x * t, z: o.z + d.z * t };
  }

  private updateFishingInput(dt: number, hour: number): void {
    const inp = this.input;
    const active = this.fishing.phase !== 'idle';
    const sel = selectedStack(this.state);
    const isRod = !!sel && sel.id === 'fishing_rod';
    this.fishing.update(dt, {
      leftDown: inp.mouse.leftDown,
      leftPressed: (active || isRod) ? inp.mouse.leftPressed : false,
      leftReleased: active ? inp.mouse.leftReleased : false,
      ePressed: active ? inp.wasPressed('KeyE') : false,
      spacePressed: active ? inp.wasPressed('Space') : false,
      holdKey: active ? (inp.isDown('Space') || inp.isDown('KeyE') || inp.isDown('KeyF')) : false,
    }, hour);
    if ((active || isRod) && inp.mouse.leftPressed) inp.consumeMouse();
  }

  private canStand(x: number, z: number): boolean {
    const r = 0.34;
    if (this.world.isBlocked(x, z, r)) return false;
    if (this.world.inMine) {
      if (this.mining.blockedAt(x, z, r)) return false;
      return true;
    }
    if (x > 250) return false;
    return true;
  }

  private updatePlayer(dt: number): void {
    const inp = this.input;
    const s = this.state;
    const fishingBusy = this.fishing.phase !== 'idle';
    let mx = 0, mz = 0;
    if (!fishingBusy) {
      if (inp.isDown('KeyW') || inp.isDown('ArrowUp')) mz -= 1;
      if (inp.isDown('KeyS') || inp.isDown('ArrowDown')) mz += 1;
      if (inp.isDown('KeyA') || inp.isDown('ArrowLeft')) mx -= 1;
      if (inp.isDown('KeyD') || inp.isDown('ArrowRight')) mx += 1;
    }
    const len = Math.hypot(mx, mz);
    if (len > 0) { mx /= len; mz /= len; }
    const running = len > 0 && (inp.isDown('ShiftLeft') || inp.isDown('ShiftRight'));
    let speedMult = 1;
    for (const b of s.buffs) if (b.type === 'speed' && b.remaining > 0) speedMult = Math.max(speedMult, b.mult);
    const maxSp = (running ? 8.0 : 4.7) * speedMult;
    const tvx = mx * maxSp, tvz = mz * maxSp;
    const accel = Math.min(1, dt * (len > 0 ? 12 : 16));
    this.velX += (tvx - this.velX) * accel;
    this.velZ += (tvz - this.velZ) * accel;
    if (Math.abs(this.velX) < 0.02) this.velX = 0;
    if (Math.abs(this.velZ) < 0.02) this.velZ = 0;
    const p = this.playerPos;
    let nx = p.x + this.velX * dt;
    let nz = p.z + this.velZ * dt;
    if (this.canStand(nx, p.z)) p.x = nx; else this.velX = 0;
    if (this.canStand(p.x, nz)) p.z = nz; else this.velZ = 0;
    if (len > 0) {
      const target = Math.atan2(mx, mz);
      this.player.facing = angleLerp(this.player.facing, target, Math.min(1, dt * 12));
    }
    p.y = this.world.inMine ? 0 : groundHeight(p.x, p.z);
    // Footsteps
    const sp = Math.hypot(this.velX, this.velZ);
    if (sp > 1.2) {
      this.stepT -= dt * (sp / 4.7);
      if (this.stepT <= 0) {
        this.stepT = running ? 0.26 : 0.34;
        audio.step(this.surfaceAt(p.x, p.z));
      }
    } else {
      this.stepT = Math.min(this.stepT, 0.12);
    }
    // Highlight the pointed field tile
    if (!this.pendingPlace) {
      const g = this.pointerGround;
      const tile = g ? this.farming.tileAtWorld(g.x, g.z) : null;
      if (tile) {
        const d = Math.hypot(g!.x - p.x, g!.z - p.z);
        this.farming.updateHighlight(tile.ix, tile.iz, d <= 3.6 ? 'ok' : 'warn');
      } else {
        this.farming.updateHighlight(null, null, 'none');
      }
    }
  }

  private surfaceAt(x: number, z: number): Surface {
    if (this.world.inMine) return 'cave';
    if (isOnDeck(x, z)) return 'wood';
    const zone = zoneAt(x, z);
    if (zone === 'beach') return 'sand';
    const info = pathDistance(x, z);
    if (info.d <= info.width + 0.15) return info.kind === 'stone' ? 'stone' : 'dirt';
    return 'grass';
  }

  // ── world click: tools, harvest, planting ───────────────────
  private handleWorldClick(): void {
    const inp = this.input;
    if (!inp.mouse.leftPressed || this.fishing.phase !== 'idle' || this.pendingPlace) return;
    if (!inp.mouse.inside) return;
    this.useSelectedAtPointer();
  }

  private useSelectedAtPointer(): void {
    const s = this.state;
    const g = this.pointerGround;
    if (!g) return;
    const p = this.playerPos;
    const sel = selectedStack(s);
    const def = sel ? ITEMS[sel.id] : null;
    if (Math.hypot(g.x - p.x, g.z - p.z) > 0.25) this.player.facing = Math.atan2(g.x - p.x, g.z - p.z);
    const tile = this.farming.tileAtWorld(g.x, g.z);
    // Harvesting a mature crop works with any held item.
    if (tile) {
      const ts = s.tiles[tile.key];
      if (ts && ts.cropId && ts.growth >= 0 && this.farming.isMature(tile.ix, tile.iz)) {
        if (Math.hypot(g.x - p.x, g.z - p.z) > 3.5) { this.toast('离作物太远了，走近一点再收获', 'info'); return; }
        this.farming.harvest(tile.ix, tile.iz);
        return;
      }
    }
    if (!def) return;
    if (def.tool) {
      const tool = def.tool;
      if (tool === 'rod') return;
      if (this.world.inMine) {
        if (tool !== 'pickaxe') { this.toast('矿洞里需要用十字镐敲碎矿石', 'info'); return; }
        const near = this.mining.nodeNear(p.x, p.z, g.x, g.z, 2.9);
        if (!near.node) return;
        if (near.far) { this.toast('离矿石太远了，靠近一点再挥镐', 'info'); return; }
        if (this.actionT > 0.14) return;
        this.mining.swing(near.node, s);
        return;
      }
      if (tile) {
        const d = Math.hypot(g.x - p.x, g.z - p.z);
        if (d > 3.7) { this.toast('太远了，走近一点再使用工具', 'info'); return; }
        const deb = this.farming.tryDebris(g.x, g.z, tool);
        if (deb === 'wrong') {
          this.toast('工具不对：杂草用锄头、石块用十字镐、枯枝用斧头', 'warn');
          audio.error();
          return;
        }
        if (deb === true) {
          this.playerAction(tool === 'hoe' ? 'hoe' : tool === 'axe' ? 'swing' : 'pick', 0.36);
          return;
        }
        if (tool === 'hoe') { this.farming.till(tile.ix, tile.iz); return; }
        if (tool === 'can') { this.farming.water(tile.ix, tile.iz); return; }
        if (tool === 'pickaxe') { this.toast('这里没有需要敲碎的岩石', 'info'); return; }
      }
      if (tool === 'can') {
        if (waterZoneAt(g.x, g.z)) { this.farming.fillCan(); return; }
        if (!tile && Math.hypot(g.x - p.x, g.z - p.z) <= 3.7) this.toast('洒水壶要对准已开垦的土地使用', 'info');
        return;
      }
      if (tool === 'axe') { this.tryChopAt(g.x, g.z); return; }
      return;
    }
    if (def.category === 'seed' && def.seedCrop) {
      if (!tile) { this.toast('种子要种在农舍南侧的田地里（先用锄头开垦）', 'info'); return; }
      if (Math.hypot(g.x - p.x, g.z - p.z) > 3.7) { this.toast('太远了，走近农田再播种', 'info'); return; }
      if (this.farming.plant(tile.ix, tile.iz, sel!.id)) {
        removeFromSlot(s.inventory, s.selected, 1);
        s.stats.cropsPlanted++;
        this.ui.onInventoryChanged();
        this.updateHeldTool(true);
      }
      return;
    }
    if (def.edible) this.toast('右键或按 Q 吃掉手中的食物', 'info');
  }

  private tryChopAt(x: number, z: number): void {
    const s = this.state;
    const p = this.playerPos;
    if (this.actionT > 0.14) return;
    let best: (typeof this.world.trees)[number] | null = null;
    let bd = 1.5;
    for (const t of this.world.trees) {
      if (t.state !== 'alive') continue;
      const d = Math.hypot(t.x - x, t.z - z);
      if (d < bd) { bd = d; best = t; }
    }
    if (!best) return;
    if (!best.choppable) { this.toast('这是景观树，不能砍伐', 'info'); return; }
    if (Math.hypot(best.x - p.x, best.z - p.z) > 3.3) { this.toast('离树太远了，走近一点再砍', 'info'); return; }
    if (!this.spendEnergy(3)) return;
    const tier = s.toolTiers.axe ?? 0;
    const dmg = tier >= 2 ? 2 : tier === 1 ? 1.34 : 1;
    this.player.facing = Math.atan2(best.x - p.x, best.z - p.z);
    const res = this.world.chopTree(best, dmg);
    this.playerAction('swing', 0.42);
    if (!res.hit) return;
    audio.chop();
    this.burstDust(best.x, best.z, '#c69a62', 6);
    if (res.fell) {
      audio.treeFall();
      const wood = 4 + tier;
      const gy = groundHeight(best.x, best.z);
      this.world.physics.spawnDrop('wood', wood, best.x, gy + 0.2, best.z, 0.8);
      s.trees[best.id] = { choppedDay: s.totalDays };
      this.toast(`🪓 大树倒下了！获得木材 ×${wood}`, 'good');
    }
  }

  // ── placement mode ─────────────────────────────────────────
  private updatePlacement(): void {
    const pp = this.pendingPlace;
    if (!pp) return;
    const g = this.pointerGround;
    if (!g || !this.previewGroup) return;
    const x = Math.round(g.x * 20) / 20, z = Math.round(g.z * 20) / 20;
    const y = terrainHeight(x, z);
    this.previewGroup.position.set(x, y, z);
    this.previewGroup.rotation.y = this.placeRot;
    this.placeValid = this.validPlacement(x, z, pp.type);
    if (this.placeRing) {
      this.placeRing.position.set(x, y + 0.08, z);
      (this.placeRing.material as THREE.MeshBasicMaterial).color.set(this.placeValid ? '#8fd06a' : '#e8705f');
    }
    const name = pp.type === 'coop' ? '新鸡舍' : pp.type === 'barn' ? '新畜棚' : (PLACE_INFO[pp.type as PlaceType]?.name ?? '装饰');
    this.ui.setBuildHint(`${this.placeValid ? '✅' : '⛔'} ${name}：${this.placeValid ? '点击左键 / E 确认放置' : '此处不可放置'} · 右键 / ESC 取消 · R 旋转`);
  }

  // ── interactions ───────────────────────────────────────────
  private buildInteractables(): Interactable[] {
    const s = this.state;
    const p = this.playerPos;
    const world = this.world;
    const list: Interactable[] = [];
    const add = (id: string, x: number, z: number, radius: number, label: string, action: () => void, priority = 0) => {
      list.push({ id, x, z, radius, label, action, priority });
    };
    if (world.inMine) {
      const layer = world.mineLayer;
      const exit = this.mining.exitPos(layer);
      add('mine_exit', exit.x, exit.z, 1.9, '乘升降梯离开矿洞', () => this.leaveMine(), 5);
      if (layer < 2) {
        const d = this.mining.descentPos(layer);
        const can = MiningSystem.canEnter(layer + 1, s.toolTiers);
        add('mine_down', d.x, d.z, 1.9, can ? `沿绳梯前往第 ${layer + 2} 层` : `需要${layer === 0 ? '铜镐' : '铁镐'}才能继续向下`, () => {
          if (!MiningSystem.canEnter(layer + 1, s.toolTiers)) { this.toast(MiningSystem.lockHint(layer + 1), 'warn'); audio.error(); return; }
          this.enterMine(layer + 1);
        }, 4);
      }
      return list;
    }
    add('house_door', FARM.houseDoor.x, FARM.houseDoor.z, 2.9, '进入农舍（厨房 · 休息 · 睡觉）', () => this.ui.openModal('home'), 3);
    add('mailbox', FARM.mailbox.x, FARM.mailbox.z, 2.0, '查看邮箱', () => this.ui.openModal('notice', this.mailContent()), 1);
    add('shipping', FARM.shippingBin.x, FARM.shippingBin.z, 2.7, '打开出货箱（出售物品）', () => this.ui.openModal('shop', { shop: 'shipping' }), 1);
    for (const shopDef of [TOWN.grocery, TOWN.tackle, TOWN.tavern, TOWN.blacksmith, TOWN.carpenter]) {
      add(`shop_${shopDef.shop}`, shopDef.door.x, shopDef.door.z, 2.9, `进入${shopDef.name}`, () => this.ui.openModal('shop', { shop: shopDef.shop }), 1);
    }
    const coopCount = this.animals.count('coop', s);
    const coopCap = this.animals.capacity('coop', s);
    add('coop_door', FARM.coopDoor.x, FARM.coopDoor.z, 2.5, `管理鸡舍（${coopCount}/${coopCap}）`, () => this.ui.openModal('animals', { kind: 'coop' }), 2);
    const barnCount = this.animals.count('barn', s);
    const barnCap = this.animals.capacity('barn', s);
    add('barn_door', FARM.barnDoor.x, FARM.barnDoor.z, 2.5, `管理谷仓（${barnCount}/${barnCap}）`, () => this.ui.openModal('animals', { kind: 'barn' }), 2);
    add('greenhouse', FARM.greenhouse.x, FARM.greenhouse.z + 3.9, 3.2, s.flags.greenhouse ? '温室（四季恒温 · 查看）' : '破损的温室（可在木语工坊修复）', () => {
      if (s.flags.greenhouse) this.toast('🌿 温室里暖洋洋的，所有作物在这里都不受季节限制', 'good');
      else { this.toast('温室的玻璃碎了大半…去小镇的木语工坊花钱修复它吧', 'info'); audio.uiClick(); }
    }, 1);
    add('well', FARM.well.x, FARM.well.z, 2.4, '从水井打水（装满洒水壶）', () => this.farming.fillCan(), 1);
    const wpt = nearestWaterPoint(p.x, p.z, 2.8);
    if (wpt) add('water_refill', wpt.x, wpt.z, wpt.d + 0.55, '在水边打水（装满洒水壶）', () => this.farming.fillCan(), -1);
    add('mine_entrance', MINE_ENTRANCE.x, MINE_ENTRANCE.z + 1.6, 3.2, '进入雾隐矿洞', () => this.ui.openModal('mine'), 2);
    add('shrine', SHRINE.x, SHRINE.z, 3.2, '查看古老石龛', () => this.ui.openModal('shrine', this.shrineContent()), 2);
    add('notice_board', 18.6, 13.5, 2.6, '查看小镇公告栏', () => this.ui.openModal('board', this.boardContent()), 2);
    add('fountain', TOWN.fountain.x, TOWN.fountain.z, 3.7, '在喷泉边歇息（+25 体力 · 30 分钟）', () => this.restAtFountain(), 0);
    // Fruit trees
    if (s.season !== 3) {
      for (const f of world.fruits) {
        if (s.takenToday[`fruit_${f.index}`]) continue;
        const kind = f.kind;
        add(`fruit_${f.index}`, f.x, f.z, 2.2, `采摘${kind === 'apple' ? '苹果' : '蜜桃'}`, () => {
          if (s.takenToday[`fruit_${f.index}`]) return;
          s.takenToday[`fruit_${f.index}`] = 1;
          world.refreshFruits(s);
          this.giveItem(kind, 1, { x: f.x, z: f.z, silent: true });
          audio.harvest();
          this.toast(`${kind === 'apple' ? '🍎' : '🍑'} 摘下了新鲜的${kind === 'apple' ? '苹果' : '蜜桃'}`, 'good');
        }, 2);
      }
    }
    // Daily forage
    for (const f of world.forages) {
      if (s.takenToday[f.id] || !f.group.visible) continue;
      const itemId = f.itemId;
      add(`forage_${f.id}`, f.x, f.z, 2.0, `采集${ITEMS[itemId]?.name ?? '野果'}`, () => {
        if (s.takenToday[f.id]) return;
        s.takenToday[f.id] = 1;
        f.group.visible = false;
        audio.harvest();
        this.giveItem(itemId, 1, { x: f.x, z: f.z, silent: true });
        this.toast(`🌿 采集到 ${ITEMS[itemId]?.name ?? itemId}`, 'good');
      }, 2);
    }
    // Placed objects
    for (const obj of s.placed) {
      if (obj.type === 'chest') {
        const uid = obj.uid;
        add(`chest_${uid}`, obj.x, obj.z, 2.1, obj.uid === 'farm_chest' ? '打开农场储物箱' : '打开储物箱', () => this.openChest(uid), 1);
      } else if (obj.type === 'furnace') {
        add(`furnace_${obj.uid}`, obj.x, obj.z, 2.1, '使用熔炉（熔炼金属锭）', () => this.ui.openModal('craft', { tab: 'smelt' }), 1);
      } else if (obj.type === 'workbench') {
        add(`bench_${obj.uid}`, obj.x, obj.z, 2.1, '使用工作台（制作）', () => this.ui.openModal('craft', { tab: 'craft' }), 1);
      } else if (obj.type === 'beehive') {
        const ready = obj.honeyDay != null && s.totalDays - obj.honeyDay >= 3;
        const left = Math.max(0, 3 - (s.totalDays - (obj.honeyDay ?? s.totalDays)));
        add(`hive_${obj.uid}`, obj.x, obj.z, 1.9, ready ? '收取蜂蜜' : `蜂箱酿蜜中（还需 ${left} 天）`, () => {
          if (obj.honeyDay == null || s.totalDays - obj.honeyDay < 3) { this.toast(`蜂箱还在酿蜜，大约还需要 ${left} 天`, 'info'); return; }
          obj.honeyDay = s.totalDays;
          audio.harvest();
          this.giveItem('honey', 1, { x: obj.x, z: obj.z, silent: true });
          this.toast('🍯 收取了一罐香甜的蜂蜜', 'good');
        }, 1);
      } else if (obj.type === 'bench') {
        add(`seat_${obj.uid}`, obj.x, obj.z, 1.9, '在长椅上歇息（+10 体力 · 10 分钟）', () => this.restAtBench(), 0);
      } else if (obj.type === 'coop' || obj.type === 'barn') {
        const dx = obj.x + Math.sin(obj.rot) * 2.8, dz = obj.z + Math.cos(obj.rot) * 2.8;
        const kind = obj.type === 'coop' ? 'coop' : 'barn';
        const cnt = this.animals.count(kind, s), cap = this.animals.capacity(kind, s);
        add(`extra_${obj.uid}`, dx, dz, 2.7, `管理${kind === 'coop' ? '鸡舍' : '畜棚'}（${cnt}/${cap}）`, () => this.ui.openModal('animals', { kind }), 2);
      }
    }
    // NPCs
    for (const v of this.npcs.vis) {
      if (!v.visibleNow || v.commuteT > 0) continue;
      const id = v.def.id;
      const name = v.def.name;
      add(`npc_${id}`, v.x, v.z, 2.7, `与${name}交谈`, () => this.talkTo(id), 3);
    }
    return list;
  }

  private updateInteraction(): void {
    const p = this.playerPos;
    let best: Interactable | null = null;
    let bestScore = 1e9;
    for (const it of this.buildInteractables()) {
      const d = Math.hypot(it.x - p.x, it.z - p.z);
      if (d > it.radius) continue;
      const score = d / it.radius - (it.priority ?? 0) * 0.12;
      if (score < bestScore) { bestScore = score; best = it; }
    }
    this.interact = best;
    const fishingActive = this.fishing.phase !== 'idle';
    const prompt = best && !fishingActive && !this.pendingPlace ? best.label : null;
    if (prompt !== this.lastPrompt) { this.lastPrompt = prompt; this.ui.setPrompt(prompt); }
    if (best && !fishingActive && !this.pendingPlace && this.input.wasPressed('KeyE')) {
      best.action();
    }
  }

  // ── NPC & panel helpers ────────────────────────────────────
  talkTo(npcId: string): void {
    const res = this.npcs.talk(this.state, npcId, this.hour());
    this.ui.openModal('dialogue', { npcId, text: res.text, reaction: null });
  }

  giftNpc(npcId: string, invIndex: number): void {
    const res = this.npcs.gift(this.state, npcId, invIndex);
    if (!res.ok) return;
    const text = this.npcs.talk(this.state, npcId, this.hour()).text;
    this.ui.openModal('dialogue', { npcId, text, reaction: res.reaction, giftLabel: res.label, giftDelta: res.delta });
  }

  acceptQuest(npcId: string): void {
    const c = this.npcs.accept(this.state, npcId);
    if (c) this.toast(`📜 接受了委托「${c.title}」`, 'good');
    this.ui.refresh();
  }

  turnInQuest(npcId: string): void {
    const res = this.npcs.turnIn(this.state, npcId);
    if (res.ok) {
      this.ui.openModal('dialogue', { npcId, text: res.message, reaction: 'quest' });
    } else {
      this.ui.refresh();
    }
  }

  claimGoal(id: string): void {
    const s = this.state;
    const g = GOALS.find((x) => x.id === id);
    if (!g || s.claimedGoals.includes(id)) return;
    if ((s.stats[g.stat] ?? 0) < g.target) {
      this.toast('还没有达成这个目标哦', 'info');
      return;
    }
    s.claimedGoals.push(id);
    this.addGold(g.reward);
    audio.coin();
    this.toast(`🏆 达成目标「${g.title}」，领取奖励 ${g.reward} 金币`, 'good');
    this.ui.refresh();
  }

  openChest(uid: string): void {
    const p = this.state.placed.find((x) => x.uid === uid);
    if (!p) return;
    if (!p.storage) p.storage = new Array(20).fill(null);
    while (p.storage.length < 20) p.storage.push(null);
    this.ui.openModal('chest', { uid });
  }

  chestSwap(uid: string, invIdx: number, chestIdx: number): void {
    const p = this.state.placed.find((x) => x.uid === uid);
    if (!p || !p.storage) return;
    swapSlots(this.state.inventory, invIdx, p.storage, chestIdx);
    audio.uiClick();
    this.updateHeldTool(true);
    this.ui.refresh();
  }

  slotSellValue(index: number, bonus = 1): number {
    const stk = this.state.inventory[index];
    if (!stk) return 0;
    return this.sellPrice(stk.id, bonus) * stk.count;
  }

  // ── notices / shrine / rest ────────────────────────────────
  mailContent(): { title: string; lines: string[] } {
    const s = this.state;
    const season = SEASONS[s.season];
    const w = WEATHER_INFO[s.weather];
    const lines: string[] = [];
    lines.push(`今天是 ${season.full} 第 ${s.day} 天（第 ${s.year} 年），天气：${w.name}。${w.desc}`);
    if (s.day === 1 && s.season === 0 && s.year === 1) {
      lines.push('欢迎来到雾隐农场，新农场主！农舍南侧有一片沉睡的田地，先用锄头清理杂草石块、开垦土地，再播下种子并浇水吧。');
      lines.push('水壶没水了可以去水井或任意水边打水；雨天会替你浇灌整片农田。祝你的农场枝繁叶茂！');
    } else {
      const tips = [
        '杂货铺（雾集杂货铺）出售各种当季种子、干草与面包；阿澜鱼具店收购鱼类价格更高（+15%）。',
        '每天都记得喂干草并抚摸动物，它们开心时产出会更多。蜂箱每 3 天能收取一次蜂蜜。',
        '矿井里可以敲到铜、铁、金矿石与水晶、稀有宝石；靠近矿石点击左键挥镐。',
        '修复温室后，所有作物都不再受季节限制；而洒水器会在清晨自动浇灌四周的土地。',
        '镇上的居民会发布委托，完成可获得金币与好感；送他们喜欢的礼物能更快拉近距离。',
      ];
      lines.push(tips[(s.totalDays + s.day) % tips.length]);
    }
    const active = s.activeCommissions.filter((c) => c.acceptedDay < s.totalDays);
    if (active.length) lines.push(`📜 你还有 ${active.length} 个进行中的委托，别忘了去小镇交付。`);
    if (!s.flags.greenhouse && s.season === 3) lines.push('❄️ 冬季户外无法种植大多数作物，也许可以攒钱去木语工坊修复温室。');
    return { title: '📬 农场邮箱', lines };
  }

  boardContent(): { title: string; lines: string[] } {
    const s = this.state;
    const lines: string[] = [];
    const hour = this.hour();
    lines.push(`【今日公告】${SEASONS[s.season].full} 第 ${s.day} 天 · ${WEATHER_INFO[s.weather].name}`);
    for (const def of NPCS) {
      const st = this.npcs.status(def.id, hour);
      const done = s.completedCommissions.includes(def.quest.id);
      const active = s.activeCommissions.find((c) => c.npcId === def.id);
      const tag = done ? '委托已完成' : active ? '委托进行中' : '有新委托';
      lines.push(`${def.name}（${def.title}）：${st.active ? st.text : st.text} · ${tag}`);
    }
    lines.push('公告栏旁贴着农场主互助会的寄语：「慢慢来，土地会记得你的用心。」');
    return { title: '📋 小镇公告栏', lines };
  }

  shrineContent(): { title: string; lines: string[]; offered: boolean; canOffer: boolean } {
    const s = this.state;
    const offered = s.flags.secretShrine;
    const gifts = ['berry', 'shell', 'mushroom', 'crystal', 'apple', 'peach'];
    const canOffer = gifts.some((g) => countItem(s.inventory, g) > 0);
    const lines: string[] = [];
    if (!offered) {
      lines.push('低语森林深处的古老石龛覆着青苔，石面上刻着模糊的鱼与麦穗纹路。');
      lines.push('石龛轻轻震动着，似乎在等待一份来自农场的供品（野莓 / 海贝 / 蘑菇 / 水晶 / 苹果 / 蜜桃 任意一份）。');
      lines.push('作为回应，它会赐予你一件珍贵的礼物，并记住你的名字。');
    } else {
      lines.push('石龛上的纹路已经亮起温柔的光。森林的低语在你耳边轻轻回荡，祝福着你的农场。');
      lines.push('（你已获得过石龛的馈赠。）');
    }
    return { title: '🗿 古老石龛', lines, offered, canOffer };
  }

  useShrine(): void {
    const s = this.state;
    if (s.flags.secretShrine) {
      if (s.energy >= s.maxEnergy) { this.toast('森林的祝福环绕着你，现在精神很好', 'info'); return; }
      s.energy = Math.min(s.maxEnergy, s.energy + 20);
      audio.gift();
      this.toast('🌿 石龛的微光抚过额头，恢复了 20 点体力', 'good');
      this.ui.refresh();
      return;
    }
    const gifts = ['berry', 'shell', 'mushroom', 'crystal', 'apple', 'peach'];
    const picked = gifts.find((g) => countItem(s.inventory, g) > 0);
    if (!picked) {
      this.toast('需要一份供品：野莓、海贝、蘑菇、水晶、苹果或蜜桃', 'warn');
      audio.error();
      return;
    }
    removeItem(s.inventory, picked, 1);
    s.flags.secretShrine = true;
    audio.gift();
    audio.dayChime();
    this.burstDust(SHRINE.x, SHRINE.z, '#bfe4ff', 18);
    this.giveItem('gem', 1, { x: SHRINE.x, z: SHRINE.z, silent: true });
    this.giveItem('crystal', 2, { x: SHRINE.x, z: SHRINE.z, silent: true });
    s.buffs = s.buffs.filter((b) => b.type !== 'fishing');
    s.buffs.push({ type: 'fishing', mult: 1.3, remaining: 180 });
    this.addGold(120);
    this.toast('✨ 石龛回应了你的供品：获得稀有宝石、水晶 ×2、120 金币与 3 分钟垂钓祝福！', 'good');
    this.ui.openModal('shrine', this.shrineContent());
  }

  restAtFountain(): void {
    const s = this.state;
    if (s.energy >= s.maxEnergy) { this.toast('现在精神满满，不需要歇息', 'info'); return; }
    s.energy = Math.min(s.maxEnergy, s.energy + 25);
    audio.pop();
    this.toast('⛲ 听着喷泉的水声歇了一会儿，体力 +25', 'good');
    this.advanceMinutes(30);
  }

  restAtBench(): void {
    const s = this.state;
    if (s.energy >= s.maxEnergy) { this.toast('现在精神满满，不需要歇息', 'info'); return; }
    s.energy = Math.min(s.maxEnergy, s.energy + 10);
    audio.pop();
    this.toast('🪑 坐在长椅上发了会儿呆，体力 +10', 'good');
    this.advanceMinutes(10);
  }

  advanceMinutes(m: number): void {
    const s = this.state;
    s.time += m;
    if (s.time >= DAY_END && !this.sleeping) this.forceSleep();
  }

  // ── mine travel ────────────────────────────────────────────
  enterMine(layer: number): void {
    if (!MiningSystem.canEnter(layer, this.state.toolTiers)) {
      this.toast(MiningSystem.lockHint(layer), 'warn');
      audio.error();
      return;
    }
    if (this.ui.modalKind()) this.ui.closeModal();
    this.removePreview();
    this.pendingPlace = null;
    this.fishing.cancel();
    this.world.setMine(true, layer);
    const c = this.world.mineCenter(layer);
    this.placePlayerAt(c.x, c.z + 7.0, Math.PI);
    this.mining.syncTaken(this.state);
    this.camSnap = true;
    audio.uiOpen();
    this.toast(`进入矿洞第 ${layer + 1} 层：${this.mining.layerNames[layer]}`, 'info');
  }

  leaveMine(): void {
    if (!this.world.inMine) return;
    this.fishing.cancel();
    this.world.setMine(false, 0);
    this.placePlayerAt(MINE_ENTRANCE.x, MINE_ENTRANCE.z + 4.2, 0);
    this.camSnap = true;
    audio.uiClose();
    this.toast('回到地面，山风清新', 'info');
  }

  // ── fishing / drops ────────────────────────────────────────
  onFishCaught(info: CatchInfo): void {
    this.ui.openModal('fishresult', info);
  }

  private collectDrop(itemId: string, count: number, _x: number, _y: number, _z: number): boolean {
    const s = this.state;
    if (!canAdd(s.inventory, itemId, count)) {
      this.toast('背包已满，无法拾取更多物品', 'warn');
      return false;
    }
    addItem(s.inventory, itemId, count);
    audio.pickup();
    const def = ITEMS[itemId];
    this.toast(`${def?.icon ?? '📦'} ${def?.name ?? itemId} ×${count}`, 'item');
    this.ui.onInventoryChanged();
    return true;
  }

  // ── sleep & daily settlement ───────────────────────────────
  private rollWeather(season: Season): Weather {
    const r = Math.random();
    if (season === 0) return r < 0.46 ? 'sunny' : r < 0.66 ? 'cloudy' : r < 0.93 ? 'rain' : 'storm';
    if (season === 1) return r < 0.48 ? 'sunny' : r < 0.6 ? 'cloudy' : r < 0.74 ? 'rain' : 'storm';
    if (season === 2) return r < 0.4 ? 'sunny' : r < 0.66 ? 'cloudy' : r < 0.92 ? 'rain' : 'storm';
    return r < 0.34 ? 'sunny' : r < 0.58 ? 'cloudy' : 'snow';
  }

  private forceSleep(): void {
    if (this.sleeping) return;
    this.toast('🌙 已经凌晨两点了，你在疲惫中沉沉睡去…', 'warn');
    this.sleep();
  }

  sleep(): void {
    if (this.sleeping) return;
    const s = this.state;
    this.sleeping = true;
    try {
      if (this.ui.modalKind()) this.ui.closeModal();
      if (this.pendingPlace) this.cancelPlacement(true);
      this.fishing.cancel();
      const earnings = s.dailyEarnings;
      // 1. crops grow from yesterday's watered state
      const grow = this.farming.growAll();
      // 2. advance the calendar
      s.day += 1;
      s.totalDays += 1;
      s.stats.daysPlayed += 1;
      let seasonChanged = false;
      if (s.day > 28) {
        s.day = 1;
        s.season = ((s.season + 1) % 4) as Season;
        if (s.season === 0) s.year += 1;
        seasonChanged = true;
      }
      // 3. crops that are out of season wither (unless greenhouse is restored)
      let withered = grow.withered;
      if (!s.flags.greenhouse) {
        for (const k of Object.keys(s.tiles)) {
          const t = s.tiles[k];
          if (t.cropId && t.growth >= 0 && !isCropInSeason(t.cropId, s.season)) { t.growth = -1; withered++; }
        }
      }
      // 4. animals: age, affection, produce
      const anim = this.animals.dailyUpdate(s);
      // 5. fresh weather for the new day
      s.weather = this.rollWeather(s.season);
      // 6. new day's watering: rain/storm waters everything, sprinklers water neighbours
      this.farming.resetWater();
      // 7. world refresh (season palette, forage, fruits, trees, placed models)
      s.takenToday = {};
      for (const def of NPCS) {
        const st = s.npcs[def.id];
        if (st) { st.talkedToday = false; st.giftedToday = false; }
      }
      this.world.respawnTrees(s);
      this.world.applyFlags(s);
      this.world.applyState(s);
      this.world.applyWeatherVisuals(s);
      this.world.refreshFruits(s);
      // 8. reset player & daily state
      s.buffs = [];
      s.energy = s.maxEnergy;
      s.canWater = this.farming.canCapacity(s);
      s.time = DAY_START;
      s.dailyEarnings = 0;
      this.npcs.refreshHearts(s);
      this.world.setMine(false, 0);
      this.placePlayerAt(FARM.houseDoor.x - 0.9, FARM.houseDoor.z + 2.6, 0.25);
      this.velX = 0; this.velZ = 0;
      this.camSnap = true;
      this.autosaveT = 0;
      this.save();
      audio.dayChime();
      const summary: DaySummary = {
        day: s.day, season: s.season, year: s.year, weather: s.weather,
        grown: grow.grown, matured: grow.matured, withered,
        produced: anim.produced, hungry: anim.hungry, grownUp: anim.grownUp,
        earnings,
      };
      if (seasonChanged) this.toast(`🍃 季节更替：${SEASONS[s.season].full}来了！`, 'info');
      this.ui.openModal('daysummary', summary);
    } finally {
      this.sleeping = false;
    }
  }

  // ── particles / animation / camera / audio ─────────────────
  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 9.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const k = clamp(p.life / p.max, 0, 1);
      p.mesh.scale.setScalar(0.25 + k * 0.9);
    }
  }

  private updateHeldTool(force = false): void {
    const s = this.state;
    const stk = selectedStack(s);
    let kind: ToolType | 'seed' | 'food' | 'none' = 'none';
    let tier = 0;
    if (stk) {
      const def = ITEMS[stk.id];
      if (def?.tool) { kind = def.tool; tier = s.toolTiers[def.tool] ?? 0; }
      else if (def?.category === 'seed') kind = 'seed';
      else if (def?.category === 'food' || def?.edible) kind = 'food';
    }
    const key = `${kind}:${tier}`;
    if (!force && key === this.toolKind) return;
    this.toolKind = key;
    this.toolTier = tier;
    this.heldBase = kind;
    if (this.toolRig) {
      this.toolRig.group.removeFromParent();
      this.toolRig = null;
    }
    if (kind === 'none') return;
    const rig = createToolMesh(kind, tier);
    rig.group.position.set(0, 0.34, 0.07);
    rig.group.rotation.set(0.05, 0, 0);
    rig.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; });
    this.rig.toolMount.add(rig.group);
    this.toolRig = rig;
  }

  private animatePlayer(dt: number): void {
    const rig = this.rig;
    const inp = this.input;
    if (!this.ui.isPaused()) this.updateHeldTool(false);
    const speed = Math.hypot(this.velX, this.velZ);
    const moving = speed > 0.35;
    const fishingBusy = this.fishing.phase !== 'idle';
    const running = moving && !fishingBusy && (inp.isDown('ShiftLeft') || inp.isDown('ShiftRight'));
    if (moving) this.walkPhase += dt * (running ? 12 : 8.2) * clamp(speed / (running ? 8 : 4.7), 0.6, 1.3);
    const t = performance.now() * 0.001;
    this.actionT = Math.max(0, this.actionT - dt);
    let legL = 0, legR = 0, armL = 0, armR = 0, armLz = -0.06, armRz = 0.06, torsoX = 0, bodyY = 0, headX = 0, headY = 0;
    if (moving) {
      const sw = Math.sin(this.walkPhase), c = Math.cos(this.walkPhase);
      legL = sw * 0.72; legR = -sw * 0.72;
      armL = -sw * 0.55; armR = sw * 0.48;
      bodyY = Math.abs(c) * 0.05 * (running ? 1.55 : 1);
      torsoX = running ? 0.16 : 0.06;
      headX = -torsoX * 0.45;
    } else {
      bodyY = Math.sin(t * 1.9) * 0.01;
      armL = Math.sin(t * 1.6) * 0.03;
      armR = Math.sin(t * 1.6 + 1) * 0.03;
    }
    if (this.heldBase !== 'none' && !moving && !fishingBusy) armR += -0.16;
    if (fishingBusy) {
      const ph = this.fishing.phase;
      if (ph === 'charging') { armR = 0.32; armL = 0.05; torsoX = -0.06; }
      else if (ph === 'casting') { armR = -1.45; armL = -0.95; torsoX = 0.1; }
      else if (ph === 'minigame') { armR = -1.05 + Math.sin(t * 26) * 0.05; armL = -0.85; torsoX = 0.05; legL = -0.12; legR = 0.14; }
      else { armR = -1.0 + Math.sin(t * 2) * 0.03; armL = -0.62; torsoX = 0.04; }
    } else if (this.actionT > 0 && this.actionName !== 'idle') {
      const p = clamp(1 - this.actionT / this.actionDur, 0, 1);
      switch (this.actionName) {
        case 'hoe':
        case 'swing':
        case 'pick': {
          const wind = clamp(p / 0.42, 0, 1), strike = clamp((p - 0.42) / 0.2, 0, 1), rec = clamp((p - 0.62) / 0.38, 0, 1);
          const a = p < 0.42 ? (-0.2 - wind * 2.2) : p < 0.62 ? (-2.4 + strike * 2.05) : (-0.35 + rec * 0.15);
          armR = a; armL = a * 0.85; armRz = -0.22; armLz = 0.3;
          torsoX = p < 0.42 ? -0.1 * wind : p < 0.62 ? 0.05 + strike * 0.32 : 0.25 * (1 - rec);
          bodyY = p > 0.42 && p < 0.8 ? -0.05 * Math.sin(((p - 0.42) / 0.38) * Math.PI) : 0;
          break;
        }
        case 'water': { const w = Math.sin(p * Math.PI); armR = -1.05 - w * 0.18; armL = -0.5; torsoX = 0.08 + w * 0.1; break; }
        case 'plant': { const w = Math.sin(p * Math.PI); bodyY = -0.2 * w; torsoX = 0.5 * w; armR = -0.9 * w - 0.15; armL = -0.6 * w; legL = 0.25 * w; legR = -0.35 * w; break; }
        case 'pickup': { const w = Math.sin(p * Math.PI); bodyY = -0.28 * w; torsoX = 0.72 * w; armR = -0.55 * w; armL = -0.45 * w; legL = 0.32 * w; legR = -0.42 * w; break; }
        case 'cast': { const w = Math.sin(p * Math.PI); armR = p < 0.45 ? 0.5 * (p / 0.45) : 0.5 - ((p - 0.45) / 0.55) * 2.0; armL = armR * 0.5; torsoX = -0.08 + w * 0.1; break; }
        case 'celebrate': { const hop = Math.abs(Math.sin(p * Math.PI * 2)); bodyY = hop * 0.22; armL = -2.5 + Math.sin(t * 16) * 0.18; armR = -2.5 - Math.sin(t * 16) * 0.18; armLz = 0.35; armRz = -0.35; legL = -0.15 * hop; legR = 0.2 * hop; break; }
        case 'hold':
        case 'reel': { armR = -1.0; armL = -0.62; break; }
        default: break;
      }
    }
    rig.legL.rotation.x = legL;
    rig.legR.rotation.x = legR;
    rig.armL.rotation.x = armL;
    rig.armR.rotation.x = armR;
    rig.armL.rotation.z = armLz;
    rig.armR.rotation.z = armRz;
    rig.torso.rotation.x = torsoX;
    rig.body.position.y = bodyY;
    rig.head.rotation.x = headX;
    rig.head.rotation.y = headY;
    rig.root.position.copy(this.playerPos);
    rig.root.rotation.y = this.player.facing;
  }

  private refreshCamera(dt: number, snap: boolean): void {
    const p = this.playerPos;
    const inMine = this.world.inMine;
    const tx = p.x, ty = p.y + (inMine ? 0.9 : 1.15), tz = p.z;
    const k = snap ? 1 : 1 - Math.exp(-dt * 5.5);
    this.camTarget.x += (tx - this.camTarget.x) * k;
    this.camTarget.y += (ty - this.camTarget.y) * k;
    this.camTarget.z += (tz - this.camTarget.z) * k;
    let cx = this.camTarget.x;
    let cz = this.camTarget.z + (inMine ? 8.6 : 11.4);
    let cy = this.camTarget.y + (inMine ? 10.4 : 13.4);
    if (!inMine) {
      // Lift the camera if a building or tree sits between it and the player.
      if (this.world.isBlocked(cx, cz, 1.1, false)) cy += 3.2;
      const gy = groundHeight(cx, cz);
      cy = Math.max(cy, gy + 2.6);
    }
    const k2 = snap ? 1 : 1 - Math.exp(-dt * 6);
    this.camPos.x += (cx - this.camPos.x) * k2;
    this.camPos.y += (cy - this.camPos.y) * k2;
    this.camPos.z += (cz - this.camPos.z) * k2;
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget.x, this.camTarget.y + 0.45, this.camTarget.z);
  }

  private updateAudioScene(hour: number): void {
    const s = this.state;
    const p = this.playerPos;
    const zone = this.world.inMine ? 'mine' as const : zoneAt(p.x, p.z);
    const nearWater = clamp(1 - Math.max(0, landDistance(p.x, p.z)) / 13 + (isOnDeck(p.x, p.z) ? 0.22 : 0), 0, 1);
    const sig = `${zone}|${s.weather}|${Math.floor(hour)}|${Math.round(nearWater * 4)}|${s.season}`;
    if (sig === this.lastSceneSig) return;
    this.lastSceneSig = sig;
    audio.setScene({ zone, weather: s.weather, hour, nearWater, season: s.season });
  }

  // ── persistence & exit ─────────────────────────────────────
  save(): boolean {
    const s = this.state;
    s.player.x = this.playerPos.x;
    s.player.z = this.playerPos.z;
    s.player.facing = this.player.facing;
    s.updatedAt = Date.now();
    return SaveManager.save(s);
  }

  returnToMenu(): void {
    this.save();
    window.location.reload();
  }

  private placeRing: THREE.Mesh | null = null;
  private heldBase: string = 'none';
}

// Preview buildings reuse the real model factories so what you see is what gets built.
import { createCoop, createBarn } from '../world/models/buildings';
import { createPlaceableModel } from '../world/models/props';
function createBuildingPreview(type: string): THREE.Object3D {
  return type === 'coop' ? createCoop() : createBarn();
}
