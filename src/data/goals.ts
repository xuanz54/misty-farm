import type { GameStats } from '../core/types';

export interface GoalDef {
  id: string;
  title: string;
  desc: string;
  stat: keyof GameStats;
  target: number;
  reward: number;
}

export const GOALS: GoalDef[] = [
  { id: 'first_hoe', title: '第一锄', desc: '用锄头开垦 1 块土地', stat: 'tilled', target: 1, reward: 50 },
  { id: 'first_harvest', title: '泥土的馈赠', desc: '收获 1 次亲手种植的作物', stat: 'harvested', target: 1, reward: 80 },
  { id: 'first_fish', title: '垂钓初体验', desc: '成功钓起 1 条鱼', stat: 'fishCaught', target: 1, reward: 100 },
  { id: 'first_animal', title: '新成员', desc: '把 1 只动物带回农场', stat: 'animalsBought', target: 1, reward: 150 },
  { id: 'miner_10', title: '矿洞探路者', desc: '开采 10 块矿石', stat: 'oresMined', target: 10, reward: 200 },
  { id: 'friend_2', title: '小镇新面孔', desc: '与任意一位居民的好感度达到 2 颗心', stat: 'npcHearts', target: 2, reward: 200 },
  { id: 'harvest_20', title: '小小丰收', desc: '累计收获 20 次作物', stat: 'harvested', target: 20, reward: 400 },
  { id: 'fish_6', title: '鱼类图鉴', desc: '钓到 6 种不同的鱼', stat: 'fishSpecies', target: 6, reward: 500 },
  { id: 'craft_5', title: '能工巧匠', desc: '完成 5 次制作或升级', stat: 'itemsCrafted', target: 5, reward: 300 },
  { id: 'earn_5000', title: '农场大亨', desc: '累计赚取 5000 金币', stat: 'totalEarned', target: 5000, reward: 800 },
];

export const FISHING_TIPS = [
  '雨天傍晚，清涟河与雾隐湖里会游出鲶鱼；雷雨夜的湖心，则藏着传说中的雾隐灵鲤。',
  '奶牛、绵羊和山羊住在畜棚，鸡和鸭子住在鸡舍。记得每天喂干草并摸摸它们。',
  '把洒水器放在农田中央！每天清晨它会自动浇灌上下左右四格土地。',
  '冬季无法在户外种植大多数作物，但修复温室后，所有作物都能继续生长。',
  '升级到铜镐后就能进入矿洞第 2 层；铁镐可以进入第 3 层水晶矿洞。',
  '作物只有在当天浇过水后，夜里才会生长。雨天会替你照顾整片农田。',
  '草莓和向日葵是镇上居民最爱的礼物之一，赠送礼物每天只有一次哦。',
  '在湖边码头和海边都能钓到不同的鱼，注意鱼群出没的时间与天气。',
  '食物不仅能恢复体力，还会带来一小段时间的增益效果。',
  '森林深处的古老石龛似乎藏着什么秘密……',
  '尚未开垦的田地里可能有杂草和石块，先用工具清理干净吧。',
  '把成熟作物卖给杂货铺或投入农场的出货箱，都能换取金币。',
];
