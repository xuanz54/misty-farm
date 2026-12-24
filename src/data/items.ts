import type {
  AnimalDef,
  CropDef,
  FishDef,
  ItemDef,
  PlaceType,
  ToolType,
} from '../core/types';

const itemList: ItemDef[] = [
  // ── Tools ────────────────────────────────────────────────
  { id: 'hoe', name: '锄头', icon: '⛏', category: 'tool', tool: 'hoe', desc: '开垦荒地，整理农田。', sell: 0, stack: 1 },
  { id: 'watering_can', name: '洒水壶', icon: '💧', category: 'tool', tool: 'can', desc: '为作物浇水。可在水边或水井补充水量。', sell: 0, stack: 1 },
  { id: 'pickaxe', name: '十字镐', icon: '⛏', category: 'tool', tool: 'pickaxe', desc: '敲碎岩石、开采矿石。', sell: 0, stack: 1 },
  { id: 'axe', name: '伐木斧', icon: '🪓', category: 'tool', tool: 'axe', desc: '砍伐树木，收集木材。', sell: 0, stack: 1 },
  { id: 'fishing_rod', name: '竹制鱼竿', icon: '🎣', category: 'tool', tool: 'rod', desc: '在池塘、湖泊、河流与海边垂钓。', sell: 0, stack: 1 },

  // ── Seeds (auto-generated below too) ─────────────────────
  // ── Crops ────────────────────────────────────────────────
  { id: 'turnip', name: '白萝卜', icon: '🥕', category: 'crop', color: '#f1ead9', desc: '清脆多汁的春萝卜，带着淡淡甜味。', sell: 45 },
  { id: 'carrot', name: '胡萝卜', icon: '🥕', category: 'crop', color: '#ef8a3c', desc: '色泽橙亮，兔子们的最爱。', sell: 60 },
  { id: 'potato', name: '土豆', icon: '🥔', category: 'crop', color: '#c99a5e', desc: '朴实饱满的块茎，料理的好搭档。', sell: 80 },
  { id: 'tomato', name: '番茄', icon: '🍅', category: 'crop', color: '#de5a43', desc: '阳光晒透的红番茄，酸甜可口。', sell: 65 },
  { id: 'corn', name: '玉米', icon: '🌽', category: 'crop', color: '#f2ce4d', desc: '金黄饱满的玉米棒。', sell: 85 },
  { id: 'strawberry', name: '草莓', icon: '🍓', category: 'crop', color: '#e4575b', desc: '香甜红艳，是镇上最受欢迎的水果。', sell: 95 },
  { id: 'pumpkin', name: '南瓜', icon: '🎃', category: 'crop', color: '#e8852e', desc: '沉甸甸的秋日南瓜，能卖个好价钱。', sell: 190 },
  { id: 'sunflower', name: '向日葵', icon: '🌻', category: 'crop', color: '#f3c43c', desc: '永远朝着太阳绽放的明亮花朵。', sell: 90 },
  { id: 'wheat', name: '小麦', icon: '🌾', category: 'crop', color: '#dfba6a', desc: '磨成面粉就能烤出香喷喷的面包。', sell: 30 },
  { id: 'eggplant', name: '茄子', icon: '🍆', category: 'crop', color: '#76518f', desc: '油亮紫黑的茄子，煎烤皆宜。', sell: 75 },

  // ── Fish ─────────────────────────────────────────────────
  { id: 'crucian', name: '鲫鱼', icon: '🐟', category: 'fish', color: '#94b9a8', desc: '池塘里最常见的鱼，熬汤很鲜美。', sell: 45 },
  { id: 'carp', name: '鲤鱼', icon: '🐠', category: 'fish', color: '#d9955f', desc: '湖泊里的常客，力气不小。', sell: 60 },
  { id: 'bass', name: '鲈鱼', icon: '🐟', category: 'fish', color: '#6f9c8e', desc: '肉质紧实的河湖掠食者。', sell: 95 },
  { id: 'salmon', name: '鲑鱼', icon: '🐟', category: 'fish', color: '#e37963', desc: '逆流而上的洄游鱼，秋日最肥美。', sell: 130 },
  { id: 'goldfish', name: '金鱼', icon: '🐠', category: 'fish', color: '#f3b94c', desc: '阳光下闪闪发亮的幸运小鱼。', sell: 160 },
  { id: 'shrimp', name: '河虾', icon: '🦐', category: 'fish', color: '#ee8c7c', desc: '夜里才出来活动的透明小虾。', sell: 35 },
  { id: 'catfish', name: '鲶鱼', icon: '🐡', category: 'fish', color: '#73685d', desc: '雨天傍晚在河底游荡的大胡子鱼。', sell: 140 },
  { id: 'trout', name: '鳟鱼', icon: '🐟', category: 'fish', color: '#dba0ad', desc: '喜欢清凉溪流的斑点鳟鱼。', sell: 100 },
  { id: 'tuna', name: '金枪鱼', icon: '🐟', category: 'fish', color: '#4f7ca8', desc: '远海来的强壮泳者，上钩后爆发力惊人。', sell: 280 },
  { id: 'legend', name: '雾隐灵鲤', icon: '🎏', category: 'fish', color: '#f0d27a', desc: '只在雨夜湖心现身的传说之鱼，鳞片泛着金色雾光。', sell: 2000 },
  { id: 'mackerel', name: '鲭鱼', icon: '🐟', category: 'fish', color: '#6bb0c9', desc: '成群结队洄游的海鱼。', sell: 55 },
  { id: 'seabream', name: '海鲷', icon: '🐠', category: 'fish', color: '#e79d98', desc: '浅海礁石边漂亮的粉红色海鲷。', sell: 120 },
  { id: 'squid', name: '鱿鱼', icon: '🦑', category: 'fish', color: '#b890c4', desc: '夜晚被灯光吸引到码头边的鱿鱼。', sell: 110 },

  // ── Ores & materials ─────────────────────────────────────
  { id: 'stone', name: '石头', icon: '🪨', category: 'ore', color: '#a3a29b', desc: '建造和制作的基础石料。', sell: 8 },
  { id: 'copper_ore', name: '铜矿石', icon: '🟠', category: 'ore', color: '#d68652', desc: '带着橙红色纹路的铜矿，可以熔炼成铜锭。', sell: 22 },
  { id: 'iron_ore', name: '铁矿石', icon: '⚙️', category: 'ore', color: '#b9bec6', desc: '沉甸甸的铁矿，深层矿洞更常见。', sell: 48 },
  { id: 'gold_ore', name: '金矿石', icon: '🟡', category: 'ore', color: '#efc54d', desc: '闪着金光的稀有矿石。', sell: 110 },
  { id: 'crystal', name: '水晶', icon: '💎', category: 'ore', color: '#8ed3e8', desc: '深矿层里生长的淡蓝色晶簇，也能用于高级制作。', sell: 160 },
  { id: 'gem', name: '稀有宝石', icon: '💠', category: 'ore', color: '#d983d8', desc: '极为罕见的紫粉宝石，收藏家梦寐以求。', sell: 420 },
  { id: 'copper_bar', name: '铜锭', icon: '🧱', category: 'material', color: '#d98a58', desc: '熔炉里炼出的铜锭，制作洒水器的好材料。', sell: 65 },
  { id: 'iron_bar', name: '铁锭', icon: '🔩', category: 'material', color: '#aeb6bf', desc: '坚固的金属锭，用于升级工具。', sell: 140 },
  { id: 'gold_bar', name: '金锭', icon: '🏅', category: 'material', color: '#f0cb5b', desc: '闪闪发亮的金锭，价值不菲。', sell: 320 },
  { id: 'wood', name: '木材', icon: '🪵', category: 'material', color: '#9b7147', desc: '砍树获得的木料，建造与制作都离不开它。', sell: 6 },
  { id: 'hay', name: '干草', icon: '🌾', category: 'material', color: '#d9bc72', desc: '牲畜的口粮。在杂货店可以买到。', sell: 4, buy: 10 },

  // ── Animal products ─────────────────────────────────────
  { id: 'egg', name: '鸡蛋', icon: '🥚', category: 'animal', color: '#f2e4c8', desc: '新鲜的农场鸡蛋，可以煎成炒鸡蛋。', sell: 32 },
  { id: 'duck_egg', name: '鸭蛋', icon: '🥚', category: 'animal', color: '#d9e7d5', desc: '个头更大的鸭蛋，口感浓郁。', sell: 45 },
  { id: 'milk', name: '牛奶', icon: '🥛', category: 'animal', color: '#eef2f3', desc: '当天现挤的香醇牛奶。', sell: 95 },
  { id: 'wool', name: '羊毛', icon: '🧶', category: 'animal', color: '#eee6d8', desc: '蓬松柔软的羊毛，可以卖钱或做手工。', sell: 120 },
  { id: 'goat_milk', name: '羊奶', icon: '🥛', category: 'animal', color: '#f5eadf', desc: '风味独特的山羊奶，营养丰富。', sell: 110 },
  { id: 'honey', name: '蜂蜜', icon: '🍯', category: 'animal', color: '#efb440', desc: '蜂箱酿造的金色花蜜。', sell: 85 },

  // ── Forage ──────────────────────────────────────────────
  { id: 'mushroom', name: '林间蘑菇', icon: '🍄', category: 'forage', color: '#c98362', desc: '森林里采到的伞菇，炖汤很香。', sell: 28 },
  { id: 'berry', name: '野生浆果', icon: '🫐', category: 'forage', color: '#6f6bb9', desc: '酸甜的森林浆果，可以制作甜点或送给朋友。', sell: 20 },
  { id: 'shell', name: '海贝', icon: '🐚', category: 'forage', color: '#f2c4b6', desc: '被海浪打磨得光滑的贝壳。', sell: 26 },
  { id: 'coconut', name: '椰子', icon: '🥥', category: 'forage', color: '#9a7755', desc: '海滩椰树下偶尔掉落的椰子。', sell: 38 },
  { id: 'apple', name: '苹果', icon: '🍎', category: 'crop', color: '#de5c4a', desc: '农场果树上结出的红苹果。', sell: 55 },
  { id: 'peach', name: '蜜桃', icon: '🍑', category: 'crop', color: '#f1a48e', desc: '多汁香甜的果园蜜桃。', sell: 62 },

  // ── Food ────────────────────────────────────────────────
  {
    id: 'vegetable_salad', name: '蔬菜沙拉', icon: '🥗', category: 'food', color: '#8fb669',
    desc: '清爽缤纷的田园沙拉。恢复体力，并暂时提升移动速度。', sell: 130, edible: true, energy: 70,
    buff: { type: 'speed', mult: 1.15, duration: 60 },
  },
  {
    id: 'scrambled_egg', name: '炒鸡蛋', icon: '🍳', category: 'food', color: '#f0c45a',
    desc: '金黄滑嫩的炒鸡蛋。恢复体力，并暂时提升采矿产出。', sell: 105, edible: true, energy: 65,
    buff: { type: 'mining', mult: 1.25, duration: 60 },
  },
  {
    id: 'fish_soup', name: '鱼汤', icon: '🍲', category: 'food', color: '#e5c9a1',
    desc: '奶白色的鲜美鱼汤。恢复大量体力，并暂时提升钓鱼收获。', sell: 220, edible: true, energy: 105,
    buff: { type: 'fishing', mult: 1.22, duration: 90 },
  },
  {
    id: 'grilled_fish', name: '烤鱼', icon: '🐟', category: 'food', color: '#c98b55',
    desc: '外焦里嫩的香草烤鱼。恢复体力，并暂时提升移动速度。', sell: 160, edible: true, energy: 85,
    buff: { type: 'speed', mult: 1.1, duration: 45 },
  },
  {
    id: 'bread', name: '面包', icon: '🍞', category: 'food', color: '#d9a55e',
    desc: '刚出炉的麦香面包。恢复体力，并暂时提升移动速度。', sell: 70, edible: true, energy: 50,
    buff: { type: 'speed', mult: 1.1, duration: 35 },
  },
  {
    id: 'fruit_pie', name: '水果派', icon: '🥧', category: 'food', color: '#e3a867',
    desc: '酥皮包裹着满满果香。恢复大量体力，并暂时大幅提升移动速度。', sell: 280, edible: true, energy: 115,
    buff: { type: 'speed', mult: 1.24, duration: 80 },
  },

  // ── Placeable decorations ───────────────────────────────
  { id: 'fence', name: '木栅栏', icon: '🪵', category: 'decor', place: 'fence', color: '#b88a58', desc: '结实的木栅栏，可用于围出农田和畜栏。', sell: 6 },
  { id: 'chest', name: '储物箱', icon: '🧰', category: 'decor', place: 'chest', color: '#b77c47', desc: '放置后可以打开，提供 20 格存储空间。', sell: 20 },
  { id: 'sprinkler', name: '洒水器', icon: '💦', category: 'decor', place: 'sprinkler', color: '#7eb5c9', desc: '放置后每天清晨自动为周围 4 格已开垦的土地浇水。', sell: 60 },
  { id: 'beehive', name: '蜂箱', icon: '🐝', category: 'decor', place: 'beehive', color: '#d8a747', desc: '每 3 天产出一次蜂蜜，互动即可收取。', sell: 80 },
  { id: 'furnace', name: '熔炉', icon: '🔥', category: 'decor', place: 'furnace', color: '#9b8a7f', desc: '把矿石和木材熔炼成金属锭。', sell: 90 },
  { id: 'workbench', name: '工作台', icon: '🛠️', category: 'decor', place: 'workbench', color: '#a98152', desc: '放置后可以在此快速打开制作界面。', sell: 60 },
  { id: 'flowerpot', name: '陶土花盆', icon: '🪴', category: 'decor', place: 'flowerpot', color: '#cc8a67', desc: '装着雏菊的可爱花盆，让农场更有生气。', sell: 30 },
  { id: 'lantern', name: '石灯笼', icon: '🏮', category: 'decor', place: 'lantern', color: '#b7aca0', desc: '夜晚会发出暖黄色光芒的庭园灯笼。', sell: 55 },
  { id: 'scarecrow', name: '稻草人', icon: '🧑‍🌾', category: 'decor', place: 'scarecrow', color: '#d3b075', desc: '戴着草帽的守望者，是农场里最忠实的伙伴。', sell: 70 },
  { id: 'bench', name: '木长椅', icon: '🪑', category: 'decor', place: 'bench', color: '#b58a5b', desc: '适合在夕阳下发呆的舒适长椅。', sell: 45 },
];

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(itemList.map((i) => [i.id, i]));

