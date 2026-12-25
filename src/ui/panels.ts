import type { ItemDef, ItemStack, Season } from '../core/types';
import type { UI } from './UI';
import type { Game, DaySummary } from '../game/Game';
import type { CatchInfo } from '../game/Fishing';
import type { Ingredient } from '../data/recipes';
import { ITEMS, getItem, TOOL_NAMES, TOOL_TIER_DESC, PLACE_INFO, FOOD_ENERGY } from '../data/items';
import { SEED_LIST, SEASONS, WEATHER_INFO, CROPS, isCropInSeason } from '../data/crops';
import {
  COOK_RECIPES, CRAFT_RECIPES, SMELT_RECIPES, TOOL_UPGRADE_PATHS, BUILDINGS, DECOR_PRICES,
  TOOL_SHORT, INGREDIENT_HINT,
} from '../data/recipes';
import { ANIMALS, ANIMAL_LIST } from '../data/animals';
import { GOALS } from '../data/goals';
import { NPC_MAP, npcStatusAt } from '../data/npcs';
import { FISH_MAP } from '../data/fish';
import {
  countItem, countIngredient, hasIngredients, INV_SIZE, HOTBAR_SIZE, ingredientName, ingredientIcon, stackLimit,
} from '../game/Inventory';
import { icon } from './icons';

export interface PanelResult {
  title: string;
  icon: string;
  sub?: string;
  cls?: string;
  body: string;
  footer?: string;
  hideGold?: boolean;
}

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

export function hotKey(i: number): string {
  return String(i < 9 ? i + 1 : 0);
}

/** A clickable inventory-style slot. */
export function slotHtml(stk: ItemStack | null, o: { act: string; i: number; key?: string; sel?: boolean; extra?: string; attr?: string; title?: string; emptyClick?: boolean }): string {
  const cls = ['slot'];
  if (!stk) cls.push('empty-slot');
  if (o.sel) cls.push('sel');
  if (o.extra) cls.push(o.extra);
  if (!stk) {
    if (o.emptyClick) return `<button class="${cls.join(' ')}" type="button" data-act="${o.act}" data-i="${o.i}" title="空位" aria-label="空位"${o.attr ?? ''}></button>`;
    return `<div class="${cls.join(' ')}"${o.attr ?? ''}></div>`;
  }
  const def = getItem(stk.id);
  const tip = o.title ?? def.name;
  return `<button class="${cls.join(' ')}" type="button" data-act="${o.act}" data-i="${o.i}"${o.attr ?? ''} title="${esc(tip)}" aria-label="${esc(tip)}${stk.count > 1 ? ` ×${stk.count}` : ''}">${o.key ? `<span class="k">${o.key}</span>` : ''}<span class="em">${def.icon}</span>${stk.count > 1 ? `<span class="cnt">${stk.count}</span>` : ''}</button>`;
}

export function invGrid(ui: UI, act: string, opts: { from?: number; to?: number; keys?: boolean; highlightSelected?: boolean; selected?: number | null } = {}): string {
  const g = ui.game!;
  const s = g.state;
  const from = opts.from ?? 0;
  const to = opts.to ?? Math.min(s.inventory.length, INV_SIZE);
  let html = '';
  for (let i = from; i < to; i++) {
    const stk = s.inventory[i] ?? null;
    html += slotHtml(stk, {
      act, i,
      key: opts.keys && i < HOTBAR_SIZE ? hotKey(i) : undefined,
      sel: opts.selected != null ? opts.selected === i : opts.highlightSelected !== false && ui.selInv === i,
      extra: i === s.selected && i < HOTBAR_SIZE ? 'pulse' : undefined,
      emptyClick: true,
    });
  }
  return html;
}

export function ingredientChips(g: Game, ings: Ingredient[]): string {
  const inv = g.state.inventory;
  return `<div class="ings">${ings.map((ing) => {
    const have = countIngredient(inv, ing);
    return `<span class="ing ${have >= ing.count ? '' : 'no'}">${ingredientIcon(ing)} ${esc(ingredientName(ing))} ${have}/${ing.count}</span>`;
  }).join('')}</div>`;
}

function toolTierLabel(g: Game, tool: keyof typeof TOOL_SHORT): string {
  const tier = g.state.toolTiers[tool] ?? 0;
  return TOOL_NAMES[tool][Math.min(tier, TOOL_NAMES[tool].length - 1)];
}

function detailCard(stack: ItemStack | null, ui: UI, opts: { where: 'inv' | 'chest'; onSellBonus?: number; showSell?: boolean; showEat?: boolean; showQuick?: boolean } ): string {
  const g = ui.game!;
  if (!stack) {
    return `<div class="detail-card"><div class="detail-desc">点击任意物品格查看详情。${opts.where === 'inv' && (opts.showEat || opts.showSell || opts.showQuick) ? '选中后可在这里吃掉、出售或移动它。' : ''}</div></div>`;
  }
  const def = getItem(stack.id);
  const idx = opts.where === 'inv' ? ui.selInv! : ui.selChest!;
  const catName = INGREDIENT_HINT[def.category] ?? def.category;
  const chips: string[] = [];
  chips.push(`<span class="chip">共 ${stack.count} 个</span>`);
  if (def.sell > 0) chips.push(`<span class="chip gold">💰 单价 ${def.sell}${opts.onSellBonus && opts.onSellBonus !== 1 ? `（收购 ${Math.round(def.sell * opts.onSellBonus)}）` : ''}</span>`);
  if (def.buy) chips.push(`<span class="chip">商店价 ${def.buy}</span>`);
  if (def.tool) chips.push(`<span class="chip blue">🛠️ ${esc(TOOL_NAMES[def.tool][Math.min(999, g.state.toolTiers[def.tool] ?? 0)] ?? def.tool)}</span>`);
  const energy = def.energy ?? FOOD_ENERGY[stack.id];
  if (energy != null) chips.push(`<span class="chip green">⚡ 恢复 ${energy} 体力</span>`);
  if (def.buff) {
    const bn = def.buff.type === 'speed' ? '迅捷' : def.buff.type === 'fishing' ? '渔获祝福' : '矿脉祝福';
    chips.push(`<span class="chip green">✨ ${bn} ${Math.round(def.buff.duration)} 秒</span>`);
  }
  if (def.seedCrop && CROPS[def.seedCrop]) {
    const c = CROPS[def.seedCrop];
    chips.push(`<span class="chip">🌱 ${esc(c.name)} · ${c.growDays} 天成熟</span>`);
    chips.push(`<span class="chip">${isCropInSeason(c.id, g.state.season) ? '✅ 当季可种' : '❄️ 非当季（温室可种）'}</span>`);
  }
  if (def.category === 'fish') {
    chips.push(`<span class="chip blue">🎣 鱼具店 +15% 收购</span>`);
  }
  if (def.place) chips.push(`<span class="chip">可放置装饰/设施</span>`);
  let actions = '';
  if (opts.where === 'inv') {
    if ((opts.showEat || opts.showSell) && (def.edible || energy != null)) {
      actions += `<button class="btn small primary" type="button" data-act="eat-slot" data-i="${idx}" title="右键 / Q 也可以直接吃">${icon('utensils')} 吃下 / 使用</button>`;
    }
    if (opts.showSell && def.sell > 0 && def.category !== 'tool') {
      const val = g.slotSellValue(idx, opts.onSellBonus ?? 1);
      actions += `<button class="btn small warm" type="button" data-act="sell-slot" data-i="${idx}" data-bonus="${opts.onSellBonus ?? 1}">${icon('coin')} 出售 ×${stack.count}（+${val}）</button>`;
    }
    if (opts.showQuick) {
      actions += `<button class="btn small" type="button" data-act="chest-quick">${icon('box')} ${ui.selInv != null ? '放进储物箱' : '拿到背包'}</button>`;
    }
    if (!actions) actions = `<span class="small-note">${def.category === 'tool' ? '装备在快捷栏后使用；工具不可出售或食用。' : '这件物品暂时没有可用操作。'}</span>`;
  } else {
    actions = `<button class="btn small" type="button" data-act="chest-quick">${icon('backpack')} 拿到背包</button>`;
  }
  return `<div class="detail-card">
    <div class="detail-head"><div class="detail-icon">${def.icon}</div><div><div class="detail-name">${esc(def.name)}</div><div class="detail-cat">${esc(catName)}</div></div></div>
    <div class="detail-desc">${esc(def.desc)}</div>
    <div class="detail-meta">${chips.join('')}</div>
    <div class="detail-actions">${actions}</div>
  </div>`;
}

export function hotbarInline(ui: UI): string {
  const g = ui.game!;
  const s = g.state;
  let html = '<div class="hotbar-inline">';
  for (let i = 0; i < HOTBAR_SIZE; i++) html += slotHtml(s.inventory[i] ?? null, { act: 'inv-click', i, key: hotKey(i), sel: ui.selInv === i, emptyClick: true });
  html += '</div>';
  return html;
}

// ── inventory ─────────────────────────────────────────────
export function panelInventory(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const used = s.inventory.filter(Boolean).length;
  const stk = ui.selInv != null ? s.inventory[ui.selInv] ?? null : null;
  const body = `<div class="inv-layout">
    <div>
      <div class="inv-col-title"><span>${icon('backpack')} 背包（${used}/${INV_SIZE}）</span><small>点击选中 · 再点另一格可交换</small></div>
      <div class="slot-grid">${invGrid(ui, 'inv-click')}</div>
      <div class="hotbar-sep"></div>
      <div class="inv-col-title"><span>${icon('bolt')} 快捷栏（对应按键 1–9、0）</span><small>当前选中：第 ${s.selected + 1} 格</small></div>
      ${hotbarInline(ui)}
      <div class="small-note" style="margin-top:9px">选中物品后可在右侧吃掉、出售或查看说明；工具在快捷栏中按左键使用。</div>
    </div>
    ${detailCard(stk, ui, { where: 'inv', showEat: true, showSell: true })}
  </div>`;
  return {
    title: '背包', icon: '🎒', sub: `${esc(s.player.name)} · 已用 ${used}/${INV_SIZE} 格`,
    body,
    footer: `<span class="small-note">🪙 ${s.gold} 金币 · ⚡ 体力 ${Math.round(s.energy)}/${s.maxEnergy}${ui.selInv != null ? '' : ' · 点击格子选中物品'}</span><span class="grow"></span><button class="btn small" data-act="close-modal">关闭 (Esc)</button>`,
  };
}

