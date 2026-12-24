import type { ItemCategory, PlaceType, ToolType } from '../core/types';

export interface Ingredient {
  item?: string;
  category?: ItemCategory;
  count: number;
}

export interface CookRecipe {
  id: string;
  output: string;
  ingredients: Ingredient[];
  station: '厨房';
}

export interface CraftRecipe {
  id: string;
  name: string;
  icon: string;
  desc: string;
  output?: string;
  outputCount?: number;
  upgrade?: { tool: ToolType; tier: number };
  ingredients: Ingredient[];
}

export interface SmeltRecipe {
  id: string;
  output: string;
  outputCount: number;
  ingredients: Ingredient[];
}

export const COOK_RECIPES: CookRecipe[] = [
  {
    id: 'vegetable_salad', output: 'vegetable_salad', station: '厨房',
    ingredients: [
      { item: 'tomato', count: 1 },
      { item: 'carrot', count: 1 },
      { item: 'turnip', count: 1 },
    ],
  },
  {
    id: 'scrambled_egg', output: 'scrambled_egg', station: '厨房',
    ingredients: [{ item: 'egg', count: 2 }],
  },
  {
    id: 'fish_soup', output: 'fish_soup', station: '厨房',
    ingredients: [
      { item: 'crucian', count: 1 },
      { item: 'potato', count: 1 },
      { item: 'carrot', count: 1 },
    ],
  },
  {
    id: 'grilled_fish', output: 'grilled_fish', station: '厨房',
    ingredients: [
      { category: 'fish', count: 1 },
      { item: 'wood', count: 1 },
    ],
  },
  {
    id: 'bread', output: 'bread', station: '厨房',
    ingredients: [{ item: 'wheat', count: 3 }],
  },
  {
    id: 'fruit_pie', output: 'fruit_pie', station: '厨房',
    ingredients: [
      { item: 'strawberry', count: 2 },
      { item: 'egg', count: 1 },
      { item: 'wheat', count: 2 },
    ],
  },
];

