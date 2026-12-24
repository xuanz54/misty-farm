import type { FishDef, Season, Weather, WaterZone } from '../core/types';

const all: Season[] = [0, 1, 2, 3];
const warm: Season[] = [0, 1, 2];

export const FISH: FishDef[] = [
  {
    id: 'crucian', name: '鲫鱼', icon: '🐟', zones: ['pond', 'river', 'lake'],
    seasons: all, weather: 'any', startHour: 6, endHour: 20, rarity: 'common',
    price: 45, difficulty: 0.25, minDist: 3, weight: 46, sizeMin: 12, sizeMax: 32,
    desc: '池塘里最常见的鱼，熬汤很鲜美。',
  },
  {
    id: 'carp', name: '鲤鱼', icon: '🐠', zones: ['lake', 'river'],
    seasons: warm, weather: 'any', startHour: 6, endHour: 19, rarity: 'common',
    price: 60, difficulty: 0.35, minDist: 4, weight: 38, sizeMin: 30, sizeMax: 78,
    desc: '湖泊里的常客，力气不小。',
  },
  {
    id: 'bass', name: '鲈鱼', icon: '🐟', zones: ['lake', 'river'],
    seasons: warm, weather: 'any', startHour: 6, endHour: 20, rarity: 'uncommon',
    price: 95, difficulty: 0.5, minDist: 4, weight: 28, sizeMin: 25, sizeMax: 58,
    desc: '肉质紧实的河湖掠食者，喜欢在清晨和傍晚觅食。',
  },
  {
    id: 'salmon', name: '鲑鱼', icon: '🐟', zones: ['river', 'sea'],
    seasons: [0, 2], weather: 'any', startHour: 6, endHour: 18, rarity: 'uncommon',
    price: 130, difficulty: 0.6, minDist: 4, weight: 20, sizeMin: 45, sizeMax: 92,
    desc: '逆流而上的洄游鱼，春日与秋日最肥美。',
  },
  {
    id: 'goldfish', name: '金鱼', icon: '🐠', zones: ['pond', 'lake'],
    seasons: warm, weather: ['sunny', 'cloudy'], startHour: 8, endHour: 18, rarity: 'rare',
    price: 160, difficulty: 0.5, minDist: 3, weight: 10, sizeMin: 8, sizeMax: 21,
    desc: '阳光下闪闪发亮的幸运小鱼，小满一直想养一条。',
  },
  {
    id: 'shrimp', name: '河虾', icon: '🦐', zones: ['river', 'pond'],
    seasons: warm, weather: 'any', startHour: 18, endHour: 26, rarity: 'common',
    price: 35, difficulty: 0.3, minDist: 3, weight: 34, sizeMin: 5, sizeMax: 15,
    desc: '夜里才出来活动的透明小虾。',
  },
  {
    id: 'catfish', name: '鲶鱼', icon: '🐡', zones: ['river', 'lake'],
    seasons: [0, 1], weather: ['rain', 'storm', 'cloudy'], startHour: 17, endHour: 26, rarity: 'uncommon',
    price: 140, difficulty: 0.68, minDist: 4, weight: 22, sizeMin: 38, sizeMax: 88,
    desc: '雨天傍晚在河底游荡的大胡子鱼。',
  },
  {
    id: 'trout', name: '鳟鱼', icon: '🐟', zones: ['river', 'lake'],
    seasons: [0, 2, 3], weather: 'any', startHour: 6, endHour: 17, rarity: 'uncommon',
    price: 100, difficulty: 0.55, minDist: 4, weight: 24, sizeMin: 25, sizeMax: 62,
    desc: '喜欢清凉水流的斑点鳟鱼，在微冷的季节也很活跃。',
  },
  {
    id: 'tuna', name: '金枪鱼', icon: '🐟', zones: ['sea'],
    seasons: [1, 2], weather: 'any', startHour: 6, endHour: 19, rarity: 'rare',
    price: 280, difficulty: 0.8, minDist: 5, weight: 10, sizeMin: 80, sizeMax: 185,
    desc: '远海来的强壮泳者，上钩后爆发力惊人。',
  },
  {
    id: 'legend', name: '雾隐灵鲤', icon: '🎏', zones: ['lake'],
    seasons: warm, weather: ['rain', 'storm'], startHour: 19, endHour: 24, rarity: 'legendary',
    price: 2000, difficulty: 0.96, minDist: 6, weight: 1.4, sizeMin: 72, sizeMax: 138,
    desc: '只在雨夜湖心现身的传说之鱼，鳞片泛着金色雾光。',
  },
  {
    id: 'mackerel', name: '鲭鱼', icon: '🐟', zones: ['sea'],
    seasons: all, weather: 'any', startHour: 6, endHour: 20, rarity: 'common',
    price: 55, difficulty: 0.35, minDist: 4, weight: 42, sizeMin: 20, sizeMax: 46,
    desc: '成群结队洄游的海鱼，海滩边很容易钓到。',
  },
  {
    id: 'seabream', name: '海鲷', icon: '🐠', zones: ['sea'],
    seasons: [0, 1], weather: ['sunny', 'cloudy'], startHour: 6, endHour: 18, rarity: 'uncommon',
    price: 120, difficulty: 0.52, minDist: 4, weight: 24, sizeMin: 25, sizeMax: 56,
    desc: '浅海礁石边漂亮的粉红色海鲷。',
  },
  {
    id: 'squid', name: '鱿鱼', icon: '🦑', zones: ['sea'],
    seasons: [1, 2], weather: 'any', startHour: 18, endHour: 26, rarity: 'uncommon',
    price: 110, difficulty: 0.62, minDist: 4, weight: 20, sizeMin: 20, sizeMax: 52,
    desc: '夜晚被码头灯光吸引到岸边的鱿鱼。',
  },
];

export const FISH_MAP: Record<string, FishDef> = Object.fromEntries(FISH.map((f) => [f.id, f]));

export function hourInRange(hour: number, start: number, end: number): boolean {
  if (end > start) return hour >= start && hour < end;
  // Ranges never wrap in our data (night ends at 26) but keep it safe.
  return hour >= start || hour < end;
}

export function fishEligible(fish: FishDef, zone: WaterZone, hour: number, weather: Weather, season: Season): boolean {
  if (!fish.zones.includes(zone)) return false;
  if (!fish.seasons.includes(season)) return false;
  if (fish.weather !== 'any' && !fish.weather.includes(weather)) return false;
  return hourInRange(hour, fish.startHour, fish.endHour);
}

export function eligibleFish(zone: WaterZone, hour: number, weather: Weather, season: Season): FishDef[] {
  return FISH.filter((f) => fishEligible(f, zone, hour, weather, season));
}

export function rarityName(r: FishDef['rarity']): string {
  return { common: '常见', uncommon: '少见', rare: '稀有', legendary: '传说' }[r];
}

export const WATER_ZONE_NAMES: Record<WaterZone, string> = {
  pond: '农场池塘',
  lake: '雾隐湖',
  river: '清涟河',
  sea: '晨雾海',
};