// ── chest ─────────────────────────────────────────────────
export function panelChest(ui: UI, uid: string): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const obj = s.placed.find((p) => p.uid === uid);
  if (!obj || !obj.storage) return panelInventory(ui);
  const storage = obj.storage;
  while (storage.length < 20) storage.push(null);
  let chestGrid = '';
  for (let i = 0; i < 20; i++) chestGrid += slotHtml(storage[i] ?? null, { act: 'chest-click', i, sel: ui.selChest === i, emptyClick: true });
  const selectedStack: ItemStack | null = ui.selChest != null ? storage[ui.selChest] ?? null : ui.selInv != null ? s.inventory[ui.selInv] ?? null : null;
  const used = storage.filter(Boolean).length;
  const body = `<div class="inv-layout">
    <div class="chest-area">
      <div class="inv-col-title"><span>${icon('box')} 储物箱（${used}/20）</span><small>点击选中 · 再点另一格移动</small></div>
      <div class="chest-hint">${ui.selInv != null || ui.selChest != null ? `<b>已选中 ${esc(getItem(selectedStack?.id ?? '').name)}</b>：点击另一侧的格子即可移动 / 交换；也可用右侧按钮快速转移。` : '点击箱子或背包中的物品选中，再点击另一侧格子就能移动或交换。'} </div>
      <div class="slot-grid box20">${chestGrid}</div>
      <div class="hotbar-sep"></div>
      <div class="inv-col-title"><span>${icon('backpack')} 背包（${s.inventory.filter(Boolean).length}/${INV_SIZE}）</span><small>点击选中 · 再点另一格交换</small></div>
      <div class="slot-grid">${invGrid(ui, 'inv-click')}</div>
    </div>
    ${detailCard(selectedStack, ui, { where: ui.selChest != null ? 'chest' : 'inv', showEat: ui.selChest == null, showQuick: true })}
  </div>`;
  return {
    title: '储物箱', icon: '🧰', sub: `${esc(PLACE_INFO.chest.name)} · 已存 ${used}/20 格`,
    body,
    footer: `<span class="small-note">箱子里的物品不会丢失，随时可以回来取。</span><span class="grow"></span><button class="btn small" data-act="close-modal">关闭 (Esc)</button>`,
  };
}

// ── shop ──────────────────────────────────────────────────
const SHOP_INFO: Record<string, { title: string; icon: string; quote: string; bonus: number }> = {
  grocery: { title: '雾集杂货铺', icon: '🛒', quote: '“当季的种子、干草和刚出炉的面包都在这儿啦，需要点什么？”', bonus: 1 },
  tackle: { title: '阿澜鱼具店', icon: '🎣', quote: '“你钓到的鱼我按市价多收 15%！顺便看看这些庭院装饰吧。”', bonus: 1.15 },
  tavern: { title: '暖灯酒馆', icon: '🍲', quote: '“刚出锅的热菜，来一份补充体力？多余的食材我也收。”', bonus: 1 },
  blacksmith: { title: '巴尔托铁匠铺', icon: '⚒️', quote: '“金币带够的话，我可以直接把工具打造成下一级。”', bonus: 1 },
  carpenter: { title: '木语工坊', icon: '🏗️', quote: '“修屋、扩建、盖新鸡舍和畜棚，把材料备齐就能开工。”', bonus: 1 },
  shipping: { title: '农场出货箱', icon: '📦', quote: '“把背包里想卖的东西放进来，立刻结算金币。”', bonus: 1 },
};

function buyCard(g: Game, id: string, desc: string, price: number, badge?: string, count = 1): string {
  const def = getItem(id);
  const priceTotal = price * count;
  const cant = g.state.gold < priceTotal;
  return `<div class="buy-card">
    <div class="bi">${def.icon}</div>
    <div class="bt"><div class="bn">${esc(def.name)}${badge ? ` <span class="chip ${badge === '当季' ? 'green' : ''}" style="font-size:10px;padding:1px 6px">${esc(badge)}</span>` : ''}</div><div class="bd">${esc(desc)}</div></div>
    <div class="bp"><span class="price-tag ${cant ? 'cant' : ''}">🪙 ${priceTotal}</span><button class="btn tiny ${cant ? 'disabled' : 'primary'}" data-act="buy-item" data-id="${id}" data-count="${count}">购买</button></div>
  </div>`;
}

function sellPanel(ui: UI, bonus: number, note: string): string {
  const g = ui.game!;
  const s = g.state;
  const sel = ui.selInv != null ? s.inventory[ui.selInv] ?? null : null;
  const def = sel ? getItem(sel.id) : null;
  const canSell = !!sel && !!def && def.sell > 0 && def.category !== 'tool';
  const totalAll = s.inventory.reduce((sum, stk, i) => {
    if (!stk) return sum;
    const d = getItem(stk.id);
    if (d.sell <= 0 || d.category === 'tool') return sum;
    return sum + g.sellPrice(stk.id, bonus) * stk.count;
  }, 0);
  let grid = '';
  for (let i = 0; i < INV_SIZE; i++) {
    const stk = s.inventory[i] ?? null;
    const d = stk ? getItem(stk.id) : null;
    const sellable = !!stk && !!d && d.sell > 0 && d.category !== 'tool';
    grid += slotHtml(sellable ? stk : null, { act: 'inv-click', i, sel: ui.selInv === i, extra: stk && !sellable ? 'empty-slot' : undefined });
  }
  return `<div class="sell-panel">
    <h4>${icon('coin')} 出售${bonus > 1 ? `<span class="bonus">+${Math.round((bonus - 1) * 100)}%</span>` : ''}</h4>
    <div class="small-note">${esc(note)}</div>
    <div class="sell-grid">${grid}</div>
    <div class="kv-row"><span>选中的物品</span><b>${sel && def ? `${def.icon} ${esc(def.name)} ×${sel.count}` : '尚未选择'}</b></div>
    <div class="kv-row"><span>预计收入</span><b style="color:#9b6a19">🪙 ${canSell ? g.slotSellValue(ui.selInv!, bonus) : 0}</b></div>
    <div class="sell-btns">
      <button class="btn small warm ${canSell ? '' : 'disabled'}" data-act="sell-slot" data-i="${ui.selInv ?? -1}" data-bonus="${bonus}">卖出选中</button>
      <button class="btn small" data-act="sell-all" data-bonus="${bonus}" data-filter="all">全部卖出（+${totalAll}）</button>
    </div>
  </div>`;
}

function panelGrocery(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const cards: string[] = [];
  for (const sd of SEED_LIST) {
    const crop = CROPS[sd.seedCrop!];
    if (!crop) continue;
    const inSeason = stateSeasonOk(s.season, s.flags.greenhouse, crop.id);
    const desc = `生长 ${crop.growDays} 天 · 适宜${crop.seasons.map((x) => SEASONS[x].full).join(' / ')} · 售价 ${crop.sellPrice} 金币`;
    cards.push(buyCard(g, sd.id, desc, g.buyPrice(sd.id), inSeason ? '当季' : '非当季'));
  }
  for (const id of ['hay', 'bread', 'vegetable_salad']) {
    const def = ITEMS[id];
    if (!def) continue;
    const desc = id === 'hay' ? '动物的每日口粮，每只动物每天喂 1 份。' : def.desc;
    cards.push(buyCard(g, id, desc, g.buyPrice(id)));
  }
  return {
    title: SHOP_INFO.grocery.title, icon: SHOP_INFO.grocery.icon, sub: SHOP_INFO.grocery.quote + ' · 购买后自动进入背包', cls: 'wide',
    body: `<div class="banner"><span>🌱</span><div><b>${SEASONS[s.season].icon} ${SEASONS[s.season].full}第 ${s.day} 天</b>：种子要种在已开垦的土地上，每天浇水（雨天自动浇水）才能生长。</div></div>
      <div class="shop-layout"><div class="shop-list">${cards.join('')}</div>${sellPanel(ui, 1, '杂货铺也按原价收购多余的作物、采集物与料理。')}</div>`,
    footer: `<span class="small-note">🪙 当前金币 ${s.gold}</span><span class="grow"></span><button class="btn small" data-act="close-modal">离开商店 (Esc)</button>`,
  };
}

function stateSeasonOk(season: Season, greenhouse: boolean, cropId: string): boolean {
  return greenhouse || isCropInSeason(cropId, season);
}

function panelTackle(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const list: { id: string; desc: string }[] = [
    { id: 'flowerpot', desc: '装着雏菊的可爱花盆，让农场更有生气。' },
    { id: 'lantern', desc: '夜晚会发出暖黄色光芒的庭园灯笼。' },
    { id: 'bench', desc: '适合在夕阳下发呆的长椅，坐下可恢复少量体力。' },
    { id: 'scarecrow', desc: '戴着草帽的守望者，是农场里最忠实的伙伴。' },
  ];
  const cards = list.map((x) => buyCard(g, x.id, x.desc, g.buyPrice(x.id)));
  cards.push(`<div class="buy-card"><div class="bi">🎣</div><div class="bt"><div class="bn">鱼竿强化</div><div class="bd">强化鱼竿可在制作面板（B）用木材、铁锭与水晶打造，上钩窗口更长，鱼儿更温顺。</div></div></div>`);
  cards.push(`<div class="buy-card"><div class="bi">🐟</div><div class="bt"><div class="bn">鱼类收购 +15%</div><div class="bd">本店收购任何鱼类、河虾、鱿鱼等水产，售价比别处高 15%。</div></div></div>`);
  return {
    title: SHOP_INFO.tackle.title, icon: SHOP_INFO.tackle.icon, sub: SHOP_INFO.tackle.quote, cls: 'wide',
    body: `<div class="shop-layout"><div class="shop-list">${cards.join('')}</div>${sellPanel(ui, 1.15, '鱼类与水产按 115% 价格收购，其他物品按原价。')}</div>`,
    footer: `<span class="small-note">🪙 当前金币 ${s.gold}</span><span class="grow"></span><button class="btn small" data-act="close-modal">离开商店 (Esc)</button>`,
  };
}

