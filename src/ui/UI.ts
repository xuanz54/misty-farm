import '@fontsource-variable/cormorant-garamond/wght.css';
import '@fontsource-variable/cormorant-garamond/wght-italic.css';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource-variable/noto-serif-sc/wght.css';
import './styles.css';
import { icon, panelIcon } from './icons';
import type { AnimalType, CharacterLook, GameState, PlaceType, Settings, ToolType } from '../core/types';
import { SaveManager, DEFAULT_SETTINGS, SLOT_COUNT, newGameState } from '../engine/Save';
import { audio } from '../engine/Audio';
import { SEASONS, WEATHER_INFO } from '../data/crops';
import { ITEMS, LOOK_OPTIONS, TOOL_NAMES, getItem } from '../data/items';
import { ZONE_NAMES, zoneAt } from '../world/map';
import { CharacterPreview } from '../world/CharacterPreview';
import type { Game } from '../game/Game';
import type { CatchInfo, FishingInfo, FishPhase } from '../game/Fishing';
import { HOTBAR_SIZE } from '../game/Inventory';
import {
  esc, hotKey, sellFilter, panelInventory, panelChest, panelShop, panelCraft, panelDialogue, panelAnimals,
  panelHome, panelMine, panelNotice, panelMap, panelGoals, panelPause, panelHelp, panelSettings,
  panelFishResult, panelDaySummary, type PanelResult,
} from './panels';

type MenuScreen = 'main' | 'saves' | 'creator';
type SliderKey = 'master' | 'music' | 'ambient' | 'sfx';

const HAT_NAMES = ['不戴帽子', '草帽', '头巾', '鸭舌帽'];
const HAIR_STYLE_NAMES = ['利落短发', '蓬松中发', '双丸子头', '飘逸长发'];
const BUFF_META: Record<string, { icon: string; label: string }> = {
  speed: { icon: '👟', label: '迅捷' },
  fishing: { icon: '🎣', label: '渔获' },
  mining: { icon: '⛏️', label: '矿脉' },
};