export function getItem(id: string): ItemDef {
  return ITEMS[id] ?? { id, name: id, icon: '❔', category: 'material', desc: '', sell: 0 };
}

export const TOOL_NAMES: Record<ToolType, string[]> = {
  hoe: ['木柄锄头', '精钢锄头'],
  can: ['铁皮洒水壶', '大容量洒水壶'],
  pickaxe: ['旧十字镐', '铜镐', '铁镐'],
  axe: ['伐木斧', '铜斧', '铁斧'],
  rod: ['竹制鱼竿', '强化鱼竿'],
};

export const TOOL_TIER_DESC: Record<ToolType, string[]> = {
  hoe: ['普通锄头', '更省力，开垦时额外获得少量体力返还'],
  can: ['容量 20', '容量提升至 40'],
  pickaxe: ['可以开采浅层矿脉', '可以进入深层矿洞，采矿更高效', '可以进入水晶矿洞，采矿产出更高'],
  axe: ['砍树需要 4 次', '砍树需要 3 次，木材产出增加', '砍树需要 2 次，木材产出增加'],
  rod: ['普通鱼竿', '上钩窗口更长，鱼儿的挣扎略微缓和'],
};

export const PLACE_INFO: Record<PlaceType, { name: string; w: number; d: number; solid: boolean; desc: string }> = {
  chest: { name: '储物箱', w: 1.1, d: 0.8, solid: true, desc: 'E 打开储物箱' },
  fence: { name: '木栅栏', w: 1.0, d: 0.35, solid: true, desc: '装饰与围栏' },
  sprinkler: { name: '洒水器', w: 0.8, d: 0.8, solid: true, desc: '清晨自动浇水' },
  beehive: { name: '蜂箱', w: 0.9, d: 0.9, solid: true, desc: '每 3 天产出蜂蜜' },
  furnace: { name: '熔炉', w: 1.2, d: 1.2, solid: true, desc: 'E 打开熔炼' },
  workbench: { name: '工作台', w: 1.4, d: 0.9, solid: true, desc: 'E 打开制作' },
  flowerpot: { name: '陶土花盆', w: 0.7, d: 0.7, solid: true, desc: '可爱的雏菊盆栽' },
  lantern: { name: '石灯笼', w: 0.6, d: 0.6, solid: true, desc: '夜晚发光' },
  scarecrow: { name: '稻草人', w: 0.8, d: 0.8, solid: true, desc: '守望农场' },
  bench: { name: '木长椅', w: 1.8, d: 0.7, solid: true, desc: '坐下休息（装饰）' },
};

export const LOOK_OPTIONS = {
  skin: ['#f7d7b5', '#eec196', '#d59b70', '#a9714b'],
  hair: ['#3b2a23', '#7b4a2c', '#c58a45', '#e7c37a', '#8d5d6e', '#4f6c8e', '#f1ece1'],
  shirt: ['#d9774f', '#5b8f6a', '#e0b04b', '#6688b5', '#a66a8e', '#e8dfca', '#4c7a86'],
  pants: ['#4e6685', '#6b5848', '#3e5b4a', '#8a5c56', '#3f3f4c'],
  hat: ['none', 'straw', 'bandana', 'cap'],
};

export const FOOD_ENERGY: Record<string, number> = Object.fromEntries(
  itemList.filter((i) => i.energy).map((i) => [i.id, i.energy as number]),
);