function panelTavern(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const cards = COOK_RECIPES.map((r) => {
    const def = ITEMS[r.output];
    const buffTxt = def.buff ? ` · 祝福 ${Math.round(def.buff.duration)} 秒` : '';
    return buyCard(g, r.output, `${def.desc}（⚡ +${def.energy ?? 0}${buffTxt}）`, g.buyPrice(r.output));
  });
  return {
    title: SHOP_INFO.tavern.title, icon: SHOP_INFO.tavern.icon, sub: SHOP_INFO.tavern.quote, cls: 'wide',
    body: `<div class="banner"><span>🍲</span><div><b>料理可以补充体力并获得临时祝福</b>：购买后按右键或 Q 食用。也可以回家在厨房自己烹饪。</div></div>
      <div class="shop-layout"><div class="shop-list">${cards.join('')}</div>${sellPanel(ui, 1, '酒馆按原价收购食材与料理，鱼类建议卖给阿澜鱼具店。')}</div>`,
    footer: `<span class="small-note">🪙 当前金币 ${s.gold}</span><span class="grow"></span><button class="btn small" data-act="close-modal">离开商店 (Esc)</button>`,
  };
}

function panelBlacksmith(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const tools: (keyof typeof TOOL_SHORT)[] = ['pickaxe', 'axe', 'can', 'rod', 'hoe'];
  const cards = tools.map((tool) => {
    const tier = s.toolTiers[tool] ?? 0;
    const path = TOOL_UPGRADE_PATHS[tool];
    const next = path[tier];
    if (!next) {
      const maxName = TOOL_NAMES[tool][Math.min(tier, TOOL_NAMES[tool].length - 1)];
      const desc = tool === 'hoe' ? '锄头已经足够称手，不需要再升级。' : '这件工具已经达到最高等级。';
      return `<div class="recipe-card"><div class="recipe-top"><div class="ri">✅</div><div><div class="rn">${esc(maxName)}</div><div class="rd">${esc(desc)}</div></div></div></div>`;
    }
    const canMat = hasIngredients(s.inventory, next.ingredients);
    const canGold = s.gold >= next.price;
    const can = canMat && canGold;
    return `<div class="recipe-card ${can ? 'can' : ''}">
      <div class="recipe-top"><div class="ri">⚒️</div><div><div class="rn">${esc(next.name)} <span class="chip" style="font-size:10px;padding:1px 6px">${esc(TOOL_SHORT[tool])} Lv${tier + 1} → ${tier + 2}</span></div><div class="rd">${esc(next.desc)}</div></div>
        <div class="rprice"><span class="price-tag ${canGold ? '' : 'cant'}">🪙 ${next.price}</span><button class="btn tiny ${can ? 'primary' : ''} ${can ? '' : 'disabled'}" data-act="upgrade-tool" data-tool="${tool}">打造升级</button></div></div>
      ${ingredientChips(g, next.ingredients)}
      <div class="small-note">当前：${esc(toolTierLabel(g, tool))}${canMat ? ' · 材料齐全' : ' · 材料不足'}${canGold ? '' : ' · 金币不足'}</div>
    </div>`;
  });
  return {
    title: SHOP_INFO.blacksmith.title, icon: SHOP_INFO.blacksmith.icon, sub: SHOP_INFO.blacksmith.quote, cls: 'wide',
    body: `<div class="banner"><span>🛠️</span><div><b>两条升级路线</b>：可以在这里花金币请铁匠打造（同时消耗材料），也可以按 B 在制作面板用纯材料自制。</div></div>
      <div class="shop-layout"><div class="recipe-grid" style="grid-template-columns:1fr">${cards.join('')}</div>${sellPanel(ui, 1, '铁匠铺按原价收购矿石、金属锭与其他材料。')}</div>`,
    footer: `<span class="small-note">🪙 当前金币 ${s.gold}</span><span class="grow"></span><button class="btn small" data-act="close-modal">离开商店 (Esc)</button>`,
  };
}

function panelCarpenter(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const buildCards = BUILDINGS.map((def) => {
    const st = g.buildingState(def.id);
    const canMat = hasIngredients(s.inventory, def.ingredients);
    const canGold = s.gold >= def.price;
    const can = st !== 'maxed' && canMat && canGold;
    let status = '';
    if (def.kind === 'place') {
      const placed = s.placed.filter((p) => p.type === def.placeType).length;
      status = `已建 ${placed}/${def.max ?? 1}`;
    } else if (def.flag === 'houseLevel') status = `当前 Lv${s.flags.houseLevel}/${def.max ?? 2}`;
    else if (def.flag === 'farmExpansion') status = s.flags.farmExpansion ? '已扩建' : '10×10 农田';
    else if (def.flag === 'greenhouse') status = s.flags.greenhouse ? '已修复' : '尚未修复';
    const btnLabel = st === 'maxed' ? '已完成' : def.kind === 'place' ? `购买并选址 · 🪙 ${def.price}` : `立即动工 · 🪙 ${def.price}`;
    return `<div class="recipe-card ${can ? 'can' : ''}">
      <div class="recipe-top"><div class="ri">${def.icon}</div><div><div class="rn">${esc(def.name)} <span class="chip" style="font-size:10px;padding:1px 6px">${esc(status)}</span></div><div class="rd">${esc(def.desc)}</div></div>
        <div class="rprice"><span class="price-tag ${canGold ? '' : 'cant'}">🪙 ${def.price}</span><button class="btn tiny ${can ? 'primary' : ''} ${can || st === 'maxed' ? '' : 'disabled'}" data-act="buy-building" data-id="${def.id}">${btnLabel}</button></div></div>
      ${ingredientChips(g, def.ingredients)}
    </div>`;
  });
  const decorIds = Object.keys(DECOR_PRICES) as (keyof typeof DECOR_PRICES)[];
  const decorCards = decorIds.map((type) => {
    const price = DECOR_PRICES[type]!;
    const def = ITEMS[type];
    if (!def) return '';
    const count = s.placed.filter((p) => p.type === type).length;
    const cant = s.gold < price;
    return `<div class="buy-card"><div class="bi">${def.icon}</div><div class="bt"><div class="bn">${esc(def.name)} <span class="chip" style="font-size:10px;padding:1px 6px">已有 ${count}</span></div><div class="bd">${esc(def.desc)}</div></div>
      <div class="bp"><span class="price-tag ${cant ? 'cant' : ''}">🪙 ${price}</span><button class="btn tiny ${cant ? 'disabled' : 'primary'}" data-act="buy-decor" data-type="${type}">购买并放置</button></div></div>`;
  });
  return {
    title: SHOP_INFO.carpenter.title, icon: SHOP_INFO.carpenter.icon, sub: SHOP_INFO.carpenter.quote, cls: 'wide',
    body: `<div class="banner"><span>🏗️</span><div><b>购买建筑与装饰后进入选址模式</b>：移动鼠标到合适位置，左键或 E 确认，R 旋转，右键 / ESC 取消并全额退款。</div></div>
      <div class="section-title">农场建设</div>
      <div class="recipe-grid">${buildCards.join('')}</div>
      <div class="section-title">农场装饰</div>
      <div class="shop-list">${decorCards.join('')}</div>`,
    footer: `<span class="small-note">🪙 当前金币 ${s.gold} · 材料不足时按钮无效</span><span class="grow"></span><button class="btn small" data-act="close-modal">离开工坊 (Esc)</button>`,
  };
}

function panelShipping(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const sel = ui.selInv != null ? s.inventory[ui.selInv] ?? null : null;
  const def = sel ? getItem(sel.id) : null;
  const canSell = !!def && def.sell > 0 && def.category !== 'tool';
  const totalAll = s.inventory.reduce((sum, stk) => {
    if (!stk) return sum;
    const d = getItem(stk.id);
    if (d.sell <= 0 || d.category === 'tool') return sum;
    return sum + g.sellPrice(stk.id, 1) * stk.count;
  }, 0);
  const filters: [string, string][] = [['all', '全部'], ['fish', '鱼类水产'], ['crop', '作物与果实'], ['forage', '采集物'], ['ore', '矿石与材料'], ['food', '料理']];
  const filterTotals = filters.map(([f]) => {
    let t = 0;
    for (const stk of s.inventory) {
      if (!stk) continue;
      const d = getItem(stk.id);
      if (d.sell <= 0 || d.category === 'tool') continue;
      if (!sellFilter(f)(d)) continue;
      t += g.sellPrice(stk.id, 1) * stk.count;
    }
    return t;
  });
  return {
    title: SHOP_INFO.shipping.title, icon: SHOP_INFO.shipping.icon, sub: SHOP_INFO.shipping.quote, cls: 'wide',
    body: `<div class="banner"><span>📦</span><div><b>出货箱按原价收购背包里的物品</b>：点选物品后卖出，或者按分类一键卖出。鱼类卖给阿澜鱼具店更划算（+15%）。</div></div>
      <div class="inv-layout">
        <div>
          <div class="inv-col-title"><span>🎒 背包（${s.inventory.filter(Boolean).length}/${INV_SIZE}）</span><small>点击选中要出售的物品</small></div>
          <div class="slot-grid">${invGrid(ui, 'inv-click')}</div>
          <div class="hotbar-sep"></div>
          <div class="section-title" style="margin-top:4px">一键出售</div>
          <div class="sell-btns">
            ${filters.map(([f, label], i) => `<button class="btn small ${filterTotals[i] > 0 ? '' : 'disabled'}" data-act="sell-all" data-bonus="1" data-filter="${f}">${label} +${filterTotals[i]}</button>`).join('')}
          </div>
        </div>
        <div class="detail-card">
          <div class="detail-head"><div class="detail-icon">${def ? def.icon : '📦'}</div><div><div class="detail-name">${def ? esc(def.name) : '选择一件物品'}</div><div class="detail-cat">${sel ? `共 ${sel.count} 个 · 单价 ${g.sellPrice(sel.id, 1)} 金币` : '出售后立即获得金币'}</div></div></div>
          <div class="detail-desc">${def && sel ? esc(def.desc) : '点击左侧背包中的物品，再点下面的按钮卖出；工具无法出售。'}</div>
          <div class="kv-row"><span>全部可售物品总值</span><b style="color:#9b6a19">🪙 ${totalAll}</b></div>
          <div class="detail-actions">
            <button class="btn small warm ${canSell ? '' : 'disabled'}" data-act="sell-slot" data-i="${ui.selInv ?? -1}" data-bonus="1">💰 卖出选中${canSell ? `（+${g.slotSellValue(ui.selInv!, 1)}）` : ''}</button>
          </div>
          <div class="small-note">今日已入账：🪙 ${s.dailyEarnings}</div>
        </div>
      </div>`,
    footer: `<span class="small-note">🪙 当前金币 ${s.gold}</span><span class="grow"></span><button class="btn small" data-act="close-modal">关上出货箱 (Esc)</button>`,
  };
}

