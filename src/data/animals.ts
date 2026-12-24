import type { AnimalDef, AnimalType } from '../core/types';

export const ANIMALS: Record<AnimalType, AnimalDef> = {
  chicken: {
    type: 'chicken', name: '母鸡', icon: '🐔', kind: 'coop', price: 180, adultDays: 3,
    product: 'egg', productName: '鸡蛋', desc: '性格温顺，成年后每天都会下蛋。', sound: 'cluck',
  },
  duck: {
    type: 'duck', name: '鸭子', icon: '🦆', kind: 'coop', price: 240, adultDays: 3,
    product: 'duck_egg', productName: '鸭蛋', desc: '喜欢摇摇摆摆地散步，产出大个鸭蛋。', sound: 'quack',
  },
  cow: {
    type: 'cow', name: '奶牛', icon: '🐄', kind: 'barn', price: 520, adultDays: 5,
    product: 'milk', productName: '牛奶', desc: '温柔的大家伙，成年后每天可以挤奶。', sound: 'moo',
  },
  sheep: {
    type: 'sheep', name: '绵羊', icon: '🐑', kind: 'barn', price: 560, adultDays: 5,
    product: 'wool', productName: '羊毛', desc: '一团会走路的云朵，定期产出蓬松羊毛。', sound: 'baa',
  },
  goat: {
    type: 'goat', name: '山羊', icon: '🐐', kind: 'barn', price: 460, adultDays: 4,
    product: 'goat_milk', productName: '羊奶', desc: '活泼好奇，喜欢用角轻轻顶你的手心。', sound: 'bleat',
  },
};

export const ANIMAL_LIST = Object.values(ANIMALS);

export const ANIMAL_NAMES: Record<AnimalType, string[]> = {
  chicken: ['咕咕', '团团', '米粒', '豆豆', '栗子'],
  duck: ['扁扁', '波波', '嘎嘎', '橘子'],
  cow: ['奶糖', '大花', '云朵', '栗子'],
  sheep: ['棉花', '绒绒', '雪团', '咩咩'],
  goat: ['小角', '胡子', '阿信', '白露'],
};
