import type { GameState, SaveMeta, Settings } from '../core/types';
import { deepClone } from '../core/utils';
import { FIELD_INITIAL, tileKey } from '../world/map';

const SAVE_PREFIX = 'mistyfarm_save_v1_';
const SETTINGS_KEY = 'mistyfarm_settings_v1';
export const SLOT_COUNT = 3;

export const DEFAULT_SETTINGS: Settings = {
  master: 0.8,
  music: 0.55,
  ambient: 0.55,
  sfx: 0.75,
  quality: 'high',
  showFps: false,
};

export function newGameState(slot: number, name: string, look: GameState['player']['look']): GameState {
  const inventory: (GameState['inventory'][number])[] = new Array(40).fill(null);
  inventory[0] = { id: 'hoe', count: 1 };
  inventory[1] = { id: 'watering_can', count: 1 };
  inventory[2] = { id: 'pickaxe', count: 1 };
  inventory[3] = { id: 'axe', count: 1 };
  inventory[4] = { id: 'fishing_rod', count: 1 };
  inventory[5] = { id: 'turnip_seeds', count: 8 };
  inventory[6] = { id: 'carrot_seeds', count: 4 };
  inventory[7] = { id: 'potato_seeds', count: 3 };
  inventory[8] = { id: 'hay', count: 8 };
  inventory[9] = { id: 'bread', count: 2 };
  inventory[10] = { id: 'wheat_seeds', count: 6 };
  const npcs: GameState['npcs'] = {};
  for (const id of ['elin', 'barto', 'marlene', 'alan', 'luna', 'xiaoman', 'qinghe', 'haifeng']) {
    npcs[id] = { affection: 0, talkedToday: false, giftedToday: false, questDone: false };
  }
  const now = Date.now();
  return {
    version: 1,
    slot,
    createdAt: now,
    updatedAt: now,
    playSeconds: 0,
    player: { name: name.trim() || '雾隐旅人', look: { ...look }, x: -67.5, z: 4.4, facing: Math.PI * 0.75 },
    gold: 500,
    energy: 120,
    maxEnergy: 120,
    year: 1,
    season: 0,
    day: 1,
    time: 6 * 60,
    weather: 'sunny',
    inventory,
    selected: 0,
    canWater: 20,
    toolTiers: { hoe: 0, can: 0, pickaxe: 0, axe: 0, rod: 0 },
    tiles: {},
    animals: [],
    npcs,
    activeCommissions: [],
    completedCommissions: [],
    placed: [],
    claimedGoals: [],
    trees: {},
    debrisCleared: [],
    takenToday: {},
    flags: { greenhouse: false, houseLevel: 1, farmExpansion: false, secretShrine: false },
    buffs: [],
    stats: {
      tilled: 0, harvested: 0, fishCaught: 0, fishSpecies: 0, oresMined: 0, animalsBought: 0,
      itemsCrafted: 0, totalEarned: 0, npcHearts: 0, daysPlayed: 0, cropsPlanted: 0, giftsGiven: 0,
    },
    dailyEarnings: 0,
    totalDays: 0,
    fishRecord: {},
  };
}

function migrate(state: GameState): GameState {
  // Merge with a fresh state so older saves never crash when fields are added.
  const base = newGameState(state.slot ?? 0, state.player?.name ?? '雾隐旅人', state.player?.look ?? { skin: 0, hair: 0, hairStyle: 0, shirt: 0, pants: 0, hat: 0 });
  const merged: GameState = { ...base, ...state };
  merged.player = { ...base.player, ...(state.player ?? {}) };
  merged.flags = { ...base.flags, ...(state.flags ?? {}) };
  merged.toolTiers = { ...base.toolTiers, ...(state.toolTiers ?? {}) };
  merged.stats = { ...base.stats, ...(state.stats ?? {}) };
  merged.npcs = { ...base.npcs, ...(state.npcs ?? {}) };
  merged.claimedGoals = state.claimedGoals ?? [];
  merged.completedCommissions = state.completedCommissions ?? [];
  merged.activeCommissions = state.activeCommissions ?? [];
  merged.takenToday = state.takenToday ?? {};
  merged.fishRecord = state.fishRecord ?? {};
  merged.buffs = state.buffs ?? [];
  merged.inventory = state.inventory?.length ? state.inventory.slice(0, 40) : base.inventory;
  while (merged.inventory.length < 40) merged.inventory.push(null);
  return merged;
}

export class SaveManager {
  static listSaves(): (SaveMeta | null)[] {
    const out: (SaveMeta | null)[] = [];
    for (let i = 0; i < SLOT_COUNT; i++) {
      const raw = localStorage.getItem(SAVE_PREFIX + i);
      if (!raw) {
        out.push(null);
        continue;
      }
      try {
        const state = JSON.parse(raw) as GameState;
        out.push({
          slot: i,
          name: state.player?.name ?? '雾隐旅人',
          day: state.day,
          season: state.season,
          year: state.year,
          gold: state.gold,
          updatedAt: state.updatedAt,
          playSeconds: state.playSeconds,
        });
      } catch {
        out.push(null);
      }
    }
    return out;
  }

  static save(state: GameState): boolean {
    try {
      state.updatedAt = Date.now();
      localStorage.setItem(SAVE_PREFIX + state.slot, JSON.stringify(state));
      const meta: SaveMeta = {
        slot: state.slot, name: state.player.name, day: state.day, season: state.season, year: state.year,
        gold: state.gold, updatedAt: state.updatedAt, playSeconds: state.playSeconds,
      };
      localStorage.setItem(SAVE_PREFIX + state.slot + '_meta', JSON.stringify(meta));
      return true;
    } catch (e) {
      console.warn('Failed to save game', e);
      return false;
    }
  }

  static load(slot: number): GameState | null {
    const raw = localStorage.getItem(SAVE_PREFIX + slot);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as GameState;
      parsed.slot = slot;
      return migrate(parsed);
    } catch (e) {
      console.warn('Failed to load save', e);
      return null;
    }
  }

  static delete(slot: number) {
    localStorage.removeItem(SAVE_PREFIX + slot);
    localStorage.removeItem(SAVE_PREFIX + slot + '_meta');
  }

  static hasAnySave(): boolean {
    return this.listSaves().some((s) => s !== null);
  }

  static latestSlot(): number | null {
    const saves = this.listSaves().filter((s): s is SaveMeta => !!s);
    if (!saves.length) return null;
    saves.sort((a, b) => b.updatedAt - a.updatedAt);
    return saves[0].slot;
  }

  static loadSettings(): Settings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return deepClone(DEFAULT_SETTINGS);
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return deepClone(DEFAULT_SETTINGS);
    }
  }

  static saveSettings(s: Settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  }
}

export function debugStartingFieldInfo(): string {
  return `Field ${FIELD_INITIAL.cMin},${FIELD_INITIAL.rMin} → ${tileKey(FIELD_INITIAL.cMax, FIELD_INITIAL.rMax)}`;
}
