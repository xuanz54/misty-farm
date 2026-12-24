import type * as THREE from 'three';

export type Season = 0 | 1 | 2 | 3;
export type Weather = 'sunny' | 'cloudy' | 'rain' | 'storm' | 'snow';
export type ItemCategory =
  | 'tool'
  | 'seed'
  | 'crop'
  | 'fish'
  | 'ore'
  | 'material'
  | 'animal'
  | 'food'
  | 'forage'
  | 'decor';

export interface ItemStack {
  id: string;
  count: number;
}

export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  category: ItemCategory;
  desc: string;
  sell: number;
  buy?: number;
  stack?: number;
  color?: string;
  energy?: number;
  buff?: { type: BuffType; mult: number; duration: number };
  tool?: ToolType;
  seedCrop?: string;
  place?: PlaceType;
  edible?: boolean;
}

export type ToolType = 'hoe' | 'can' | 'pickaxe' | 'axe' | 'rod';
export type BuffType = 'speed' | 'fishing' | 'mining';
export type PlaceType =
  | 'chest'
  | 'fence'
  | 'sprinkler'
  | 'beehive'
  | 'furnace'
  | 'workbench'
  | 'flowerpot'
  | 'lantern'
  | 'scarecrow'
  | 'bench';

export interface CropDef {
  id: string;
  name: string;
  seedId: string;
  icon: string;
  growDays: number;
  seasons: Season[];
  seedPrice: number;
  sellPrice: number;
  yieldMin: number;
  yieldMax: number;
  color: string;
  desc: string;
}

export interface FishDef {
  id: string;
  name: string;
  icon: string;
  zones: WaterZone[];
  seasons: Season[];
  weather: Weather[] | 'any';
  startHour: number;
  endHour: number;
  rarity: 'common' | 'uncommon' | 'rare' | 'legendary';
  price: number;
  difficulty: number;
  minDist: number;
  weight: number;
  sizeMin: number;
  sizeMax: number;
  desc: string;
}

export type WaterZone = 'pond' | 'lake' | 'river' | 'sea';

export type AnimalType = 'chicken' | 'duck' | 'cow' | 'sheep' | 'goat';

export interface AnimalDef {
  type: AnimalType;
  name: string;
  icon: string;
  kind: 'coop' | 'barn';
  price: number;
  adultDays: number;
  product: string;
  productName: string;
  desc: string;
  sound: 'cluck' | 'quack' | 'moo' | 'baa' | 'bleat';
}

export interface AnimalState {
  id: string;
  type: AnimalType;
  name: string;
  age: number;
  fedToday: boolean;
  pettedToday: boolean;
  affection: number;
  produceReady: boolean;
  x: number;
  z: number;
  home: 'coop' | 'barn';
}

export interface TileState {
  tilled: boolean;
  watered: boolean;
  cropId?: string;
  growth: number;
  wateredDays?: number;
}

export interface PlacedObject {
  uid: string;
  type: PlaceType | 'coop' | 'barn';
  x: number;
  z: number;
  rot: number;
  storage?: (ItemStack | null)[];
  honeyDay?: number;
}

export interface Commission {
  id: string;
  npcId: string;
  title: string;
  itemId: string;
  count: number;
  rewardGold: number;
  rewardAffection: number;
  acceptedDay: number;
}

export interface NpcState {
  affection: number;
  talkedToday: boolean;
  giftedToday: boolean;
  questDone: boolean;
}

export interface GoalState {
  id: string;
  title: string;
  desc: string;
  stat: keyof GameStats;
  target: number;
  reward: number;
}

export interface GameStats {
  tilled: number;
  harvested: number;
  fishCaught: number;
  fishSpecies: number;
  oresMined: number;
  animalsBought: number;
  itemsCrafted: number;
  totalEarned: number;
  npcHearts: number;
  daysPlayed: number;
  cropsPlanted: number;
  giftsGiven: number;
}

export interface CharacterLook {
  skin: number;
  hair: number;
  hairStyle: number;
  shirt: number;
  pants: number;
  hat: number;
}

export interface FigureLook {
  skin: string;
  hair: string;
  hairStyle: number;
  shirt: string;
  pants: string;
  hat: 'none' | 'straw' | 'bandana' | 'cap' | 'chef' | 'flower';
  hatColor?: string;
  beard?: boolean;
  glasses?: boolean;
  scale?: number;
}

export interface BuffState {
  type: BuffType;
  mult: number;
  remaining: number;
}

export interface GameState {
  version: number;
  slot: number;
  createdAt: number;
  updatedAt: number;
  playSeconds: number;
  player: {
    name: string;
    look: CharacterLook;
    x: number;
    z: number;
    facing: number;
  };
  gold: number;
  energy: number;
  maxEnergy: number;
  year: number;
  season: Season;
  day: number;
  time: number;
  weather: Weather;
  inventory: (ItemStack | null)[];
  selected: number;
  canWater: number;
  toolTiers: Record<ToolType, number>;
  tiles: Record<string, TileState>;
  animals: AnimalState[];
  npcs: Record<string, NpcState>;
  activeCommissions: Commission[];
  completedCommissions: string[];
  placed: PlacedObject[];
  claimedGoals: string[];
  trees: Record<string, { choppedDay: number }>;
  debrisCleared: string[];
  takenToday: Record<string, number>;
  flags: {
    greenhouse: boolean;
    houseLevel: number;
    farmExpansion: boolean;
    secretShrine: boolean;
  };
  buffs: BuffState[];
  stats: GameStats;
  dailyEarnings: number;
  totalDays: number;
  fishRecord: Record<string, number>;
}

export interface SaveMeta {
  slot: number;
  name: string;
  day: number;
  season: Season;
  year: number;
  gold: number;
  updatedAt: number;
  playSeconds: number;
  preview?: string;
}

export interface Settings {
  master: number;
  music: number;
  ambient: number;
  sfx: number;
  quality: 'low' | 'medium' | 'high';
  showFps: boolean;
}

export interface WorldPoint {
  x: number;
  z: number;
}

export type ActionName =
  | 'idle'
  | 'hoe'
  | 'water'
  | 'swing'
  | 'pick'
  | 'cast'
  | 'hold'
  | 'reel'
  | 'celebrate'
  | 'pickup'
  | 'plant';

export interface Interactable {
  id: string;
  x: number;
  z: number;
  radius: number;
  label: string;
  priority?: number;
  action: () => void;
}

export interface GroundRayHit {
  x: number;
  z: number;
  y: number;
  point: THREE.Vector3;
}