function sellFilter(key: string): (def: ItemDef) => boolean {
  switch (key) {
    case 'fish': return (d) => d.category === 'fish' || d.category === 'animal';
    case 'crop': return (d) => d.category === 'crop';
    case 'forage': return (d) => d.category === 'forage';
    case 'ore': return (d) => d.category === 'ore' || d.category === 'material';
    case 'food': return (d) => d.category === 'food';
    default: return () => true;
  }
}
export { sellFilter };

export function panelShop(ui: UI, shop: string): PanelResult {
  switch (shop) {
    case 'grocery': return panelGrocery(ui);
    case 'tackle': return panelTackle(ui);
    case 'tavern': return panelTavern(ui);
    case 'blacksmith': return panelBlacksmith(ui);
    case 'carpenter': return panelCarpenter(ui);
    case 'shipping': return panelShipping(ui);
    default: return panelGrocery(ui);
  }
}

// ── crafting / cooking / smelting ─────────────────────────
export function panelCraft(ui: UI, tab0?: string): PanelResult {
  const g = ui.game!;
  const tab = tab0 === 'cook' || tab0 === 'smelt' ? tab0 : 'craft';
  const s = g.state;
  const tabsHtml = `<div class="tabs" role="tablist" aria-label="制作分类">
    <button class="tab ${tab === 'craft' ? 'on' : ''}" type="button" role="tab" aria-selected="${tab === 'craft'}" data-act="craft-tab" data-tab="craft">${icon('hammer')} 制作与升级</button>
    <button class="tab ${tab === 'cook' ? 'on' : ''}" type="button" role="tab" aria-selected="${tab === 'cook'}" data-act="craft-tab" data-tab="cook">${icon('cook')} 厨房烹饪</button>
    <button class="tab ${tab === 'smelt' ? 'on' : ''}" type="button" role="tab" aria-selected="${tab === 'smelt'}" data-act="craft-tab" data-tab="smelt">${icon('flame')} 熔炉熔炼</button>
  </div>`;
  let content = '';
  if (tab === 'cook') {
    content = `<div class="recipe-grid">${COOK_RECIPES.map((r) => {
      const out = ITEMS[r.output];
      const can = hasIngredients(s.inventory, r.ingredients);
      const buff = out.buff ? ` · ✨ ${out.buff.type === 'speed' ? '迅捷' : out.buff.type === 'fishing' ? '渔获祝福' : '矿脉祝福'} ${Math.round(out.buff.duration)}s` : '';
      return `<div class="recipe-card ${can ? 'can' : ''}">
        <div class="recipe-top"><div class="ri">${out.icon}</div><div><div class="rn">${esc(out.name)}</div><div class="rd">⚡ 恢复 ${out.energy ?? 0} 体力${buff} · 售价 ${out.sell}</div></div>
          <div class="rprice"><button class="btn tiny ${can ? 'primary' : ''} ${can ? '' : 'disabled'}" data-act="cook" data-id="${r.id}">烹饪</button></div></div>
        ${ingredientChips(g, r.ingredients)}
      </div>`;
    }).join('')}</div>
    <div class="small-note" style="margin-top:10px">做好的料理会放进背包，按右键或 Q 食用即可恢复体力并获得祝福。做 3 个小麦就能烤面包，番茄 + 胡萝卜 + 白萝卜可以做蔬菜沙拉。</div>`;
  } else if (tab === 'smelt') {
    content = `<div class="recipe-grid">${SMELT_RECIPES.map((r) => {
      const out = ITEMS[r.output];
      const can = hasIngredients(s.inventory, r.ingredients);
      return `<div class="recipe-card ${can ? 'can' : ''}">
        <div class="recipe-top"><div class="ri">${out.icon}</div><div><div class="rn">${esc(out.name)} ×${r.outputCount}</div><div class="rd">${esc(out.desc)}</div></div>
          <div class="rprice"><button class="btn tiny ${can ? 'primary' : ''} ${can ? '' : 'disabled'}" data-act="smelt" data-id="${r.id}">熔炼</button></div></div>
        ${ingredientChips(g, r.ingredients)}
      </div>`;
    }).join('')}</div>
    <div class="small-note" style="margin-top:10px">矿石来自矿洞（十字镐敲碎矿脉），熔炼需要木材作燃料。放置熔炉后靠近按 E 也能打开这一页。</div>`;
  } else {
    content = `<div class="recipe-grid">${CRAFT_RECIPES.map((r) => {
      const canMat = hasIngredients(s.inventory, r.ingredients);
      let icon = r.icon;
      let title = r.name;
      let desc = r.desc;
      let can = canMat;
      let btn = '制作';
      if (r.upgrade) {
        const tool = r.upgrade.tool;
        const cur = s.toolTiers[tool] ?? 0;
        const target = r.upgrade.tier;
        const outDef = ITEMS[tool === 'can' ? 'watering_can' : tool === 'rod' ? 'fishing_rod' : (tool === 'hoe' ? 'hoe' : tool)];
        icon = outDef?.icon ?? r.icon;
        title = r.name;
        desc = r.desc;
        if (cur >= 2) { can = false; btn = '已满级'; }
        else if (cur + 1 !== target) { can = false; btn = '需先升上一级'; }
        else btn = '升级';
      }
      return `<div class="recipe-card ${can ? 'can' : ''}">
        <div class="recipe-top"><div class="ri">${icon}</div><div><div class="rn">${esc(title)}</div><div class="rd">${esc(desc)}</div></div>
          <div class="rprice"><button class="btn tiny ${can ? 'primary' : ''} ${can ? '' : 'disabled'}" data-act="craft" data-id="${r.id}">${btn}</button></div></div>
        ${ingredientChips(g, r.ingredients)}
      </div>`;
    }).join('')}</div>
    <div class="small-note" style="margin-top:10px">制作会消耗背包中的材料并把成品放进背包；工具升级失败时材料不会扣除。放置工作台后靠近按 E 也能打开这一页。</div>`;
  }
  return {
    title: '制作 · 烹饪 · 熔炼', icon: '🛠️', sub: '按 B 随时打开 · 点击卡片右下角按钮制作', cls: 'wide',
    body: `${tabsHtml}${content}`,
    footer: `<span class="small-note">🪙 ${s.gold} 金币 · 已制作/升级 ${s.stats.itemsCrafted} 次</span><span class="grow"></span><button class="btn small" data-act="close-modal">关闭 (Esc)</button>`,
  };
}

// ── NPC dialogue ──────────────────────────────────────────
export interface DialogueData {
  npcId: string;
  text: string;
  reaction?: string | null;
  giftLabel?: string;
  giftDelta?: number;
}

export function heartsHtml(aff: number): string {
  let html = '<div class="hearts">';
  for (let i = 0; i < 10; i++) {
    const full = aff >= (i + 1) * 10;
    const half = !full && aff >= i * 10 + 5;
    html += `<span class="h ${full || half ? 'on' : ''}" style="${half && !full ? 'opacity:.55' : ''}">${full || half ? '♥' : '♡'}</span>`;
  }
  html += `<small>${Math.round(aff)}/100 好感</small></div>`;
  return html;
}