export const CRAFT_RECIPES: CraftRecipe[] = [
  {
    id: 'fence', name: '木栅栏 ×4', icon: '🪵', desc: '用于围出农田与畜栏。每次制作获得 4 段。', output: 'fence', outputCount: 4,
    ingredients: [{ item: 'wood', count: 2 }],
  },
  {
    id: 'chest', name: '储物箱', icon: '🧰', desc: '放置后可存储 20 格物品。', output: 'chest', outputCount: 1,
    ingredients: [{ item: 'wood', count: 12 }],
  },
  {
    id: 'sprinkler', name: '洒水器', icon: '💦', desc: '每天清晨自动为上下左右 4 格土地浇水。', output: 'sprinkler', outputCount: 1,
    ingredients: [{ item: 'copper_ore', count: 2 }, { item: 'stone', count: 2 }],
  },
  {
    id: 'beehive', name: '蜂箱', icon: '🐝', desc: '每 3 天产出一次蜂蜜。', output: 'beehive', outputCount: 1,
    ingredients: [{ item: 'wood', count: 10 }, { item: 'stone', count: 2 }],
  },
  {
    id: 'furnace', name: '熔炉', icon: '🔥', desc: '将矿石熔炼成金属锭。', output: 'furnace', outputCount: 1,
    ingredients: [{ item: 'stone', count: 12 }, { item: 'copper_ore', count: 4 }],
  },
  {
    id: 'workbench', name: '工作台', icon: '🛠️', desc: '放置后可以在此快速打开制作界面。', output: 'workbench', outputCount: 1,
    ingredients: [{ item: 'wood', count: 10 }, { item: 'stone', count: 4 }],
  },
  {
    id: 'flowerpot', name: '陶土花盆', icon: '🪴', desc: '一盆可爱的雏菊，点缀小屋周围。', output: 'flowerpot', outputCount: 1,
    ingredients: [{ item: 'stone', count: 2 }, { item: 'wood', count: 2 }],
  },
  {
    id: 'lantern', name: '石灯笼', icon: '🏮', desc: '夜晚散发温暖光芒。', output: 'lantern', outputCount: 1,
    ingredients: [{ item: 'stone', count: 6 }],
  },
  {
    id: 'scarecrow', name: '稻草人', icon: '🧑‍🌾', desc: '守望农田的可爱稻草人。', output: 'scarecrow', outputCount: 1,
    ingredients: [{ item: 'wood', count: 6 }, { item: 'hay', count: 3 }],
  },
  {
    id: 'bench', name: '木长椅', icon: '🪑', desc: '适合在夕阳下歇脚的木长椅。', output: 'bench', outputCount: 1,
    ingredients: [{ item: 'wood', count: 8 }],
  },
  // Tool upgrades
  {
    id: 'up_pickaxe_1', name: '铜镐', icon: '⛏️', desc: '更坚固的镐子，可以进入矿洞第 2 层，采矿伤害提升。', upgrade: { tool: 'pickaxe', tier: 1 },
    ingredients: [{ item: 'copper_bar', count: 3 }, { item: 'wood', count: 2 }],
  },
  {
    id: 'up_pickaxe_2', name: '铁镐', icon: '⚒️', desc: '可以进入矿洞第 3 层（水晶矿洞），采矿伤害再次提升。', upgrade: { tool: 'pickaxe', tier: 2 },
    ingredients: [{ item: 'iron_bar', count: 3 }, { item: 'wood', count: 2 }],
  },
  {
    id: 'up_axe_1', name: '铜斧', icon: '🪓', desc: '砍树只需 3 下，并增加木材产出。', upgrade: { tool: 'axe', tier: 1 },
    ingredients: [{ item: 'copper_bar', count: 2 }, { item: 'wood', count: 2 }],
  },
  {
    id: 'up_axe_2', name: '铁斧', icon: '🪓', desc: '砍树只需 2 下，木材产出进一步提升。', upgrade: { tool: 'axe', tier: 2 },
    ingredients: [{ item: 'iron_bar', count: 3 }, { item: 'wood', count: 2 }],
  },
  {
    id: 'up_can_1', name: '大容量洒水壶', icon: '🪣', desc: '洒水壶容量从 20 提升到 40。', upgrade: { tool: 'can', tier: 1 },
    ingredients: [{ item: 'copper_bar', count: 2 }, { item: 'iron_bar', count: 1 }],
  },
  {
    id: 'up_rod_1', name: '强化鱼竿', icon: '🎣', desc: '上钩提示时间更长，收线区域略微扩大。', upgrade: { tool: 'rod', tier: 1 },
    ingredients: [{ item: 'wood', count: 6 }, { item: 'iron_bar', count: 2 }, { item: 'crystal', count: 1 }],
  },
];

export const SMELT_RECIPES: SmeltRecipe[] = [
  { id: 'copper_bar', output: 'copper_bar', outputCount: 1, ingredients: [{ item: 'copper_ore', count: 3 }, { item: 'wood', count: 1 }] },
  { id: 'iron_bar', output: 'iron_bar', outputCount: 1, ingredients: [{ item: 'iron_ore', count: 3 }, { item: 'wood', count: 2 }] },
  { id: 'gold_bar', output: 'gold_bar', outputCount: 1, ingredients: [{ item: 'gold_ore', count: 3 }, { item: 'wood', count: 2 }] },
];

