import type { GameState, ItemDef, ItemStack } from '../core/types';
import { getItem, ITEMS } from '../data/items';
import type { Ingredient } from '../data/recipes';

export const INV_SIZE = 40;
export const HOTBAR_SIZE = 10;

export function stackLimit(id: string): number {
  const def = getItem(id);
  if (def.category === 'tool' || def.stack === 1) return 1;
  return 99;
}

export function countItem(inv: (ItemStack | null)[], id: string): number {
  let n = 0;
  for (const s of inv) if (s && s.id === id) n += s.count;
  return n;
}

/** Adds items with stacking; returns how many could NOT be added. */
export function addItem(inv: (ItemStack | null)[], id: string, count: number): number {
  if (!ITEMS[id]) return count;
  const limit = stackLimit(id);
  let left = count;
  if (limit > 1) {
    for (let i = 0; i < inv.length && left > 0; i++) {
      const s = inv[i];
      if (s && s.id === id && s.count < limit) {
        const take = Math.min(limit - s.count, left);
        s.count += take;
        left -= take;
      }
    }
  }
  for (let i = 0; i < inv.length && left > 0; i++) {
    if (!inv[i]) {
      const take = Math.min(limit, left);
      inv[i] = { id, count: take };
      left -= take;
    }
  }
  return left;
}

export function canAdd(inv: (ItemStack | null)[], id: string, count: number): boolean {
  const limit = stackLimit(id);
  let room = 0;
  for (const s of inv) {
    if (!s) room += limit;
    else if (s.id === id && limit > 1) room += Math.max(0, limit - s.count);
    if (room >= count) return true;
  }
  return room >= count;
}

export function removeItem(inv: (ItemStack | null)[], id: string, count: number): boolean {
  if (countItem(inv, id) < count) return false;
  let left = count;
  for (let i = inv.length - 1; i >= 0 && left > 0; i--) {
    const s = inv[i];
    if (!s || s.id !== id) continue;
    const take = Math.min(s.count, left);
    s.count -= take;
    left -= take;
    if (s.count <= 0) inv[i] = null;
  }
  return true;
}

/** Removes `count` items from a specific slot. */
export function removeFromSlot(inv: (ItemStack | null)[], index: number, count = 1): boolean {
  const s = inv[index];
  if (!s || s.count < count) return false;
  s.count -= count;
  if (s.count <= 0) inv[index] = null;
  return true;
}

export function swapSlots(a: (ItemStack | null)[], ai: number, b: (ItemStack | null)[], bi: number): void {
  if (a === b && ai === bi) return;
  const sa = a[ai];
  const sb = b[bi];
  if (sa && sb && sa.id === sb.id) {
    const limit = stackLimit(sa.id);
    if (limit > 1) {
      const move = Math.min(limit - sb.count, sa.count);
      if (move > 0) {
        sb.count += move;
        sa.count -= move;
        if (sa.count <= 0) a[ai] = null;
        return;
      }
    }
  }
  a[ai] = sb;
  b[bi] = sa;
}

// ── Recipes / ingredients ─────────────────────────────────
export function ingredientName(ing: Ingredient): string {
  if (ing.item) return getItem(ing.item).name;
  if (ing.category === 'fish') return '任意鱼类';
  if (ing.category === 'crop') return '任意作物';
  return ing.category ?? '物品';
}

export function ingredientIcon(ing: Ingredient): string {
  if (ing.item) return getItem(ing.item).icon;
  if (ing.category === 'fish') return '🐟';
  if (ing.category === 'crop') return '🌾';
  return '📦';
}

export function countIngredient(inv: (ItemStack | null)[], ing: Ingredient): number {
  let n = 0;
  for (const s of inv) {
    if (!s) continue;
    const def: ItemDef = getItem(s.id);
    if (ing.item && s.id === ing.item && def.category !== 'tool') n += s.count;
    else if (!ing.item && ing.category && def.category === ing.category) n += s.count;
  }
  return n;
}

export function hasIngredients(inv: (ItemStack | null)[], ings: Ingredient[]): boolean {
  return ings.every((ing) => countIngredient(inv, ing) >= ing.count);
}

export function consumeIngredients(inv: (ItemStack | null)[], ings: Ingredient[]): boolean {
  if (!hasIngredients(inv, ings)) return false;
  for (const ing of ings) {
    let left = ing.count;
    for (let i = inv.length - 1; i >= 0 && left > 0; i--) {
      const s = inv[i];
      if (!s) continue;
      const def = getItem(s.id);
      const match = ing.item ? s.id === ing.item && def.category !== 'tool' : !ing.item && !!ing.category && def.category === ing.category;
      if (!match) continue;
      const take = Math.min(s.count, left);
      s.count -= take;
      left -= take;
      if (s.count <= 0) inv[i] = null;
    }
  }
  return true;
}

export function selectedStack(state: GameState): ItemStack | null {
  return state.inventory[state.selected] ?? null;
}

export function sellableEntries(inv: (ItemStack | null)[], only?: (def: ItemDef) => boolean): { index: number; stack: ItemStack; def: ItemDef }[] {
  const out: { index: number; stack: ItemStack; def: ItemDef }[] = [];
  inv.forEach((s, index) => {
    if (!s) return;
    const def = getItem(s.id);
    if (def.category === 'tool') return;
    if (def.sell <= 0) return;
    if (only && !only(def)) return;
    out.push({ index, stack: s, def });
  });
  return out;
}
