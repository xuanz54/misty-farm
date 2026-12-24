import type { CropDef, Season } from '../core/types';
import { ITEMS } from './items';

export const SEASONS = [
  { id: 0, name: '春', full: '暖春', icon: '🌸', color: '#8fbf73' },
  { id: 1, name: '夏', full: '盛夏', icon: '☀️', color: '#efbe55' },
  { id: 2, name: '秋', full: '金秋', icon: '🍂', color: '#d58b51' },
  { id: 3, name: '冬', full: '静冬', icon: '❄️', color: '#9cc3d4' },
] as const;

export const WEATHER_INFO = {
  sunny: { name: '晴朗', icon: '☀️', desc: '阳光正好，适合下地干活。' },
  cloudy: { name: '多云', icon: '⛅', desc: '微风拂过云层，光线柔和。' },
  rain: { name: '小雨', icon: '🌧️', desc: '雨水会替你浇灌所有农田。' },
  storm: { name: '雷雨', icon: '⛈️', desc: '雷声滚滚，雨水滋润着土地。' },
  snow: { name: '飘雪', icon: '🌨️', desc: '雪花静静飘落，万物沉眠。' },
} as const;

export const CROPS: Record<string, CropDef> = {
  turnip: {
    id: 'turnip', name: '白萝卜', seedId: 'turnip_seeds', icon: '🥕', growDays: 4,
    seasons: [0, 2], seedPrice: 20, sellPrice: 45, yieldMin: 1, yieldMax: 2, color: '#f1ead9',
    desc: '清脆多汁的春萝卜，四天即可收获，适合新手。',
  },
  carrot: {
    id: 'carrot', name: '胡萝卜', seedId: 'carrot_seeds', icon: '🥕', growDays: 4,
    seasons: [0, 2], seedPrice: 26, sellPrice: 60, yieldMin: 1, yieldMax: 2, color: '#ef8a3c',
    desc: '生长快速的根茎作物，香甜爽脆。',
  },
  potato: {
    id: 'potato', name: '土豆', seedId: 'potato_seeds', icon: '🥔', growDays: 5,
    seasons: [0, 1], seedPrice: 34, sellPrice: 80, yieldMin: 1, yieldMax: 2, color: '#c99a5e',
    desc: '朴实饱满的块茎，春末夏初都能种植。',
  },
  tomato: {
    id: 'tomato', name: '番茄', seedId: 'tomato_seeds', icon: '🍅', growDays: 6,
    seasons: [1, 2], seedPrice: 40, sellPrice: 65, yieldMin: 2, yieldMax: 3, color: '#de5a43',
    desc: '挂满枝头的红番茄，一次能收获好几颗。',
  },
  corn: {
    id: 'corn', name: '玉米', seedId: 'corn_seeds', icon: '🌽', growDays: 7,
    seasons: [1, 2], seedPrice: 52, sellPrice: 85, yieldMin: 2, yieldMax: 3, color: '#f2ce4d',
    desc: '高秆的金黄玉米，在夏日阳光下拔节生长。',
  },
  strawberry: {
    id: 'strawberry', name: '草莓', seedId: 'strawberry_seeds', icon: '🍓', growDays: 6,
    seasons: [0, 1], seedPrice: 68, sellPrice: 95, yieldMin: 2, yieldMax: 3, color: '#e4575b',
    desc: '春季限定的甜美果实，价格不菲。',
  },
  pumpkin: {
    id: 'pumpkin', name: '南瓜', seedId: 'pumpkin_seeds', icon: '🎃', growDays: 8,
    seasons: [1, 2], seedPrice: 72, sellPrice: 190, yieldMin: 1, yieldMax: 2, color: '#e8852e',
    desc: '生长期漫长但回报丰厚的秋日之王。',
  },
  sunflower: {
    id: 'sunflower', name: '向日葵', seedId: 'sunflower_seeds', icon: '🌻', growDays: 5,
    seasons: [1, 2], seedPrice: 44, sellPrice: 90, yieldMin: 1, yieldMax: 2, color: '#f3c43c',
    desc: '明亮的黄色大花，艾琳最喜欢用它布置花园。',
  },
  wheat: {
    id: 'wheat', name: '小麦', seedId: 'wheat_seeds', icon: '🌾', growDays: 4,
    seasons: [0, 1, 2], seedPrice: 14, sellPrice: 30, yieldMin: 2, yieldMax: 3, color: '#dfba6a',
    desc: '成本低、成熟快，是烤面包的原料。',
  },
  eggplant: {
    id: 'eggplant', name: '茄子', seedId: 'eggplant_seeds', icon: '🍆', growDays: 6,
    seasons: [1, 2], seedPrice: 36, sellPrice: 75, yieldMin: 2, yieldMax: 3, color: '#76518f',
    desc: '油亮紫黑的茄子，喜欢温暖的夏秋天气。',
  },
};

// Register every seed as a real item with a back-reference to its crop.
for (const crop of Object.values(CROPS)) {
  ITEMS[crop.seedId] = {
    id: crop.seedId,
    name: `${crop.name}种子`,
    icon: crop.icon,
    category: 'seed',
    desc: `${crop.desc} 生长周期 ${crop.growDays} 天，适宜${crop.seasons.map((s) => SEASONS[s].full).join('、')}。`,
    sell: Math.floor(crop.seedPrice * 0.4),
    buy: crop.seedPrice,
    seedCrop: crop.id,
    color: crop.color,
  };
}

// Metadata used by the crafting/building UI.
export const CROP_LIST = Object.values(CROPS);
export const SEED_LIST = CROP_LIST.map((c) => ITEMS[c.seedId]);

export function isCropInSeason(cropId: string, season: Season): boolean {
  return CROPS[cropId]?.seasons.includes(season) ?? false;
}