export function panelDialogue(ui: UI, data: DialogueData): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const def = NPC_MAP[data.npcId];
  const st = s.npcs[data.npcId];
  const status = npcStatusAt(def, g.hour());
  let reactLine = '';
  if (data.reaction && data.giftLabel) {
    const d = data.giftDelta ?? 0;
    reactLine = `<span class="react">🎁 送出了「${esc(data.giftLabel)}」 · ${esc(data.reaction)}（好感 ${d >= 0 ? '+' : ''}${d}）</span>`;
  }
  // gift items: any non-tool item stack
  const giftSlots: string[] = [];
  for (let i = 0; i < s.inventory.length; i++) {
    const stk = s.inventory[i];
    if (!stk) continue;
    const d = getItem(stk.id);
    if (d.category === 'tool') continue;
    giftSlots.push(slotHtml(stk, { act: 'gift-npc', i, attr: ` data-npc="${data.npcId}"`, title: `送出 ${d.name}` }));
  }
  const giftHtml = st.giftedToday
    ? `<div class="empty-note">今天已经送过${esc(def.name)}礼物了，明天再来吧。</div>`
    : giftSlots.length
      ? `<div class="gift-grid">${giftSlots.join('')}</div><div class="small-note" style="margin-top:6px">点击一件物品送出（每天只能送一次，工具不可送）。</div>`
      : `<div class="empty-note">背包里没有可以送的物品。</div>`;
  const loves = def.loves.map((id) => `<span class="chip green">${ITEMS[id]?.icon ?? '💝'} ${esc(ITEMS[id]?.name ?? id)}</span>`).join('');
  const likes = def.likes.map((id) => `<span class="chip">${ITEMS[id]?.icon ?? '💚'} ${esc(ITEMS[id]?.name ?? id)}</span>`).join('');
  const dislikes = def.dislikes.map((id) => `<span class="chip red">${ITEMS[id]?.icon ?? '💔'} ${esc(ITEMS[id]?.name ?? id)}</span>`).join('');

  // quest panel
  const qi = g.npcs.questInfo(s, data.npcId);
  const q = def.quest;
  const qItem = getItem(q.itemId);
  let questHtml = '';
  if (qi.status === 'done') {
    questHtml = `<div class="quest-box"><div class="quest-title">✅ ${esc(q.title)}</div><div class="quest-desc">${esc(def.dialogues.questComplete)}</div><div class="quest-rewards"><span class="chip green">已完成</span><span class="chip gold">🪙 +${q.rewardGold}</span></div></div>`;
  } else if (qi.status === 'offer') {
    questHtml = `<div class="quest-box">
      <div class="quest-title">📜 ${esc(q.title)}</div>
      <div class="quest-desc">${esc(def.dialogues.questOffer)}<br><span class="muted">${esc(q.desc)}</span></div>
      <div class="ings"><span class="ing ${qi.have >= q.count ? '' : 'no'}">${qItem.icon} ${esc(qItem.name)} ${qi.have}/${q.count}</span></div>
      <div class="quest-rewards"><span class="chip gold">🪙 ${q.rewardGold} 金币</span><span class="chip red">♥ 好感 +${q.rewardAffection}</span></div>
      <button class="btn small primary" data-act="quest-accept" data-npc="${data.npcId}">接下这个委托</button>
      <div class="small-note">最多同时进行 3 个委托。接取后集齐物品再回来交付即可。</div>
    </div>`;
  } else {
    const c = qi.commission!;
    const pct = Math.min(100, Math.round((qi.have / c.count) * 100));
    questHtml = `<div class="quest-box">
      <div class="quest-title">📜 ${esc(c.title)} <span class="chip" style="font-size:10.5px;padding:1px 7px">${qi.status === 'ready' ? '可交付' : '进行中'}</span></div>
      <div class="quest-desc">${esc(def.dialogues.questProgress)}</div>
      <div class="ings"><span class="ing ${qi.have >= c.count ? '' : 'no'}">${qItem.icon} ${esc(qItem.name)} ${qi.have}/${c.count}</span></div>
      <div class="goal-prog"><div class="bar"><i style="width:${pct}%"></i></div><span>${qi.have}/${c.count}</span></div>
      <div class="quest-rewards"><span class="chip gold">🪙 ${c.rewardGold} 金币</span><span class="chip red">♥ 好感 +${c.rewardAffection}</span></div>
      <button class="btn small ${qi.status === 'ready' ? 'primary pulse' : 'disabled'}" data-act="quest-turnin" data-npc="${data.npcId}">${qi.status === 'ready' ? '交付委托并领取奖励' : '物品还不够'}</button>
    </div>`;
  }

  const body = `
    <div class="npc-hero">
      <div class="npc-ava" style="background:${def.color}">${esc(def.name.slice(0, 1))}</div>
      <div class="npc-info">
        <div class="npc-name">${esc(def.name)} <span class="tag">${esc(def.title)}</span><span class="tag">${esc(def.personality)}</span></div>
        <div class="npc-title">${status.active ? '📍 ' + esc(status.text) : '💤 ' + esc(status.text)} · 今日委托接取上限 3</div>
        ${heartsHtml(st.affection)}
      </div>
    </div>
    <div class="bubble">${esc(data.text)}${reactLine}</div>
    <div class="dlg-grid">
      <div class="panel-soft">
        <h4>${icon('gift')} 送礼 <small>${st.giftedToday ? '今日已送' : '每日一次'}</small></h4>
        ${giftHtml}
        <div class="likes-row">${loves}${likes}${dislikes}</div>
        <div class="small-note" style="margin-top:6px">${def.bio}</div>
      </div>
      <div class="panel-soft">
        <h4>${icon('clipboard')} 居民委托 <small>${esc(q.title)}</small></h4>
        ${questHtml}
      </div>
    </div>`;
  return {
    title: `${def.name} · ${def.title}`, icon: '💬', cls: 'wide', sub: `与${def.name}交谈 · 送礼与委托`,
    body,
    footer: `<button class="btn small primary" data-act="talk-npc" data-npc="${data.npcId}">${icon('chat')} 再聊几句</button><span class="small-note">每天第一次交谈会提升好感</span><span class="grow"></span><button class="btn small" data-act="close-modal">告别 (Esc)</button>`,
  };
}

// ── animals ───────────────────────────────────────────────
export function panelAnimals(ui: UI, kind: 'coop' | 'barn'): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const isCoop = kind === 'coop';
  const count = g.animals.count(kind, s);
  const cap = g.animals.capacity(kind, s);
  const hay = countItem(s.inventory, 'hay');
  const list = s.animals.filter((a) => ANIMALS[a.type].kind === kind);
  const cards = list.map((a) => {
    const def = ANIMALS[a.type];
    const baby = a.age < def.adultDays;
    const grown = Math.max(0, def.adultDays - a.age);
    return `<div class="animal-card">
      <div class="a-top">
        <div class="a-ico">${def.icon}</div>
        <div><div class="a-name">${esc(a.name)} <span class="chip" style="font-size:10px;padding:1px 6px">${esc(def.name)}</span></div>
        <div class="a-meta">${baby ? `幼年 · 约 ${grown} 天后成年` : '成年'} · 产出 ${esc(def.productName)}</div></div>
      </div>
      <div class="a-bar"><span>♥ 好感</span><div class="bar"><i style="width:${a.affection}%"></i></div><span>${Math.round(a.affection)}</span></div>
      <div class="a-status">
        <span class="chip ${a.fedToday ? 'green' : 'red'}">${a.fedToday ? '🌾 今日已喂' : '🍽️ 还未喂食'}</span>
        <span class="chip ${a.pettedToday ? 'green' : ''}">${a.pettedToday ? '💗 今日已抚摸' : '🤚 等待抚摸'}</span>
        <span class="chip ${a.produceReady ? 'gold' : ''}">${a.produceReady ? `✨ 可收取${esc(def.productName)}` : baby ? '🍼 尚不能产出' : '⏳ 暂无产出'}</span>
        ${a.affection >= 85 ? '<span class="chip gold">💞 好感 ≥85：产出翻倍</span>' : ''}
      </div>
      <div class="a-actions">
        <button class="btn small ${a.fedToday ? 'disabled' : 'primary'}" data-act="animal-feed" data-id="${a.id}">🌾 喂食</button>
        <button class="btn small ${a.pettedToday ? 'disabled' : ''}" data-act="animal-pet" data-id="${a.id}">💗 抚摸</button>
        <button class="btn small warm ${a.produceReady && !baby ? '' : 'disabled'}" data-act="animal-collect" data-id="${a.id}">🧺 收取</button>
      </div>
    </div>`;
  }).join('');
  const buyList = ANIMAL_LIST.filter((d) => d.kind === kind);
  const full = count >= cap;
  const buyCards = buyList.map((def) => {
    const cant = s.gold < def.price || full;
    return `<div class="buy-animal">
      <div class="bi">${def.icon}</div>
      <div class="bn">${esc(def.name)}</div>
      <div class="bd">${esc(def.desc)}</div>
      <div class="small-note">${def.adultDays} 天成年 · 产出 ${esc(def.productName)}</div>
      <button class="btn small ${cant ? 'disabled' : 'primary'}" data-act="animal-buy" data-type="${def.type}">🪙 ${def.price} 领养</button>
    </div>`;
  }).join('');
  const body = `
    <div class="banner"><span>${isCoop ? '🐔' : '🐄'}</span><div><b>${isCoop ? '鸡舍' : '谷仓'}容量 ${count}/${cap}</b>：每天喂 1 份干草（背包里有 <b>${hay}</b> 份）+ 好感，抚摸也有助于提升好感；成年且喂食后每天会产出${isCoop ? '鸡蛋 / 鸭蛋' : '牛奶 / 羊毛 / 羊奶'}，好感达到 85 时产出翻倍。没喂食的动物隔天会掉好感。</div></div>
    <div class="section-title">住在${isCoop ? '鸡舍' : '谷仓'}里的小伙伴（${list.length}）</div>
    ${list.length ? `<div class="animal-grid">${cards}</div>` : `<div class="empty-note">${isCoop ? '鸡舍' : '谷仓'}里还空空荡荡的，可以在下面领养几只小动物陪伴农场。</div>`}
    <div class="section-title">领养新伙伴（${isCoop ? '每座新鸡舍可多养 3 只' : '每座新畜棚可多养 3 头'}）</div>
    <div class="buy-animal-row">${buyCards}</div>`;
  return {
    title: isCoop ? '鸡舍管理' : '谷仓管理', icon: isCoop ? '🐔' : '🐄', sub: `${count}/${cap} 只 · 背包干草 ${hay} 份`, cls: 'wide',
    body,
    footer: `<span class="small-note">🪙 ${s.gold} 金币 · 容量上限 = 基础 + 每座新建${isCoop ? '鸡舍' : '畜棚'} 3 个位置</span><span class="grow"></span><button class="btn small" data-act="close-modal">关闭 (Esc)</button>`,
  };
}