export const TOOL_UPGRADE_PATHS: Record<ToolType, { name: string; desc: string; price: number; ingredients: Ingredient[] }[]> = {
  pickaxe: [
    { name: '铜镐', desc: '解锁矿洞第 2 层 · 挖矿更快', price: 360, ingredients: [{ item: 'copper_bar', count: 3 }, { item: 'wood', count: 2 }] },
    { name: '铁镐', desc: '解锁矿洞第 3 层 · 挖矿最快', price: 900, ingredients: [{ item: 'iron_bar', count: 3 }, { item: 'wood', count: 2 }] },
  ],
  axe: [
    { name: '铜斧', desc: '砍树只需 3 下 · 木材 +1', price: 300, ingredients: [{ item: 'copper_bar', count: 2 }, { item: 'wood', count: 2 }] },
    { name: '铁斧', desc: '砍树只需 2 下 · 木材再 +1', price: 760, ingredients: [{ item: 'iron_bar', count: 3 }, { item: 'wood', count: 2 }] },
  ],
  can: [
    { name: '大容量洒水壶', desc: '储水容量提升到 40', price: 420, ingredients: [{ item: 'copper_bar', count: 2 }, { item: 'iron_bar', count: 1 }] },
  ],
  rod: [
    { name: '强化鱼竿', desc: '上钩窗口更长 · 鱼儿稍微温顺', price: 560, ingredients: [{ item: 'wood', count: 6 }, { item: 'iron_bar', count: 2 }, { item: 'crystal', count: 1 }] },
  ],
  hoe: [],
};

export interface BuildingDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  price: number;
  ingredients: Ingredient[];
  kind: 'place' | 'upgrade';
  placeType?: 'coop' | 'barn';
  flag?: 'greenhouse' | 'farmExpansion' | 'houseLevel';
  max?: number;
}

export const BUILDINGS: BuildingDef[] = [
  {
    id: 'expand_field', name: '扩建农田', icon: '🪴',
    desc: '清理农场东侧与南北两侧的荒地，把可耕种农田从 10×10 扩大到 16×16。',
    price: 800, ingredients: [{ item: 'wood', count: 10 }], kind: 'upgrade', flag: 'farmExpansion', max: 1,
  },
  {
    id: 'house_lv2', name: '扩建住宅', icon: '🏡',
    desc: '为小屋加盖二层与阁楼露台，让农场生活更舒适。',
    price: 3000, ingredients: [{ item: 'wood', count: 40 }, { item: 'stone', count: 20 }], kind: 'upgrade', flag: 'houseLevel', max: 2,
  },
  {
    id: 'greenhouse', name: '修复温室', icon: '🏛️',
    desc: '修复锈蚀的玻璃温室。修复后，所有作物不再受季节限制，冬天也能茁壮成长。',
    price: 2500, ingredients: [{ item: 'wood', count: 30 }, { item: 'stone', count: 25 }, { item: 'copper_bar', count: 2 }], kind: 'upgrade', flag: 'greenhouse', max: 1,
  },
  {
    id: 'coop', name: '新鸡舍', icon: '🐔',
    desc: '再建一座鸡舍，可多养 3 只鸡或鸭子。购买后选择位置放置。',
    price: 1200, ingredients: [{ item: 'wood', count: 20 }, { item: 'stone', count: 10 }], kind: 'place', placeType: 'coop', max: 2,
  },
  {
    id: 'barn', name: '新畜棚', icon: '🐄',
    desc: '再建一座畜棚，可多养 3 头奶牛、绵羊或山羊。购买后选择位置放置。',
    price: 1800, ingredients: [{ item: 'wood', count: 30 }, { item: 'stone', count: 15 }], kind: 'place', placeType: 'barn', max: 2,
  },
];

export const DECOR_PRICES: Partial<Record<PlaceType, number>> = {
  fence: 8, flowerpot: 65, lantern: 140, bench: 120, scarecrow: 180,
};

export const TOOL_SHORT: Record<ToolType, string> = {
  hoe: '锄头', can: '洒水壶', pickaxe: '十字镐', axe: '伐木斧', rod: '鱼竿',
};

export const INGREDIENT_HINT: Record<string, string> = {
  seed: '种子', crop: '农作物', fish: '鱼类', ore: '矿石', material: '材料', animal: '动物产品',
  food: '料理', forage: '采集物', decor: '装饰', tool: '工具',
};