function clampNum(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function mod4(n: number): number {
  return ((Math.trunc(n) % 4) + 4) % 4;
}

function defaultLook(): CharacterLook {
  return { skin: 0, hair: 1, hairStyle: 0, shirt: 1, pants: 0, hat: 1 };
}

function randomLook(): CharacterLook {
  const pick = (n: number) => Math.floor(Math.random() * n);
  return {
    skin: pick(LOOK_OPTIONS.skin.length),
    hair: pick(LOOK_OPTIONS.hair.length),
    hairStyle: pick(4),
    shirt: pick(LOOK_OPTIONS.shirt.length),
    pants: pick(LOOK_OPTIONS.pants.length),
    hat: pick(LOOK_OPTIONS.hat.length),
  };
}

function formatPlay(sec: number): string {
  const m = Math.max(0, Math.floor(sec / 60));
  if (m < 60) return `${m} 分钟`;
  return `${Math.floor(m / 60)} 小时 ${m % 60} 分`;
}

function formatWhen(ts: number): string {
  try {
    const d = new Date(ts);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${p(d.getHours())}:${p(d.getMinutes())}`;
  } catch {
    return '未知时间';
  }
}

interface HudRefs {
  date: HTMLElement;
  dot: HTMLElement;
  phase: HTMLElement;
  sub: HTMLElement;
  time: HTMLElement;
  dayFill: HTMLElement;
  gold: HTMLElement;
  buffs: HTMLElement;
  fps: HTMLElement;
  energyFill: HTMLElement;
  energyBar: HTMLElement;
  energyNum: HTMLElement;
  waterFill: HTMLElement;
  waterNum: HTMLElement;
  tiers: HTMLElement;
  itemName: HTMLElement;
  hotbar: HTMLElement;
  prompt: HTMLElement;
  promptTxt: HTMLElement;
  buildHint: HTMLElement;
}

interface FishRefs {
  power: HTMLElement | null;
  bite: HTMLElement | null;
  meter: HTMLElement | null;
  zone: HTMLElement | null;
  fish: HTMLElement | null;
  prog: HTMLElement | null;
  hint: HTMLElement | null;
  sub: HTMLElement | null;
}

export class UI {
  settings: Settings;
  game: Game | null = null;
  mode: 'menu' | 'game' = 'menu';
  modal: { kind: string; data: any } | null = null;
  selInv: number | null = null;
  selChest: number | null = null;
  returnArm = false;
  menuScreen: MenuScreen = 'main';
  creator: { slot: number; name: string; look: CharacterLook } = { slot: 0, name: '', look: defaultLook() };
  preview: CharacterPreview | null = null;
  onStartGame: ((state: GameState) => void | Promise<void>) | null = null;

  private root: HTMLElement;
  private menuEl: HTMLElement;
  private hudEl: HTMLElement;
  private modalHost: HTMLElement;
  private toastHost: HTMLElement;
  private deleteSlotArm: number | null = null;

  private hud: HudRefs | null = null;
  private hudCache = { date: '', sub: '', time: '', gold: '', phase: '', energy: '', water: '', buffs: '', hotbar: '', tiers: '', name: '' };
  private modalFresh = false;
  private lastHudNow = 0;
  private fpsFrames = 0;
  private fpsTime = 0;
  private fpsText = '';
  private nameShowUntil = 0;
  private lastPromptText: string | null = null;
  private lastBuildHint: string | null = null;

  private fishHudEl: HTMLElement | null = null;
  private fishPhase: FishPhase | 'none' = 'none';
  private fishRefs: FishRefs | null = null;

  constructor(settings: Settings) {
    this.settings = settings;
    const root = document.getElementById('ui-root');
    if (!root) throw new Error('缺少 #ui-root 容器');
    this.root = root;
    this.root.innerHTML = `
      <div id="menu-layer"></div>
      <div id="hud-layer" class="hidden"></div>
      <div id="modal-host"></div>
      <div id="toast-host" class="toasts" aria-live="polite"></div>`;
    this.menuEl = this.root.querySelector('#menu-layer') as HTMLElement;
    this.hudEl = this.root.querySelector('#hud-layer') as HTMLElement;
    this.modalHost = this.root.querySelector('#modal-host') as HTMLElement;
    this.toastHost = this.root.querySelector('#toast-host') as HTMLElement;

    audio.setVolumes(this.settings);
    document.body.classList.toggle('show-fps', !!this.settings.showFps);

    this.root.addEventListener('click', this.onClick);
    this.root.addEventListener('input', this.onInput);
    this.root.addEventListener('change', this.onChange);
    window.addEventListener('keydown', this.onKeyDown);

    this.renderMenu();
  }

  // ── event wiring ───────────────────────────────────────────
  private onClick = (e: MouseEvent): void => {
    const t = e.target as HTMLElement | null;
    if (!t) return;
    const el = t.closest('[data-act]') as HTMLElement | null;
    if (!el) {
      if (t.classList.contains('modal-layer')) this.closeModal();
      return;
    }
    if (el instanceof HTMLButtonElement && el.disabled) return;
    e.preventDefault();
    this.handleAction(el);
  };

  private onInput = (e: Event): void => {
    const t = e.target as HTMLElement | null;
    if (!t) return;
    if (t.id === 'creator-name') {
      this.creator.name = (t as HTMLInputElement).value;
      return;
    }
    if (t instanceof HTMLInputElement && t.type === 'range') {
      const key = t.dataset.setting as SliderKey | undefined;
      if (!key || !(key in DEFAULT_SETTINGS)) return;
      const v = clampNum(Number(t.value) / 100, 0, 1);
      this.settings[key] = Number.isFinite(v) ? v : 0;
      const pct = Math.round(this.settings[key] * 100);
      t.style.setProperty('--v', `${pct}%`);
      const valEl = this.modalHost.querySelector(`.val[data-val="${key}"]`);
      if (valEl) valEl.textContent = `${pct}%`;
      SaveManager.saveSettings(this.settings);
      audio.setVolumes(this.settings);
    }
  };

  private onChange = (e: Event): void => {
    const t = e.target as HTMLElement | null;
    if (!t) return;
    if (t instanceof HTMLInputElement && t.type === 'checkbox' && t.dataset.settingFps !== undefined) {
      this.settings.showFps = t.checked;
      this.applySettingsLive();
      return;
    }
    if (t instanceof HTMLSelectElement && t.dataset.settingQuality !== undefined) {
      const q = t.value;
      if (q === 'low' || q === 'medium' || q === 'high') {
        this.settings.quality = q;
        this.applySettingsLive();
      }
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.mode !== 'menu') return;
    const t = e.target as HTMLElement | null;
    if (this.modal) {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.closeModal();
      }
      return;
    }
    if (e.key === 'Enter' && t && t.id === 'creator-name' && this.menuScreen === 'creator') {
      e.preventDefault();
      const btn = this.menuEl.querySelector('[data-act="creator-start"]') as HTMLElement | null;
      if (btn) this.handleAction(btn);
      return;
    }
    if (e.key === 'Escape' && this.menuScreen !== 'main') {
      e.preventDefault();
      this.menuScreen = 'main';
      this.deleteSlotArm = null;
      audio.uiClick();
      this.renderMenu();
    }
  };

  applySettingsLive(): void {
    SaveManager.saveSettings(this.settings);
    audio.setVolumes(this.settings);
    document.body.classList.toggle('show-fps', !!this.settings.showFps);
    if (this.game) this.game.applySettings();
  }

  // ── toasts & boot ──────────────────────────────────────────
  toast(text: string, kind: string = 'info'): void {
    if (!text) return;
    const el = document.createElement('div');
    const k = kind === 'good' || kind === 'warn' || kind === 'error' || kind === 'item' ? kind : '';
    el.className = `toast ${k}`.trim();
    el.setAttribute('role', 'status');
    const ico = k === 'good' ? 'check' : k === 'warn' || k === 'error' ? 'alert' : k === 'item' ? 'sparkle' : 'leaf';
    el.innerHTML = `<span class="toast-ico">${icon(ico)}</span><span class="toast-txt">${esc(text)}</span><span class="toast-life" aria-hidden="true"></span>`;
    while (this.toastHost.children.length >= 4) this.toastHost.firstElementChild?.remove();
    this.toastHost.appendChild(el);
    window.setTimeout(() => {
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 320);
    }, 3200);
  }

  showBoot(show: boolean): void {
    const boot = document.getElementById('boot-screen');
    if (!boot) return;
    boot.classList.toggle('boot-hide', !show);
  }

  fatal(msg: string): void {
    const boot = document.getElementById('boot-screen');
    const safe = esc(msg);
    if (!boot) {
      this.toast(msg, 'error');
      return;
    }
    boot.classList.remove('boot-hide');
    boot.innerHTML = `<div class="boot-card boot-error">
      <div class="boot-sprout">${icon('alert')}</div>
      <div class="boot-title" style="font-size:28px">农场遇到了一点问题</div>
      <div class="boot-sub" style="max-width:600px;white-space:pre-wrap;letter-spacing:.02em;line-height:1.7">${safe}</div>
      <button class="btn primary" id="boot-reload" style="margin-top:18px;pointer-events:auto">${icon('refresh')} 重新加载</button>
    </div>`;
    const btn = boot.querySelector('#boot-reload');
    if (btn) btn.addEventListener('click', () => window.location.reload());
  }

  // ── menu screens ───────────────────────────────────────────
  private disposePreview(): void {
    if (this.preview) {
      try { this.preview.dispose(); } catch { /* ignore */ }
      this.preview = null;
    }
  }

  private renderMenu(): void {
    this.disposePreview();
    if (this.menuScreen === 'main') this.menuEl.innerHTML = this.mainMenuHtml();
    else if (this.menuScreen === 'saves') this.menuEl.innerHTML = this.savesHtml();
    else this.menuEl.innerHTML = this.creatorHtml();

    if (this.menuScreen === 'creator') {
      const cv = this.menuEl.querySelector('#creator-canvas') as HTMLCanvasElement | null;
      if (cv) {
        try {
          this.preview = new CharacterPreview(cv, this.creator.look);
          this.preview.start();
        } catch (err) {
          console.warn('角色预览初始化失败', err);
          this.preview = null;
        }
      }
    }
  }

  private mainMenuHtml(): string {
    const saves = SaveManager.listSaves();
    const latestSlot = SaveManager.latestSlot();
    const latest = latestSlot != null ? saves[latestSlot] : null;
    const count = saves.filter(Boolean).length;
    const contSub = latest ? `${esc(latest.name)} · 第 ${latest.day} 天` : '暂无存档';
    return `<div class="menu">
      <div class="menu-top">
        <div class="menu-card">
          <div class="menu-badge">${icon('sprout')}<span>3D 低多边形 · 田园生活模拟</span></div>
          <div class="menu-logo"><span class="en">Misty <em>Farm</em></span><span class="cn">雾隐田园</span></div>
          <div class="menu-ornament" aria-hidden="true"><i></i>${icon('leaf')}<i></i></div>
          <p class="menu-tag">在雾气缭绕的山谷里，种一片田、钓一池鱼、敲一筐矿，和八位小镇居民慢慢成为朋友。没有倒计时，只有属于你的四季。</p>
          <nav class="menu-btns" aria-label="主菜单">
            <button class="btn primary" type="button" data-act="new-game"><span class="ico">${icon('sprout')}</span><span class="bt-label">新游戏</span><span class="sub">创建角色</span></button>
            <button class="btn" type="button" data-act="continue-game" ${latest ? '' : 'disabled'}><span class="ico">${icon('play')}</span><span class="bt-label">继续游戏</span><span class="sub">${contSub}</span></button>
            <button class="btn" type="button" data-act="menu-load"><span class="ico">${icon('folder')}</span><span class="bt-label">读取存档</span><span class="sub">${count}/${SLOT_COUNT} 个存档</span></button>
            <button class="btn" type="button" data-act="menu-settings"><span class="ico">${icon('sliders')}</span><span class="bt-label">设置</span><span class="sub">声音 · 画质 · 帧率</span></button>
            <button class="btn" type="button" data-act="menu-help"><span class="ico">${icon('book')}</span><span class="bt-label">玩法帮助</span><span class="sub">按键与指南</span></button>
          </nav>
        </div>
      </div>
      <div class="menu-foot">
        <div class="menu-tip"><b>今日小贴士</b><span>鼠标左键对田地使用手中的工具或种子；按 <kbd>I</kbd> 打开背包，<kbd>B</kbd> 制作，<kbd>M</kbd> 地图，<kbd>ESC</kbd> 暂停。进度会自动保存在浏览器本地。</span></div>
        <div class="menu-credit"><span>MISTY FARM · 雾隐田园</span><span>Three.js 实时 3D · Web Audio 程序合成音效</span></div>
      </div>
    </div>`;
  }

  private savesHtml(): string {
    const saves = SaveManager.listSaves();
    const cards = saves.map((s, i) => {
      if (!s) {
        return `<div class="save-card empty">
          <div class="save-num">${i + 1}</div>
          <div class="save-info"><div class="save-name">空存档位</div><div class="save-meta"><span>这片土地还在等待它的主人</span></div></div>
          <div class="save-actions"><button class="btn small ghost disabled" type="button" disabled>空</button></div>
        </div>`;
      }
      const armed = this.deleteSlotArm === i;
      const seas = SEASONS[s.season] ?? SEASONS[0];
      return `<div class="save-card ${armed ? 'arming' : ''}">
        <div class="save-num">${i + 1}</div>
        <div class="save-info">
          <div class="save-name">${esc(s.name)} 的农场</div>
          <div class="save-meta"><span>第 ${s.year} 年 · ${seas.icon} ${esc(seas.full)} 第 ${s.day} 天 · 🪙 ${s.gold} 金币</span><span>更新于 ${formatWhen(s.updatedAt)} · 已游玩 ${formatPlay(s.playSeconds)}</span></div>
        </div>
        <div class="save-actions">
          <button class="btn small primary" type="button" data-act="load-slot" data-slot="${i}">${icon('play')} 读取</button>
          <button class="btn small ${armed ? 'warm pulse' : 'ghost'}" type="button" data-act="delete-slot" data-slot="${i}">${armed ? '确认删除？' : `${icon('trash')} 删除`}</button>
        </div>
      </div>`;
    }).join('');
    return `<div class="subscreen">
      <div class="sheet sheet-saves">
        <div class="sheet-head">
          <div class="sheet-kicker">${icon('folder')} <span>农场档案</span></div>
          <h2>读取存档</h2>
          <p class="lead">选择一片正在等待你的农场继续经营。每次睡觉、定时自动保存、离开页面和返回主菜单时都会写入本地存档。</p>
        </div>
        <div class="save-list">${cards}</div>
        <div class="sheet-actions">
          <button class="btn" type="button" data-act="menu-back">${icon('arrowLeft')} 返回主菜单</button>
          <button class="btn primary" type="button" data-act="new-game">${icon('sprout')} 新建农场</button>
        </div>
        <div class="sheet-note">${icon('alert')}<span>存档保存在浏览器的 localStorage 中，不会上传到任何服务器。删除存档后无法恢复：需要先点一次“删除”，再点“确认删除？”。</span></div>
      </div>
    </div>`;
  }

  private creatorHtml(): string {
    const look = this.creator.look;
    const saves = SaveManager.listSaves();
    const slotPills = [0, 1, 2].map((i) => {
      const occ = !!saves[i];
      const on = this.creator.slot === i;
      return `<button class="pill ${on ? 'on' : ''}" type="button" data-act="creator-slot" data-slot="${i}" ${occ ? 'disabled title="该存档位已有存档"' : ''}><b>${i + 1}</b><span>${occ ? '已有存档' : '空存档位'}</span></button>`;
    }).join('');
    const swatchRow = (field: 'skin' | 'hair' | 'shirt' | 'pants', label: string, latin: string): string => {
      const arr = LOOK_OPTIONS[field] as string[];
      const cur = look[field];
      return `<div class="field-row"><label>${label}<small>${latin}</small></label><div class="swatch-row">${arr.map((c, i) =>
        `<button class="swatch ${cur === i ? 'on' : ''}" type="button" style="background:${c}" data-act="look-set" data-field="${field}" data-idx="${i}" title="${label} ${i + 1}" aria-label="${label} ${i + 1}"></button>`).join('')}</div></div>`;
    };
    const stepper = (field: 'hairStyle' | 'hat', label: string, latin: string, text: string): string => `<div class="field-row">
      <label>${label}<small>${latin}</small></label>
      <div class="stepper">
        <button type="button" data-act="look-step" data-field="${field}" data-dir="-1" aria-label="上一个">${icon('minus')}</button>
        <span data-stepper="${field}">${esc(text)}</span>
        <button type="button" data-act="look-step" data-field="${field}" data-dir="1" aria-label="下一个">${icon('plus')}</button>
      </div>
    </div>`;
    return `<div class="creator">
      <div class="creator-card">
        <div class="creator-preview">
          <div class="cp-badge">${icon('sparkle')} 实时 3D 预览</div>
          <canvas id="creator-canvas"></canvas>
          <div class="cp-cap">每次选择都会立刻换装</div>
        </div>
        <div class="creator-form">
          <div class="cf-head">
            <h2>创建新角色</h2>
            <p class="lead">欢迎来到雾隐谷！先给自己起个名字、挑一身喜欢的装扮，再选一个空存档位。之后随时可以在农场里慢慢经营。</p>
          </div>
          <div class="field-row"><label>名字<small>Name</small></label><div class="name-input"><input id="creator-name" type="text" maxlength="12" placeholder="雾隐旅人（最多 12 字）" value="${esc(this.creator.name)}" autocomplete="off" spellcheck="false"></div></div>
          <div class="field-row"><label>存档位<small>Slot</small></label><div class="slot-pills">${slotPills}</div></div>
          ${swatchRow('skin', '肤色', 'Skin')}
          ${swatchRow('hair', '发色', 'Hair')}
          ${swatchRow('shirt', '上衣', 'Shirt')}
          ${swatchRow('pants', '裤子', 'Pants')}
          ${stepper('hairStyle', '发型', 'Style', HAIR_STYLE_NAMES[mod4(look.hairStyle)])}
          ${stepper('hat', '帽子', 'Hat', HAT_NAMES[mod4(look.hat)])}
          <div class="creator-actions">
            <button class="btn" type="button" data-act="creator-random">${icon('dice')} 随机外观</button>
            <button class="btn" type="button" data-act="creator-back">${icon('arrowLeft')} 返回</button>
          </div>
          <div class="creator-actions">
            <button class="btn primary" type="button" data-act="creator-start">${icon('sprout')} 开始新生活</button>
          </div>
          <div class="small-note">初始物资：500 金币、锄头 / 洒水壶 / 十字镐 / 斧头 / 鱼竿、萝卜 · 胡萝卜 · 土豆种子、8 份干草、2 个面包，以及鸡舍里的两只小鸡。</div>
        </div>
      </div>
    </div>`;
  }

  private updateCreatorUi(): void {
    if (this.menuScreen !== 'creator') return;
    const look = this.creator.look;
    const root = this.menuEl;
    root.querySelectorAll<HTMLElement>('[data-act="look-set"]').forEach((el) => {
      const f = el.dataset.field as 'skin' | 'hair' | 'shirt' | 'pants' | undefined;
      if (!f) return;
      el.classList.toggle('on', look[f] === Number(el.dataset.idx));
    });
    const hs = root.querySelector('[data-stepper="hairStyle"]');
    if (hs) hs.textContent = HAIR_STYLE_NAMES[mod4(look.hairStyle)];
    const ht = root.querySelector('[data-stepper="hat"]');
    if (ht) ht.textContent = HAT_NAMES[mod4(look.hat)];
    root.querySelectorAll<HTMLElement>('[data-act="creator-slot"]').forEach((el) => {
      el.classList.toggle('on', Number(el.dataset.slot) === this.creator.slot);
    });
    this.preview?.setLook(look);
  }

  private firstFreeSlot(): number {
    return SaveManager.listSaves().findIndex((s) => !s);
  }

  private openCreator(slot: number): void {
    this.deleteSlotArm = null;
    this.creator = { slot, name: '', look: randomLook() };
    this.menuScreen = 'creator';
    this.renderMenu();
  }

  private loadAndStart(slot: number): void {
    const state = SaveManager.load(slot);
    if (!state) {
      this.toast('读取存档失败：这个存档位是空的或数据已损坏', 'error');
      audio.error();
      this.menuScreen = 'saves';
      this.renderMenu();
      return;
    }
    this.startGame(state);
  }

  private startGame(state: GameState): void {
    if (!this.onStartGame) {
      this.toast('游戏入口尚未就绪，请刷新页面重试', 'error');
      audio.error();
      return;
    }
    this.disposePreview();
    audio.uiOpen();
    void Promise.resolve(this.onStartGame(state)).catch((err) => {
      console.error('启动游戏失败', err);
      this.fatal(`启动农场失败：${err instanceof Error ? err.message : String(err)}`);
    });
  }

  // ── modal plumbing ─────────────────────────────────────────
  isPaused(): boolean {
    return !this.game || this.modal !== null;
  }

  modalKind(): string | null {
    return this.modal ? this.modal.kind : null;
  }

  openModal(kind: string, data?: any): void {
    if (!this.game && kind !== 'settings' && kind !== 'help') return;
    this.modal = { kind, data: data === undefined || data === null ? {} : data };
    this.selInv = null;
    this.selChest = null;
    this.returnArm = false;
    this.deleteSlotArm = null;
    this.modalFresh = true;
    this.renderModal();
    document.body.classList.toggle('modal-open', !!this.modal);
    audio.uiOpen();
  }

  closeModal(): void {
    if (!this.modal) return;
    this.modal = null;
    this.modalFresh = false;
    this.selInv = null;
    this.selChest = null;
    this.returnArm = false;
    this.modalHost.innerHTML = '';
    document.body.classList.remove('modal-open');
    this.invalidateHud();
    audio.uiClose();
  }

  refresh(): void {
    if (this.mode !== 'game' || !this.game) return;
    if (this.modal) this.renderModal();
    else this.invalidateHud();
  }

  onInventoryChanged(): void {
    if (this.mode !== 'game' || !this.game) return;
    if (this.modal) this.renderModal();
    else this.invalidateHud();
  }

  private invalidateHud(): void {
    this.hudCache.hotbar = '';
    this.hudCache.name = '';
  }

  private renderModal(): void {
    if (!this.modal) {
      this.modalHost.innerHTML = '';
      document.body.classList.remove('modal-open');
      return;
    }
    const { kind, data } = this.modal;
    const g = this.game;
    let res: PanelResult;
    if (!g) {
      if (kind === 'settings') res = panelSettings(this);
      else if (kind === 'help') res = panelHelp(this);
      else {
        this.modal = null;
        this.modalHost.innerHTML = '';
        document.body.classList.remove('modal-open');
        return;
      }
      this.setModalHtml(res, kind);
      return;
    }
    const d = data ?? {};
    switch (kind) {
      case 'inventory': res = panelInventory(this); break;
      case 'chest': res = panelChest(this, String(d.uid ?? 'farm_chest')); break;
      case 'shop': res = panelShop(this, String(d.shop ?? 'grocery')); break;
      case 'craft': res = panelCraft(this, typeof d.tab === 'string' ? d.tab : undefined); break;
      case 'dialogue': res = panelDialogue(this, d); break;
      case 'animals': res = panelAnimals(this, d.kind === 'barn' ? 'barn' : 'coop'); break;
      case 'home': res = panelHome(this); break;
      case 'mine': res = panelMine(this); break;
      case 'notice': res = panelNotice(this, d, 'notice'); break;
      case 'board': res = panelNotice(this, d, 'board'); break;
      case 'shrine': res = panelNotice(this, d, 'shrine'); break;
      case 'goals': res = panelGoals(this); break;
      case 'pause': res = panelPause(this); break;
      case 'help': res = panelHelp(this); break;
      case 'settings': res = panelSettings(this); break;
      case 'fishresult': res = panelFishResult(this, d as CatchInfo); break;
      case 'daysummary': res = panelDaySummary(this, d); break;
      case 'map': res = panelMap(this); break;
      default: res = panelNotice(this, { title: '提示', lines: ['这个面板暂时没有内容。'] }, 'notice');
    }
    this.setModalHtml(res, kind);
  }

  private setModalHtml(res: PanelResult, kind: string): void {
    const g = this.game;
    const prev = this.modalHost.querySelector('.modal-body') as HTMLElement | null;
    const prevScroll = prev ? prev.scrollTop : 0;
    const fresh = this.modalFresh;
    this.modalFresh = false;
    const gold = g ? `<span class="m-gold" title="当前金币">🪙 ${g.state.gold}</span>` : '';
    const layerCls = fresh ? 'modal-layer is-open' : 'modal-layer no-anim';
    const kindAttr = esc(kind);
    this.modalHost.innerHTML = `<div class="${layerCls}" data-kind="${kindAttr}">
      <div class="modal-card ${res.cls ?? ''}" data-kind="${kindAttr}" role="dialog" aria-modal="true" aria-label="${esc(res.title)}">
        <div class="modal-head">
          <span class="m-ico">${panelIcon(res.icon)}</span>
          <div class="m-titles">
            <h3>${esc(res.title)}</h3>
            ${res.sub ? `<div class="m-sub">${res.sub}</div>` : ''}
          </div>
          ${res.hideGold ? '' : gold}
          <button class="modal-close" type="button" data-act="close-modal" title="关闭 (Esc)" aria-label="关闭">${icon('x')}</button>
        </div>
        <div class="modal-body">${res.body}</div>
        ${res.footer ? `<div class="modal-foot">${res.footer}</div>` : ''}
      </div>
    </div>`;
    if (kind === 'map' && g) {
      const cv = this.modalHost.querySelector('#minimap-canvas') as HTMLCanvasElement | null;
      if (cv) {
        const ctx = cv.getContext('2d');
        if (ctx) {
          try {
            g.world.drawMinimap(ctx, cv.width, cv.height, g.state, g.playerPos.x, g.playerPos.z, g.npcs.dots());
          } catch (err) {
            console.warn('绘制地图失败', err);
          }
        }
      }
    }
    if (prevScroll > 0) {
      const next = this.modalHost.querySelector('.modal-body') as HTMLElement | null;
      if (next) next.scrollTop = prevScroll;
    }
  }

  // ── action dispatch ────────────────────────────────────────
  private handleAction(el: HTMLElement): void {
    const act = el.dataset.act ?? '';
    const ds = el.dataset;
    const num = (v: string | undefined, d = 0): number => {
      const n = Number(v);
      return Number.isFinite(n) ? n : d;
    };
    const g = this.game;

    // ── main menu / saves / creator ──────────────────────────
    switch (act) {
      case 'new-game': {
        const slot = this.firstFreeSlot();
        if (slot < 0) {
          this.toast('三个存档位都满了，请先在“读取存档”里删除一个旧存档', 'warn');
          audio.error();
          return;
        }
        audio.uiClick();
        this.openCreator(slot);
        return;
      }
      case 'continue-game': {
        const slot = SaveManager.latestSlot();
        if (slot == null) {
          this.toast('还没有可以继续的存档，先开始新游戏吧', 'info');
          audio.error();
          return;
        }
        audio.uiClick();
        this.loadAndStart(slot);
        return;
      }
      case 'menu-load':
        this.menuScreen = 'saves';
        this.deleteSlotArm = null;
        audio.uiClick();
        this.renderMenu();
        return;
      case 'menu-settings':
        this.openModal('settings');
        return;
      case 'menu-help':
        this.openModal('help');
        return;
      case 'menu-back':
        this.menuScreen = 'main';
        this.deleteSlotArm = null;
        audio.uiClick();
        this.renderMenu();
        return;
      case 'load-slot': {
        const slot = num(ds.slot, -1);
        if (slot < 0 || slot >= SLOT_COUNT) return;
        audio.uiClick();
        this.loadAndStart(slot);
        return;
      }
      case 'delete-slot': {
        const slot = num(ds.slot, -1);
        if (slot < 0 || slot >= SLOT_COUNT) return;
        if (this.deleteSlotArm !== slot) {
          this.deleteSlotArm = slot;
          audio.uiClick();
          this.renderMenu();
          return;
        }
        SaveManager.delete(slot);
        this.deleteSlotArm = null;
        audio.uiClose();
        this.toast(`🗑️ 已删除存档位 ${slot + 1}`, 'info');
        this.renderMenu();
        return;
      }
      case 'creator-back':
        this.disposePreview();
        this.menuScreen = 'main';
        audio.uiClick();
        this.renderMenu();
        return;
      case 'creator-slot': {
        const slot = num(ds.slot, -1);
        if (slot < 0 || slot >= SLOT_COUNT) return;
        if (SaveManager.listSaves()[slot]) {
          this.toast('这个存档位已经有存档了', 'info');
          audio.error();
          return;
        }
        this.creator.slot = slot;
        audio.uiClick();
        this.updateCreatorUi();
        return;
      }
      case 'look-set': {
        const field = ds.field;
        const idx = num(ds.idx, -1);
        if (field !== 'skin' && field !== 'hair' && field !== 'shirt' && field !== 'pants') return;
        const arr = LOOK_OPTIONS[field];
        if (idx < 0 || idx >= arr.length) return;
        this.creator.look[field] = idx;
        audio.uiClick();
        this.updateCreatorUi();
        return;
      }
      case 'look-step': {
        const field = ds.field;
        if (field !== 'hairStyle' && field !== 'hat') return;
        const dir = num(ds.dir, 1) >= 0 ? 1 : -1;
        const cur = mod4(field === 'hat' ? this.creator.look.hat : this.creator.look.hairStyle);
        const len = field === 'hat' ? LOOK_OPTIONS.hat.length : 4;
        const next = (((cur + dir) % len) + len) % len;
        if (field === 'hat') this.creator.look.hat = next;
        else this.creator.look.hairStyle = next;
        audio.uiClick();
        this.updateCreatorUi();
        return;
      }
      case 'creator-random':
        this.creator.look = randomLook();
        audio.pop();
        this.updateCreatorUi();
        return;
      case 'creator-start': {
        if (SaveManager.listSaves()[this.creator.slot]) {
          this.toast('这个存档位已经有存档了，请换一个空存档位', 'warn');
          audio.error();
          return;
        }
        const name = (this.creator.name || '').trim().slice(0, 12) || '雾隐旅人';
        this.creator.name = name;
        const state = newGameState(this.creator.slot, name, { ...this.creator.look });
        this.startGame(state);
        return;
      }
      default:
        break;
    }

    // ── modal shell / settings (work with or without a game) ──
    switch (act) {
      case 'close-modal':
        this.closeModal();
        return;
      case 'open-modal':
        this.openModal(ds.kind || 'pause');
        return;
      case 'reset-settings':
        Object.assign(this.settings, DEFAULT_SETTINGS);
        audio.uiClick();
        this.applySettingsLive();
        this.renderModal();
        return;
      default:
        break;
    }

    if (!g || this.mode !== 'game') return;
    const modal = this.modal;
    const kind = modal?.kind ?? '';
    const data = modal?.data ?? {};

    // ── in-game actions ──────────────────────────────────────
    switch (act) {
      case 'hotbar-click':
        g.selectHotbar(num(ds.i, -1));
        audio.uiClick();
        return;
      case 'inv-click': {
        const idx = num(ds.i, -1);
        if (idx < 0 || idx >= g.state.inventory.length) return;
        if (kind === 'shop' || kind === 'shipping') {
          if (this.selInv === idx) {
            this.selInv = null;
            audio.uiClick();
            this.renderModal();
            return;
          }
          if (!g.state.inventory[idx]) return;
          this.selInv = idx;
          audio.uiClick();
          this.renderModal();
          return;
        }
        if (kind === 'chest') {
          const uid = String(data.uid ?? '');
          const obj = g.state.placed.find((p) => p.uid === uid);
          if (!obj || !obj.storage) return;
          if (this.selChest != null) {
            const ci = this.selChest;
            this.selChest = null;
            this.selInv = null;
            g.chestSwap(uid, idx, ci);
            return;
          }
          if (this.selInv == null) {
            if (!g.state.inventory[idx]) return;
            this.selInv = idx;
            audio.uiClick();
            this.renderModal();
            return;
          }
          if (this.selInv === idx) {
            this.selInv = null;
            audio.uiClick();
            this.renderModal();
            return;
          }
          const a = this.selInv;
          this.selInv = null;
          g.swapInv(a, idx);
          return;
        }
        // plain inventory modal
        if (this.selInv == null) {
          if (!g.state.inventory[idx]) return;
          this.selInv = idx;
          audio.uiClick();
          this.renderModal();
          return;
        }
        if (this.selInv === idx) {
          this.selInv = null;
          audio.uiClick();
          this.renderModal();
          return;
        }
        {
          const a = this.selInv;
          this.selInv = null;
          g.swapInv(a, idx);
        }
        return;
      }
      case 'chest-click': {
        if (kind !== 'chest') return;
        const uid = String(data.uid ?? '');
        const obj = g.state.placed.find((p) => p.uid === uid);
        if (!obj || !obj.storage) return;
        const idx = num(ds.i, -1);
        if (idx < 0 || idx >= obj.storage.length) return;
        if (this.selInv != null) {
          const ii = this.selInv;
          this.selInv = null;
          this.selChest = null;
          g.chestSwap(uid, ii, idx);
          return;
        }
        if (this.selChest === idx) {
          this.selChest = null;
          audio.uiClick();
          this.renderModal();
          return;
        }
        this.selChest = idx;
        audio.uiClick();
        this.renderModal();
        return;
      }
      case 'chest-quick': {
        if (kind !== 'chest') return;
        const uid = String(data.uid ?? '');
        const obj = g.state.placed.find((p) => p.uid === uid);
        if (!obj || !obj.storage) return;
        if (this.selChest != null) {
          const empty = g.state.inventory.findIndex((x) => !x);
          if (empty < 0) {
            this.toast('背包没有空位了，先腾出一格吧', 'warn');
            audio.error();
            return;
          }
          const ci = this.selChest;
          this.selChest = null;
          this.selInv = null;
          g.chestSwap(uid, empty, ci);
          return;
        }
        if (this.selInv != null) {
          const empty = obj.storage.findIndex((x) => !x);
          if (empty < 0) {
            this.toast('储物箱已经放满了', 'warn');
            audio.error();
            return;
          }
          const ii = this.selInv;
          this.selInv = null;
          this.selChest = null;
          g.chestSwap(uid, ii, empty);
          return;
        }
        this.toast('先在左侧或右侧点选一件物品，再按这里快速转移', 'info');
        return;
      }
      case 'eat-slot':
        g.eatFromSlot(num(ds.i, -1));
        return;
      case 'sell-slot': {
        const i = num(ds.i, -1);
        if (i < 0 || i >= g.state.inventory.length) return;
        g.sellSlot(i, num(ds.bonus, 1) || 1);
        if (!g.state.inventory[i] && this.selInv === i) this.selInv = null;
        if (this.modal) this.renderModal();
        return;
      }
      case 'sell-all': {
        g.sellAll(num(ds.bonus, 1) || 1, sellFilter(ds.filter || 'all'));
        this.selInv = null;
        if (this.modal) this.renderModal();
        return;
      }
      case 'buy-item': {
        const count = Math.max(1, Math.floor(num(ds.count, 1)));
        g.buyItem(ds.id ?? '', count);
        if (this.modal) this.renderModal();
        return;
      }
      case 'craft-tab': {
        if (!this.modal) return;
        const tab = ds.tab === 'cook' || ds.tab === 'smelt' ? ds.tab : 'craft';
        if (this.modal.data) this.modal.data.tab = tab;
        else this.modal.data = { tab };
        audio.uiClick();
        this.renderModal();
        return;
      }
      case 'craft':
        g.craftRecipe(ds.id ?? '');
        if (this.modal) this.renderModal();
        return;
      case 'cook':
        g.cookRecipe(ds.id ?? '');
        if (this.modal) this.renderModal();
        return;
      case 'smelt':
        g.smeltRecipe(ds.id ?? '');
        if (this.modal) this.renderModal();
        return;
      case 'upgrade-tool':
        g.upgradeToolGold(ds.tool as ToolType);
        if (this.modal) this.renderModal();
        return;
      case 'buy-building':
        g.buyBuilding(ds.id ?? '');
        if (this.modal) this.renderModal();
        return;
      case 'buy-decor':
        g.buyDecor(ds.type as PlaceType);
        if (this.modal) this.renderModal();
        return;
      case 'gift-npc': {
        const i = num(ds.i, -1);
        if (i < 0 || !ds.npc) return;
        g.giftNpc(ds.npc, i);
        return;
      }
      case 'quest-accept':
        if (ds.npc) g.acceptQuest(ds.npc);
        if (this.modal) this.renderModal();
        return;
      case 'quest-turnin':
        if (ds.npc) g.turnInQuest(ds.npc);
        if (this.modal) this.renderModal();
        return;
      case 'talk-npc':
        if (ds.npc) g.talkTo(ds.npc);
        return;
      case 'animal-feed':
        g.animals.feed(g.state, ds.id ?? '');
        if (this.modal) this.renderModal();
        return;
      case 'animal-pet':
        g.animals.pet(g.state, ds.id ?? '');
        if (this.modal) this.renderModal();
        return;
      case 'animal-collect':
        g.animals.collect(g.state, ds.id ?? '');
        if (this.modal) this.renderModal();
        return;
      case 'animal-buy': {
        const t = ds.type as AnimalType | undefined;
        if (t) g.animals.buy(g.state, t);
        if (this.modal) this.renderModal();
        return;
      }
      case 'sleep':
        g.sleep();
        return;
      case 'open-craft':
        this.openModal('craft', { tab: ds.tab || 'craft' });
        return;
      case 'open-chest':
        g.openChest(ds.uid || 'farm_chest');
        return;
      case 'open-goals':
        this.openModal('goals');
        return;
      case 'enter-mine':
        g.enterMine(num(ds.layer, 0));
        if (this.modal) this.renderModal();
        return;
      case 'mine-leave':
        g.leaveMine();
        if (this.modal) this.closeModal();
        return;
      case 'shrine-offer':
        g.useShrine();
        if (this.modal) this.renderModal();
        return;
      case 'claim-goal':
        if (ds.id) g.claimGoal(ds.id);
        if (this.modal) this.renderModal();
        return;
      case 'save-now': {
        const ok = g.save();
        audio.pop();
        this.toast(ok ? '💾 进度已保存' : '保存失败，请检查浏览器的存储空间', ok ? 'good' : 'error');
        return;
      }
      case 'return-menu-arm':
        this.returnArm = true;
        audio.uiClick();
        this.renderModal();
        return;
      case 'return-menu-cancel':
        this.returnArm = false;
        audio.uiClick();
        this.renderModal();
        return;
      case 'return-menu-confirm': {
        const game = g;
        this.modal = null;
        this.modalHost.innerHTML = '';
        document.body.classList.remove('modal-open');
        game.returnToMenu();
        return;
      }
      default:
        return;
    }
  }

  // ── in-game HUD ────────────────────────────────────────────
  enterGame(game: Game): void {
    this.game = game;
    this.mode = 'game';
    this.modal = null;
    this.selInv = null;
    this.selChest = null;
    this.returnArm = false;
    this.deleteSlotArm = null;
    this.disposePreview();
    document.body.classList.remove('modal-open');
    this.menuEl.innerHTML = '';
    this.menuEl.classList.add('hidden');
    this.hudEl.classList.remove('hidden');
    this.modalHost.innerHTML = '';
    this.modalFresh = false;
    this.buildHud();
    this.hudCache = { date: '', sub: '', time: '', gold: '', phase: '', energy: '', water: '', buffs: '', hotbar: '', tiers: '', name: '' };
    this.lastHudNow = performance.now();
    this.fpsFrames = 0;
    this.fpsTime = 0;
    this.fpsText = '';
    this.nameShowUntil = 0;
    this.lastPromptText = null;
    this.lastBuildHint = null;
    this.fishPhase = 'none';
    this.fishRefs = null;
    SaveManager.saveSettings(this.settings);
    audio.setVolumes(this.settings);
    document.body.classList.toggle('show-fps', !!this.settings.showFps);
  }

  private buildHud(): void {
    this.hudEl.innerHTML = `
      <div class="hud">
        <div class="hud-card hud-tl">
          <div class="hud-date"><span class="season-dot" id="hud-dot"></span><span id="hud-date-txt"></span><span class="hud-phase" id="hud-phase">清晨</span></div>
          <div class="hud-sub"><span id="hud-sub-txt"></span></div>
          <div class="hud-clock">
            <span class="time" id="hud-time">06:00</span>
            <span class="daybar" id="hud-daybar" aria-hidden="true"><i id="hud-day-fill" style="width:0%"></i></span>
            <span class="gold" id="hud-gold">🪙 0</span>
          </div>
        </div>
        <div class="hud-tr">
          <div class="hud-buffs" id="hud-buffs"></div>
          <div class="hud-fps" id="hud-fps">-- FPS</div>
          <button class="hud-menu-btn" type="button" data-act="open-modal" data-kind="pause" title="暂停菜单 (ESC)" aria-label="暂停菜单">${icon('menu')}</button>
        </div>
        <div class="hud-card hud-vitals">
          <div class="vital-row">
            <div class="vital-lab"><span>${icon('bolt')} 体力</span><small id="hud-energy-num">120/120</small></div>
            <div class="bar energy" id="hud-energy-bar"><i id="hud-energy-fill" style="width:100%"></i></div>
          </div>
          <div class="vital-row">
            <div class="vital-lab"><span>${icon('droplet')} 洒水壶</span><small id="hud-water-num">0/0</small></div>
            <div class="bar water" id="hud-water-bar"><i id="hud-water-fill" style="width:100%"></i></div>
          </div>
          <div class="vital-icons" id="hud-tiers"></div>
        </div>
        <div class="hud-prompt" id="hud-prompt"><kbd>E</kbd><span id="hud-prompt-txt"></span></div>
        <div class="hud-buildhint" id="hud-buildhint"></div>
        <div class="hud-hotbar">
          <div class="hud-itemname" id="hud-itemname"></div>
          <div class="hotbar" id="hud-hotbar"></div>
          <div class="hud-keys">
            <span><kbd>WASD</kbd> 移动</span><span><kbd>Shift</kbd> 奔跑</span><span><kbd>E</kbd> 互动</span><span>左键 使用</span>
            <span><kbd>Q</kbd> 吃</span><span><kbd>I</kbd> 背包</span><span><kbd>B</kbd> 制作</span><span><kbd>M</kbd> 地图</span><span><kbd>ESC</kbd> 菜单</span>
          </div>
        </div>
      </div>
      <div class="hud-card fish-hud" id="fish-hud" aria-live="polite"></div>`;
    const q = (sel: string) => this.hudEl.querySelector(sel) as HTMLElement;
    this.hud = {
      date: q('#hud-date-txt'), dot: q('#hud-dot'), phase: q('#hud-phase'), sub: q('#hud-sub-txt'), time: q('#hud-time'), dayFill: q('#hud-day-fill'), gold: q('#hud-gold'),
      buffs: q('#hud-buffs'), fps: q('#hud-fps'),
      energyFill: q('#hud-energy-fill'), energyBar: q('#hud-energy-bar'), energyNum: q('#hud-energy-num'),
      waterFill: q('#hud-water-fill'), waterNum: q('#hud-water-num'), tiers: q('#hud-tiers'),
      itemName: q('#hud-itemname'), hotbar: q('#hud-hotbar'),
      prompt: q('#hud-prompt'), promptTxt: q('#hud-prompt-txt'), buildHint: q('#hud-buildhint'),
    };
    this.fishHudEl = q('#fish-hud');
  }

  setPrompt(text: string | null): void {
    if (text === this.lastPromptText) return;
    this.lastPromptText = text;
    const h = this.hud;
    if (!h) return;
    if (text) {
      h.promptTxt.textContent = text;
      h.prompt.classList.add('on');
    } else {
      h.prompt.classList.remove('on');
    }
  }

  setBuildHint(text: string | null): void {
    if (text === this.lastBuildHint) return;
    this.lastBuildHint = text;
    const h = this.hud;
    if (!h) return;
    if (text) {
      h.buildHint.textContent = text;
      h.buildHint.classList.add('on');
    } else {
      h.buildHint.classList.remove('on');
    }
  }

  updateHud(game: Game): void {
    const h = this.hud;
    if (!h || this.mode !== 'game') return;
    const s = game.state;
    const now = performance.now();
    const dt = clampNum((now - this.lastHudNow) / 1000, 0, 0.25);
    this.lastHudNow = now;

    // FPS counter
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      const fps = Math.max(1, Math.round(this.fpsFrames / this.fpsTime));
      this.fpsFrames = 0;
      this.fpsTime = 0;
      const txt = `${fps} FPS`;
      if (txt !== this.fpsText) {
        this.fpsText = txt;
        h.fps.textContent = txt;
      }
    }

    // date + season dot
    const seas = SEASONS[s.season] ?? SEASONS[0];
    const dateTxt = `${seas.full} 第 ${s.day} 天`;
    if (dateTxt !== this.hudCache.date) {
      this.hudCache.date = dateTxt;
      h.date.textContent = dateTxt;
      h.dot.style.background = seas.color;
    }

    // year · weather · zone
    const p = game.playerPos;
    const zone = game.world.inMine
      ? `矿洞 · 第 ${game.world.mineLayer + 1} 层`
      : (ZONE_NAMES[zoneAt(p.x, p.z)] ?? '雾隐谷');
    const w = WEATHER_INFO[s.weather] ?? WEATHER_INFO.sunny;
    const subTxt = `第 ${s.year} 年 · ${w.icon} ${w.name} · ${zone}`;
    if (subTxt !== this.hudCache.sub) {
      this.hudCache.sub = subTxt;
      h.sub.textContent = subTxt;
    }

    // clock, day phase & day progress (06:00 → 02:00 next day)
    const hours = Math.floor(s.time / 60) % 24;
    const minutes = Math.floor(s.time % 60);
    const timeTxt = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    if (timeTxt !== this.hudCache.time) {
      this.hudCache.time = timeTxt;
      h.time.textContent = timeTxt;
    }
    const minuteOfDay = ((s.time % 1440) + 1440) % 1440;
    const elapsed = (((minuteOfDay - 360) % 1440) + 1440) % 1440;
    const dayPct = Math.round(clampNum(elapsed / (20 * 60), 0, 1) * 100);
    const phaseTxt = hours >= 5 && hours < 8 ? '清晨'
      : hours >= 8 && hours < 11 ? '上午'
        : hours >= 11 && hours < 14 ? '正午'
          : hours >= 14 && hours < 17 ? '午后'
            : hours >= 17 && hours < 20 ? '黄昏'
              : hours >= 20 && hours < 23 ? '夜晚' : '深夜';
    const phaseSig = `${phaseTxt}|${dayPct}`;
    if (phaseSig !== this.hudCache.phase) {
      this.hudCache.phase = phaseSig;
      h.phase.textContent = phaseTxt;
      h.phase.dataset.phase = phaseTxt;
      h.dayFill.style.width = `${dayPct}%`;
    }

    // gold (bump animation whenever it changes after the first paint)
    const goldTxt = `🪙 ${s.gold}`;
    if (goldTxt !== this.hudCache.gold) {
      const hadGold = this.hudCache.gold !== '';
      this.hudCache.gold = goldTxt;
      h.gold.textContent = goldTxt;
      if (hadGold) {
        h.gold.classList.remove('bump');
        void h.gold.offsetWidth;
        h.gold.classList.add('bump');
      }
    }

    // energy
    const energy = Math.max(0, Math.round(s.energy));
    const ePct = Math.round(clampNum(energy / Math.max(1, s.maxEnergy), 0, 1) * 100);
    const eSig = `${energy}|${s.maxEnergy}`;
    if (eSig !== this.hudCache.energy) {
      this.hudCache.energy = eSig;
      h.energyFill.style.width = `${ePct}%`;
      h.energyNum.textContent = `${energy}/${s.maxEnergy}`;
      h.energyBar.classList.toggle('low', ePct <= 25);
    }

    // watering can
    const cap = Math.max(1, game.farming.canCapacity(s));
    const water = Math.max(0, Math.round(s.canWater));
    const wPct = Math.round(clampNum(water / cap, 0, 1) * 100);
    const wSig = `${water}|${cap}`;
    if (wSig !== this.hudCache.water) {
      this.hudCache.water = wSig;
      h.waterFill.style.width = `${wPct}%`;
      h.waterNum.textContent = `${water}/${cap}`;
    }

    // buffs
    const activeBuffs = s.buffs.filter((b) => b.remaining > 0);
    const buffSig = activeBuffs.map((b) => `${b.type}:${Math.ceil(b.remaining)}`).join(',');
    if (buffSig !== this.hudCache.buffs) {
      this.hudCache.buffs = buffSig;
      h.buffs.innerHTML = activeBuffs.map((b) => {
        const meta = BUFF_META[b.type] ?? { icon: '✨', label: '祝福' };
        return `<span class="buff-chip ${b.type}">${meta.icon} ${meta.label}${b.mult !== 1 ? ` ×${b.mult}` : ''} · ${Math.ceil(b.remaining)}s</span>`;
      }).join('');
    }

    // tool tiers
    const pk = s.toolTiers.pickaxe ?? 0;
    const ax = s.toolTiers.axe ?? 0;
    const rd = s.toolTiers.rod ?? 0;
    const tierSig = `${pk}|${ax}|${rd}`;
    if (tierSig !== this.hudCache.tiers) {
      this.hudCache.tiers = tierSig;
      h.tiers.innerHTML = `<span class="tier-chip" title="十字镐等级">${icon('pickaxe')} Lv${pk}</span><span class="tier-chip" title="斧头等级">${icon('axe')} Lv${ax}</span><span class="tier-chip" title="鱼竿等级">${icon('fish')} Lv${rd}</span>`;
    }

    // hotbar
    let hbSig = String(s.selected);
    let hbHtml = '';
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const stk = s.inventory[i] ?? null;
      const sel = i === s.selected;
      if (!stk) {
        hbSig += '|_';
        hbHtml += `<button class="hb-slot ${sel ? 'sel' : ''}" type="button" data-act="hotbar-click" data-i="${i}" title="快捷栏 ${hotKey(i)}（空）" aria-label="快捷栏 ${hotKey(i)}（空）"><span class="k">${hotKey(i)}</span></button>`;
        continue;
      }
      const def = ITEMS[stk.id] ?? getItem(stk.id);
      const tier = def.tool ? (s.toolTiers[def.tool] ?? 0) : 0;
      hbSig += `|${stk.id}:${stk.count}:${tier}`;
      const tierName = def.tool ? (TOOL_NAMES[def.tool]?.[Math.min(2, tier)] ?? '') : '';
      const tip = `${def.name}${tierName ? ` · ${tierName}` : ''}（按键 ${hotKey(i)}）`;
      hbHtml += `<button class="hb-slot ${sel ? 'sel' : ''}" type="button" data-act="hotbar-click" data-i="${i}" title="${esc(tip)}" aria-label="${esc(tip)}">
        <span class="k">${hotKey(i)}</span><span class="em">${def.icon}</span>
        ${stk.count > 1 ? `<span class="c">${stk.count}</span>` : ''}
        ${tier > 0 ? `<span class="tier">${'★'.repeat(Math.min(3, tier))}</span>` : ''}
      </button>`;
    }
    if (hbSig !== this.hudCache.hotbar) {
      this.hudCache.hotbar = hbSig;
      h.hotbar.innerHTML = hbHtml;
    }

    // selected item name popup
    const curStk = s.inventory[s.selected] ?? null;
    const def = curStk ? ITEMS[curStk.id] ?? getItem(curStk.id) : null;
    const nameSig = `${s.selected}|${curStk?.id ?? ''}|${def?.name ?? ''}`;
    if (nameSig !== this.hudCache.name) {
      this.hudCache.name = nameSig;
      h.itemName.textContent = def ? `${def.icon} ${def.name}` : '';
      this.nameShowUntil = now + 2400;
    }
    h.itemName.classList.toggle('on', !!def && now < this.nameShowUntil);
  }

  // ── fishing overlay ────────────────────────────────────────
  private fishMarkup(phase: FishPhase, info: FishingInfo): string {
    switch (phase) {
      case 'charging':
        return `<div class="fh-title">${icon('fish')} 蓄力抛竿</div>
          <div class="fh-sub">按住左键蓄力，松开抛竿<br>力度决定鱼漂落点远近</div>
          <div class="fish-power"><i id="fh-power" style="width:0%"></i></div>
          <div class="fh-hint">松开左键 / 空格 / E 抛竿</div>`;
      case 'casting':
        return `<div class="fh-title">${icon('fish')} 抛竿</div>
          <div class="fh-sub">鱼线划过水面…</div>
          <div class="fh-hint">等待鱼漂落水</div>`;
      case 'waiting':
        return `<div class="fh-title">${icon('fish')} ${esc(info.zoneName || '水域')}</div>
          <div class="fh-sub">鱼漂安静地浮在水面上…<br>留意它的动静，先别点击</div>
          <div class="fish-bite" style="opacity:.28"><i style="width:100%"></i></div>
          <div class="fh-hint">出现“咬钩”提示时立刻点击左键 / 空格 / E</div>`;
      case 'biting':
        return `<div class="fh-title biting">${icon('alert')} 鱼咬钩了！</div>
          <div class="fish-big">${esc(info.fishIcon || '🐟')}</div>
          <div class="fish-bite"><i id="fh-bite" style="width:100%"></i></div>
          <div class="fh-hint">立即点击左键 / 空格 / E 收杆！</div>`;
      case 'minigame':
        return `<div class="fh-title"><span class="fh-fish-ico">${esc(info.fishIcon || '🐟')}</span> ${esc(info.fishName || '鱼儿')}</div>
          <div class="fh-sub">${esc(info.rarity || '普通')} · ${esc(info.zoneName || '水域')}<br>让小鱼待在绿色区域里</div>
          <div class="fish-meter" id="fh-meter">
            <div class="fm-zone" id="fh-zone"></div>
            <div class="fm-fish" id="fh-fish" style="transform:translateY(-50%)">${esc(info.fishIcon || '🐟')}</div>
          </div>
          <div class="fish-prog"><i id="fh-prog" style="width:0%"></i></div>
          <div class="fh-hint">按住左键 / 空格 上浮，松开下沉</div>`;
      default:
        return '';
    }
  }

  updateFishing(info: FishingInfo | null): void {
    const hud = this.fishHudEl;
    if (!hud) return;
    if (!info || info.phase === 'idle') {
      if (this.fishPhase !== 'none') {
        this.fishPhase = 'none';
        this.fishRefs = null;
        hud.classList.remove('on');
        hud.innerHTML = '';
      }
      return;
    }
    if (info.phase !== this.fishPhase) {
      this.fishPhase = info.phase;
      hud.innerHTML = this.fishMarkup(info.phase, info);
      hud.classList.add('on');
      const q = (sel: string) => hud.querySelector(sel) as HTMLElement | null;
      this.fishRefs = {
        power: q('#fh-power'), bite: q('#fh-bite'), meter: q('#fh-meter'), zone: q('#fh-zone'),
        fish: q('#fh-fish'), prog: q('#fh-prog'), hint: null, sub: null,
      };
    }
    const r = this.fishRefs;
    if (!r) return;
    if (info.phase === 'charging' && r.power) {
      r.power.style.width = `${Math.round(clampNum(info.power, 0, 1) * 100)}%`;
    } else if (info.phase === 'biting' && r.bite) {
      const win = Math.max(0.05, info.biteWindow || 1.5);
      r.bite.style.width = `${Math.round(clampNum(info.biteLeft / win, 0, 1) * 100)}%`;
    } else if (info.phase === 'minigame' && r.meter && r.zone && r.fish) {
      const ctrl = clampNum(info.ctrl, 0, 1);
      const cSize = clampNum(info.ctrlSize, 0.02, 1);
      const top = clampNum(1 - ctrl - cSize / 2, 0, 1) * 100;
      const hgt = clampNum(cSize, 0.04, 1) * 100;
      r.zone.style.top = `${top}%`;
      r.zone.style.height = `${hgt}%`;
      r.fish.style.top = `${(1 - clampNum(info.fishPos, 0, 1)) * 100}%`;
      const inZone = Math.abs(info.ctrl - info.fishPos) <= (info.ctrlSize + info.fishSize) / 2 + 0.012;
      r.meter.classList.toggle('in-zone', inZone);
      if (r.prog) r.prog.style.width = `${Math.round(clampNum(info.progress, 0, 1) * 100)}%`;
    }
  }
}