// ── home ──────────────────────────────────────────────────
export function panelHome(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const crops = g.farming.cropCount();
  const species = Object.keys(s.fishRecord).length;
  const buffsHtml = s.buffs.length
    ? s.buffs.map((b) => `<span class="chip ${b.type === 'speed' ? '' : b.type === 'fishing' ? 'blue' : 'green'}">${b.type === 'speed' ? '👟 迅捷' : b.type === 'fishing' ? '🎣 渔获祝福' : '⛏️ 矿脉祝福'} ×${b.mult} · ${Math.ceil(b.remaining)}s</span>`).join('')
    : '<span class="small-note">目前没有任何临时祝福，睡一觉会自动清除。</span>';
  const body = `
    <div class="banner"><span>🏡</span><div><b>${esc(s.player.name)} 的农舍 · Lv${s.flags.houseLevel}</b>：最大体力 ${s.maxEnergy} · 已游玩 ${s.stats.daysPlayed} 天 · 累计收入 ${s.stats.totalEarned} 金币。好好休息，明天又是充满希望的一天。</div></div>
    <div class="tile-cards">
      <div class="info-card">
        <div class="ic-top"><div class="ic-ico">🌙</div><div><div class="ic-name">上床睡觉</div><div class="ic-sub">结算今天 · 进入明天</div></div></div>
        <div class="ic-desc">结束今天：浇过水的作物会生长，动物结算产出与成长，天气刷新，体力和水壶回满，并自动保存。确认后会立即进入次日清晨。</div>
        <div class="ic-actions"><button class="btn small primary" type="button" data-act="sleep">${icon('moon')} 睡觉（结算并保存）</button></div>
      </div>
      <div class="info-card">
        <div class="ic-top"><div class="ic-ico">🍳</div><div><div class="ic-name">厨房</div><div class="ic-sub">用收获的食材做料理</div></div></div>
        <div class="ic-desc">6 道料理：蔬菜沙拉、炒鸡蛋、鱼汤、烤鱼、面包、水果派。料理能恢复体力并带来祝福。</div>
        <div class="ic-actions"><button class="btn small" type="button" data-act="open-craft" data-tab="cook">${icon('cook')} 打开厨房烹饪</button></div>
      </div>
      <div class="info-card">
        <div class="ic-top"><div class="ic-ico">🧰</div><div><div class="ic-name">农场储物箱</div><div class="ic-sub">放在农舍旁的 20 格箱子</div></div></div>
        <div class="ic-desc">初始有木材 ×6、石头 ×4，可以在箱子与背包之间自由转移物品。</div>
        <div class="ic-actions"><button class="btn small" type="button" data-act="open-chest" data-uid="farm_chest">${icon('box')} 打开储物箱</button></div>
      </div>
      <div class="info-card">
        <div class="ic-top"><div class="ic-ico">📊</div><div><div class="ic-name">农场概况</div><div class="ic-sub">今天的小成就</div></div></div>
        <div class="ic-desc">已开垦 ${s.stats.tilled} 格 · 田里作物 ${crops} 株 · 动物 ${s.animals.length} 只 · 鱼类图鉴 ${species}/13 · 今日入账 ${s.dailyEarnings} 金币。</div>
        <div class="ic-actions"><button class="btn small" type="button" data-act="open-goals">${icon('target')} 查看目标与委托</button></div>
      </div>
      <div class="info-card" style="grid-column:1/-1">
        <div class="ic-top"><div class="ic-ico">✨</div><div><div class="ic-name">当前祝福</div><div class="ic-sub">持续时间内生效</div></div></div>
        <div class="detail-meta">${buffsHtml}</div>
      </div>
    </div>`;
  return {
    title: '农舍', icon: '🏡', sub: `${esc(SEASONS[s.season].full)} 第 ${s.day} 天 · ${WEATHER_INFO[s.weather].name} · 🪙 ${s.gold}`,
    body,
    footer: `<button class="btn small" type="button" data-act="save-now">${icon('save')} 保存进度</button><span class="grow"></span><button class="btn small primary" type="button" data-act="sleep">${icon('moon')} 睡觉</button><button class="btn small" type="button" data-act="close-modal">离开 (Esc)</button>`,
  };
}

// ── mine ──────────────────────────────────────────────────
export function panelMine(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const inMine = g.world.inMine;
  const cur = g.world.mineLayer;
  const layerSub = ['准入：无需工具', '准入：铜镐', '准入：铁镐'];
  const layerDesc = [
    '浅层矿脉盛产石头与铜矿，偶尔能敲到铁矿。是打造第一把铜镐的材料来源。',
    '深层矿脉藏着大量铁矿与金矿，也有少量水晶。矿石更坚硬，建议先升级镐子。',
    '水晶矿洞遍布水晶簇与稀有宝石，还有富金矿。这里是全农场最值钱的矿层。',
  ];
  const cards = [0, 1, 2].map((layer) => {
    const can = canEnterLayer(layer, s.toolTiers);
    const total = g.mining.nodes[layer].length;
    const alive = g.mining.aliveNodes(layer).length;
    const here = inMine && cur === layer;
    return `<div class="info-card ${can ? '' : 'locked'} ${here ? 'here' : ''}">
      <div class="ic-top"><div class="ic-ico">${layer === 0 ? '⛏️' : layer === 1 ? '🪨' : '💎'}</div><div><div class="ic-name">第 ${layer + 1} 层 · ${esc(g.mining.layerNames[layer])}</div><div class="ic-sub">${layerSub[layer]} · 存活矿脉 ${alive}/${total}</div></div></div>
      <div class="ic-desc">${layerDesc[layer]}</div>
      <div class="ic-actions">
        ${here
    ? `<button class="btn small warm" type="button" data-act="mine-leave">${icon('arrowLeft')} 乘升降梯离开矿洞</button>`
    : can
      ? `<button class="btn small primary" type="button" data-act="enter-mine" data-layer="${layer}">${inMine ? '沿绳梯前往' : '进入'}第 ${layer + 1} 层</button>`
      : `<button class="btn small disabled" type="button" data-act="enter-mine" data-layer="${layer}">${icon('lock')} ${layer === 1 ? '需要铜镐' : '需要铁镐'}</button>`}
      </div>
      ${!can ? `<div class="small-note">${icon('lock')} ${esc(lockHint(layer))}</div>` : ''}
    </div>`;
  }).join('');
  const body = `
    ${inMine ? `<div class="banner"><span>🕯️</span><div><b>你正在矿洞第 ${cur + 1} 层</b>：选中十字镐（按数字键 3）并用左键点击矿石挥镐。浅层黑灰石头、铜矿橙红、铁矿灰蓝、金矿金黄、水晶淡蓝、宝石紫粉。每挥一次消耗 3 点体力。</div></div>` : ''}
    <div class="section-title">雾隐矿洞 · 三层矿脉（入口在山脚北侧）</div>
    <div class="tile-cards">${cards}</div>
    <div class="small-note" style="margin-top:10px">矿脉每天刷新；采到的矿石会以战利品形式弹跳出来，走近自动吸附到背包。矿石可以卖给铁匠铺，或在熔炉炼成金属锭（铜锭 ×3 铜矿 + 木材，铁锭 ×3 铁矿 + 木材，金锭 ×3 金矿 + 木材）。</div>`;
  return {
    title: '雾隐矿洞', icon: '⛰️', sub: inMine ? `当前位置：矿洞第 ${cur + 1} 层` : '选择要进入的矿层',
    body,
    footer: `<span class="small-note">⚡ 当前体力 ${Math.round(s.energy)}/${s.maxEnergy} · 当前镐子：${esc(TOOL_NAMES.pickaxe[Math.min(2, s.toolTiers.pickaxe ?? 0)])}</span><span class="grow"></span>${inMine ? `<button class="btn small warm" type="button" data-act="mine-leave">${icon('arrowLeft')} 离开矿洞</button>` : ''}<button class="btn small" type="button" data-act="close-modal">关闭 (Esc)</button>`,
  };
}

function canEnterLayer(layer: number, tiers: Record<string, number>): boolean {
  if (layer <= 0) return true;
  if (layer === 1) return (tiers.pickaxe ?? 0) >= 1;
  return (tiers.pickaxe ?? 0) >= 2;
}

function lockHint(layer: number): string {
  return layer === 1 ? '需要铜镐（在铁匠铺升级或在制作面板打造）' : layer === 2 ? '需要铁镐（铜镐的下一级）' : '';
}

// ── notice / board / shrine ───────────────────────────────
export interface NoticeData {
  title: string;
  lines: string[];
  offered?: boolean;
  canOffer?: boolean;
}

export function panelNotice(ui: UI, data: NoticeData, kind: 'notice' | 'board' | 'shrine'): PanelResult {
  const g = ui.game!;
  const lines = data.lines.map((l, i) => {
    const quote = kind === 'board' && i === data.lines.length - 1;
    return `<div class="notice-line${quote ? ' quote' : ''}"><span class="nl-ico">${icon(quote ? 'sparkle' : 'leaf')}</span><span class="nl-txt">${esc(l)}</span></div>`;
  }).join('');
  let extra = '';
  let foot = '';
  if (kind === 'shrine') {
    const offered = !!data.offered;
    const canOffer = !!data.canOffer;
    extra = `<div class="banner" style="margin-top:11px"><span>${offered ? '🌿' : '🎁'}</span><div>${offered ? '<b>森林的祝福</b>：之后每次在石龛前祈福可以恢复 <b>20 点体力</b>。' : '<b>需要一份供品</b>：野莓、海贝、蘑菇、水晶、苹果或蜜桃任意一份（放在背包里即可）。'}</div></div>`;
    foot = `<button class="btn small ${offered || canOffer ? 'primary' : 'disabled'}" type="button" data-act="shrine-offer">${icon('sparkle')} ${offered ? '祈福（+20 体力）' : '献上供品'}</button><span class="grow"></span><button class="btn small" type="button" data-act="close-modal">离开 (Esc)</button>`;
  } else {
    foot = `<span class="grow"></span><button class="btn small primary" data-act="close-modal">收起 (Esc)</button>`;
  }
  return {
    title: data.title, icon: kind === 'notice' ? '📬' : kind === 'board' ? '📋' : '🗿', sub: kind === 'shrine' ? '低语森林深处的古老石龛' : '雾隐小镇',
    cls: kind === 'board' ? 'wide' : '',
    body: `<div class="notice-lines">${lines}</div>${extra}`, footer: foot,
  };
}

// ── map ───────────────────────────────────────────────────
export function panelMap(ui: UI): PanelResult {
  const g = ui.game!;
  const p = g.playerPos;
  const zone = g.world.inMine ? '矿洞' : zoneNameAt(p.x, p.z);
  const legend: [string, string][] = [
    ['#e65a3e', '你的位置'], ['#c9674f', '农舍'], ['#d9a04b', '鸡舍'], ['#a5493b', '谷仓'],
    ['#7fb5c4', '温室'], ['#c88a55', '小镇商店'], ['#6fb3cc', '喷泉广场'], ['#55606e', '矿洞入口'],
    ['#8e7ad6', '古老石龛'], ['#548a60', '林间空地'],
  ];
  const npcLegend = Object.values(NPC_MAP).map((d) => `<div class="legend-item"><span class="legend-dot" style="background:${d.color}"></span>${esc(d.name)} · ${esc(d.title)}</div>`).join('');
  const body = `<div class="map-layout">
    <div class="map-wrap"><canvas id="minimap-canvas" width="960" height="960"></canvas></div>
    <div class="map-side">
      <div class="panel-soft"><h4>📍 当前位置 <small>${esc(SEASONS[g.state.season].full)} 第 ${g.state.day} 天</small></h4>
        <div class="small-note">你在 <b style="color:#3f6b4f">${esc(zone)}</b>（坐标 ${p.x.toFixed(0)}, ${p.z.toFixed(0)}）。彩色圆点是小城居民此刻所在的位置，红点是你。</div>
      </div>
      <div class="panel-soft"><h4>图例</h4><div class="legend">${legend.map(([c, n]) => `<div class="legend-item"><span class="legend-dot" style="background:${c}"></span>${n}</div>`).join('')}</div></div>
      <div class="panel-soft"><h4>小镇居民</h4><div class="legend">${npcLegend}</div></div>
      <div class="detail-actions"><button class="btn small primary" data-act="open-goals">🎯 目标与委托</button><button class="btn small" data-act="close-modal">关闭 (Esc)</button></div>
    </div>
  </div>`;
  return { title: '雾隐谷地图', icon: '🗺️', sub: '农场在西北 · 小镇在正北 · 森林与石龛在西南 · 湖泊在东北 · 海滩在东南', body, footer: '', hideGold: true };
}

function zoneNameAt(x: number, z: number): string {
  const zone = zoneAtSafe(x, z);
  return zone ? zoneLabel(zone) : '雾隐谷';
}

import { zoneAt as zoneAtRaw, ZONE_NAMES } from '../world/map';
function zoneAtSafe(x: number, z: number) { return zoneAtRaw(x, z); }
function zoneLabel(z: keyof typeof ZONE_NAMES): string { return ZONE_NAMES[z]; }

// ── goals & commissions ───────────────────────────────────
export function panelGoals(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const commissions = s.activeCommissions.length
    ? s.activeCommissions.map((c) => {
      const npc = NPC_MAP[c.npcId];
      const item = getItem(c.itemId);
      const have = countItem(s.inventory, c.itemId);
      const pct = Math.min(100, Math.round((have / c.count) * 100));
      return `<div class="goal-row ${have >= c.count ? 'done' : ''}">
        <div class="goal-ico">📜</div>
        <div class="goal-main">
          <div class="goal-title">${esc(c.title)} <span class="chip" style="font-size:10.5px;padding:1px 7px">${esc(npc.name)} · ${have >= c.count ? '可交付' : '进行中'}</span></div>
          <div class="goal-desc">需要 ${item.icon} ${esc(item.name)} ×${c.count} · 去小镇找${esc(npc.name)}交付</div>
          <div class="goal-prog"><div class="bar"><i style="width:${pct}%"></i></div><span>${have}/${c.count}</span></div>
        </div>
        <div class="goal-side"><span class="chip gold">🪙 ${c.rewardGold}</span><span class="chip red">♥ +${c.rewardAffection}</span></div>
      </div>`;
    }).join('')
    : `<div class="empty-note">还没有进行中的委托。去小镇和居民聊聊天，接下他们的小委托吧（最多同时 3 个）。</div>`;
  const goals = GOALS.map((goal) => {
    const val = s.stats[goal.stat] ?? 0;
    const claimed = s.claimedGoals.includes(goal.id);
    const done = val >= goal.target;
    const pct = Math.min(100, Math.round((val / goal.target) * 100));
    return `<div class="goal-row ${done ? 'done' : ''} ${claimed ? 'claimed' : ''}">
      <div class="goal-ico">${claimed ? '🏆' : done ? '🎁' : '🌱'}</div>
      <div class="goal-main">
        <div class="goal-title">${esc(goal.title)} ${claimed ? '<span class="chip green" style="font-size:10.5px;padding:1px 7px">已领取</span>' : ''}</div>
        <div class="goal-desc">${esc(goal.desc)}</div>
        <div class="goal-prog"><div class="bar"><i style="width:${pct}%"></i></div><span>${Math.min(val, goal.target)}/${goal.target}</span></div>
      </div>
      <div class="goal-side">
        ${claimed ? '<span class="chip">已完成</span>' : done ? `<button class="btn small warm pulse" data-act="claim-goal" data-id="${goal.id}">领取 🪙 ${goal.reward}</button>` : `<span class="chip gold">🪙 ${goal.reward}</span>`}
      </div>
    </div>`;
  }).join('');
  const body = `
    <div class="section-title">进行中的居民委托（${s.activeCommissions.length}/3）</div>
    ${commissions}
    <div class="section-title">农场目标与奖励</div>
    ${goals}`;
  return {
    title: '目标与委托', icon: '🎯', sub: `已完成目标 ${s.claimedGoals.filter((id) => GOALS.some((x) => x.id === id)).length}/${GOALS.length} · 已完成委托 ${s.completedCommissions.length}`,
    body,
    footer: `<span class="small-note">目标达成后点击“领取”获得金币，奖励会计入今日收入。</span><span class="grow"></span><button class="btn small" data-act="close-modal">关闭 (Esc)</button>`,
  };
}

// ── pause / help / settings ───────────────────────────────
export function panelPause(ui: UI): PanelResult {
  const g = ui.game!;
  const s = g.state;
  const mins = Math.floor(s.playSeconds / 60);
  const meta = `<div class="pause-meta">
    <span class="chip gold">🪙 ${s.gold} 金币</span>
    <span class="chip">${SEASONS[s.season].icon} ${SEASONS[s.season].full} 第 ${s.day} 天 · 第 ${s.year} 年</span>
    <span class="chip">⚡ ${Math.round(s.energy)}/${s.maxEnergy}</span>
    <span class="chip">⏱ 已玩 ${Math.floor(mins / 60)} 小时 ${mins % 60} 分</span>
    <span class="chip blue">🏡 农舍 Lv${s.flags.houseLevel}</span>
    ${s.flags.farmExpansion ? '<span class="chip green">🌾 16×16 农田</span>' : ''}
    ${s.flags.greenhouse ? '<span class="chip green">🏛️ 温室已修复</span>' : ''}
  </div>`;
  const confirm = ui.returnArm
    ? `<div class="banner banner-warn"><span>${icon('alert')}</span><div><b>确定要返回主菜单吗？</b>当前进度会先保存，之后可以在主菜单的“读取存档”里继续今天的农场生活。</div></div>`
    : '';
  const body = `${meta}${confirm}
    <div class="pause-grid">
      <button class="btn primary" type="button" data-act="close-modal">${icon('play')} 继续游戏（Esc）</button>
      <button class="btn" type="button" data-act="save-now">${icon('save')} 保存进度</button>
      <button class="btn" type="button" data-act="open-modal" data-kind="settings">${icon('sliders')} 设置（音量 · 画质 · 帧率）</button>
      <button class="btn" type="button" data-act="open-modal" data-kind="help">${icon('book')} 玩法帮助</button>
      <button class="btn" type="button" data-act="open-modal" data-kind="goals">${icon('target')} 目标与委托</button>
      ${ui.returnArm
    ? `<button class="btn warm pulse" type="button" data-act="return-menu-confirm">${icon('home')} 确认保存并返回主菜单</button><button class="btn ghost" type="button" data-act="return-menu-cancel">${icon('arrowLeft')} 再想想，留在农场</button>`
    : `<button class="btn ghost" type="button" data-act="return-menu-arm">${icon('home')} 返回主菜单</button>`}
    </div>`;
  return {
    title: '游戏暂停', icon: '⏸️', sub: `${esc(s.player.name)} 的农场 · 时间已暂停`, cls: 'narrow', body, hideGold: true,
    footer: `<span class="small-note">${icon('save')} 每 75 秒自动保存一次，睡觉时也会自动保存。</span>`,
  };
}

export function panelHelp(_ui: UI): PanelResult {
  const cards: [string, string][] = [
    ['🏃 移动与探索', '<li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 或方向键移动，<kbd>Shift</kbd> 奔跑</li><li>鼠标指向田地会出现高亮格，<kbd>E</kbd> 与身边的人物 / 建筑 / 设施互动</li><li><kbd>ESC</kbd> 关闭面板或打开暂停菜单</li>'],
    ['🧰 快捷栏与背包', '<li><kbd>1</kbd>–<kbd>9</kbd> / <kbd>0</kbd> 或滚轮切换快捷栏物品</li><li><kbd>I</kbd> / <kbd>Tab</kbd> 打开背包（40 格），点击两格可交换</li><li>左键点击田地使用手中物品；右键或 <kbd>Q</kbd> 吃掉手中的食物</li>'],
    ['🌱 农事', '<li>清理田里的杂草 / 石块 / 枯枝，再用锄头开垦土地</li><li>选中种子左键点已开垦土地播种；选中洒水壶点土地浇水</li><li>水壶空了去水井、池塘、湖泊、河流或海边点击水面打水</li><li>作物成熟后，对准它点击左键（任意手持物）即可收获</li><li>雨天清晨会自动浇灌整片农田；洒水器会浇四周 4 格</li>'],
    ['🎣 钓鱼', '<li>选中鱼竿，在任意水面上点击左键开始蓄力，松开（或再点 / <kbd>E</kbd> / 空格）抛竿</li><li>鱼漂安静时耐心等待；鱼漂下沉、出现“咬钩”提示时立刻点击左键或按空格</li><li>小游戏：<b>按住左键或空格</b>让绿色控制区上升，松开下沉，让鱼保持在绿区内直到右侧进度满</li><li>钓鱼消耗 4 点体力；阿澜鱼具店收购鱼类 +15%</li>'],
    ['⛏️ 矿洞', '<li>带上十字镐进入山脚的雾隐矿洞，用左键点击矿石挥镐（每次 3 体力）</li><li>矿洞共三层：1 层直接进，2 层需要铜镐，3 层需要铁镐</li><li>铜镐 / 铁镐可在 B 制作面板自制，或在铁匠铺花金币请铁匠打造</li><li>矿石掉落物走近会自动吸附进背包，记得留出空格</li>'],
    ['🐔 畜牧', '<li>靠近鸡舍或谷仓按 E 管理：每天喂 1 份干草、抚摸一次</li><li>成年动物喂食后每天产出；好感 ≥ 85 时产出翻倍</li><li>干草可在杂货铺购买；新鸡舍 / 新畜棚可在木语工坊购买后选址建造</li>'],
    ['🏘️ 小镇与居民', '<li>小镇有杂货铺、鱼具店、酒馆、铁匠铺、木语工坊，走到门口按 E 进入</li><li>与 8 位居民交谈、送礼（每天一次），接取并完成委托获得金币与好感</li><li>地图上的彩点是居民当前所在位置（<kbd>M</kbd> 打开地图）</li><li>喷泉边歇息 +25 体力，长椅 +10 体力，但会推进一点时间</li>'],
    ['🏗️ 建筑与装饰', '<li>木语工坊：扩建农田到 16×16、住宅 Lv2、修复温室、新鸡舍 ×2、新畜棚 ×2</li><li>购买建筑或装饰后进入放置模式：左键 / <kbd>E</kbd> 确认，<kbd>R</kbd> 旋转，右键 / <kbd>ESC</kbd> 取消并退款</li><li><kbd>B</kbd> 打开制作 / 烹饪 / 熔炼；<kbd>J</kbd> 查看目标；<kbd>M</kbd> 地图；<kbd>H</kbd> 本帮助</li>'],
  ];
  const body = `<div class="banner"><span>${icon('leaf')}</span><div><b>欢迎来到雾隐田园！</b>慢慢来，不用赶时间——种田、钓鱼、采矿、交朋友，按照自己的节奏经营这片土地吧。右上角的菜单按钮可以随时打开暂停菜单。</div></div>
    <div class="help-grid">${cards.map(([t, li]) => `<div class="help-card"><h4>${t}</h4><ul>${li}</ul></div>`).join('')}</div>`;
  return { title: '玩法帮助', icon: '📖', sub: '键位、玩法与经营提示', cls: 'wide', body, footer: `<span class="grow"></span><button class="btn small primary" type="button" data-act="close-modal">${icon('check')} 知道了 (Esc)</button>`, hideGold: true };
}

export function panelSettings(ui: UI): PanelResult {
  const s = ui.settings;
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const row = (key: 'master' | 'music' | 'ambient' | 'sfx', label: string, latin: string) => {
    const val = Math.round(s[key] * 100);
    return `<div class="settings-row">
      <label>${label}<small>${latin}</small></label>
      <div class="range-wrap">
        <input type="range" min="0" max="100" step="1" value="${val}" data-setting="${key}" aria-label="${label}" style="--v:${val}%">
        <span class="val" data-val="${key}">${pct(s[key])}</span>
      </div>
    </div>`;
  };
  const body = `
    <div class="settings-group">
      <div class="settings-kicker">${icon('sliders')} <span>声音</span></div>
      ${row('master', '主音量', 'Master')}${row('music', '音乐', 'Music')}${row('ambient', '环境音', 'Ambient')}${row('sfx', '音效', 'Effects')}
    </div>
    <div class="settings-divider"></div>
    <div class="settings-group">
      <div class="settings-kicker">${icon('sun')} <span>画面与性能</span></div>
      <div class="settings-row"><label>画质<small>Quality</small></label><div class="select-wrap"><select data-setting-quality aria-label="画质">
        <option value="low" ${s.quality === 'low' ? 'selected' : ''}>低（流畅 · 关闭阴影）</option>
        <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>中（均衡）</option>
        <option value="high" ${s.quality === 'high' ? 'selected' : ''}>高（阴影与高清渲染）</option>
      </select></div></div>
      <div class="switch-row">
        <label class="switch-field" for="setting-fps">
          <span class="switch-txt">显示帧率<small>Show FPS</small></span>
        </label>
        <span class="switch"><input id="setting-fps" type="checkbox" data-setting-fps ${s.showFps ? 'checked' : ''} aria-label="显示帧率"><span class="switch-track" aria-hidden="true"></span></span>
      </div>
      <div class="small-note">在屏幕右上角显示实时 FPS（方便检查性能）。</div>
    </div>
    <div class="settings-divider"></div>
    <div class="small-note">音量与帧率开关立即生效并自动保存；画质调整会在下次进入游戏（返回主菜单再读档）时完整生效。所有声音均由浏览器 Web Audio 实时合成。</div>`;
  return {
    title: '设置', icon: '⚙️', sub: '声音与画面', cls: 'narrow', body, hideGold: true,
    footer: `<button class="btn small" type="button" data-act="reset-settings">${icon('refresh')} 恢复默认</button><span class="grow"></span><button class="btn small primary" type="button" data-act="close-modal">${icon('check')} 完成 (Esc)</button>`,
  };
}

// ── fish result / day summary ─────────────────────────────
export function panelFishResult(_ui: UI, info: CatchInfo): PanelResult {
  const def = FISH_MAP[info.fishId];
  const rar = info.rarityLabel ?? info.rarity;
  const rarCls = info.rarity === 'legendary' ? 'gold' : info.rarity === 'rare' ? 'red' : info.rarity === 'uncommon' ? 'blue' : 'green';
  const body = `<div class="catch-card">
    <div class="catch-ico">${info.icon}</div>
    <div class="catch-name">${esc(info.name)}</div>
    <div class="catch-rar"><span class="chip ${rarCls}">✨ ${esc(rar)}</span>${info.record ? '<span class="record-badge">🏅 新纪录！</span>' : ''}</div>
    <div class="catch-stats">
      <div class="catch-stat"><b>${info.size.toFixed(1)} cm</b><small>体长</small></div>
      <div class="catch-stat"><b>🪙 ${info.price}</b><small>基础售价</small></div>
      <div class="catch-stat"><b>${info.zone === 'pond' ? '池塘' : info.zone === 'lake' ? '湖泊' : info.zone === 'river' ? '河流' : '大海'}</b><small>钓获水域</small></div>
    </div>
    <div class="catch-desc">${esc(def?.desc ?? '一条新鲜出水的鱼，已经放进你的背包。')}</div>
  </div>`;
  return {
    title: '钓到了！', icon: '🎣', sub: '鱼获已放入背包', cls: 'narrow', hideGold: true, body,
    footer: `<span class="small-note">去阿澜鱼具店出售可多得 15% 金币</span><span class="grow"></span><button class="btn primary" data-act="close-modal">收入背包 (Esc)</button>`,
  };
}

export function panelDaySummary(_ui: UI, d: DaySummary): PanelResult {
  const seas = SEASONS[d.season];
  const w = WEATHER_INFO[d.weather];
  const item = (icon: string, label: string, val: string, cls = '') => `<div class="day-item ${cls}"><span>${icon}</span><span>${label}</span><b>${val}</b></div>`;
  const body = `<div class="day-card">
    <div class="day-moon">🌙</div>
    <div class="day-title">第 ${d.day} 天 · ${seas.icon} ${esc(seas.full)}</div>
    <div class="day-sub">第 ${d.year} 年 · 明天天气：${w.icon} ${esc(w.name)}（${esc(w.desc)}）</div>
    <div class="day-grid">
      ${item('🌱', '作物生长', `${d.grown} 株`)}
      ${item('🌾', '新成熟作物', `${d.matured} 株`)}
      ${item('🥀', '枯萎作物', `${d.withered} 株`)}
      ${item('🥚', '动物产出', `${d.produced} 份`)}
      ${item('😿', '挨饿的动物', `${d.hungry} 只`)}
      ${item('🐣', '长大的幼崽', `${d.grownUp} 只`)}
      ${item('💰', '今日入账（出售与奖励）', `+${d.earnings} 金币`, 'earn')}
    </div>
    <div class="catch-desc">${d.hungry > 0 ? '有些动物昨天没喂干草，好感下降了。记得每天喂食并抚摸它们哦。' : d.withered > 0 ? '部分作物因季节更替枯萎了。修复温室后，所有作物都能四季生长。' : '新的一天开始了：体力和水壶已经补满，浇过水的作物会继续生长。'}</div>
  </div>`;
  return {
    title: `清晨 · 第 ${d.day} 天`, icon: '☀️', sub: `${seas.full} · 第 ${d.year} 年 · 已自动保存`, cls: 'narrow', hideGold: true, body,
    footer: `<span class="small-note">新的一天，继续加油！</span><span class="grow"></span><button class="btn primary" data-act="close-modal">迎接新的一天</button>`,
  };
}
