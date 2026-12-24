import { UI } from './ui/UI';
import { Game } from './game/Game';
import { MenuBackdrop } from './world/MenuBackdrop';
import { SaveManager } from './engine/Save';
import { audio } from './engine/Audio';
import type { GameState } from './core/types';

const menuCanvas = document.getElementById('menu-canvas') as HTMLCanvasElement | null;
const gameCanvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;

if (!menuCanvas || !gameCanvas) {
  throw new Error('页面缺少必需的画布元素');
}

const settings = SaveManager.loadSettings();
const ui = new UI(settings);

// 3D island diorama behind the main menu
let backdrop: MenuBackdrop | null = null;
try {
  backdrop = new MenuBackdrop(menuCanvas);
  backdrop.start();
} catch (err) {
  console.error('主菜单 3D 背景初始化失败', err);
  backdrop = null;
}

// Web Audio needs a user gesture before it can make sound.
const unlockAudio = (): void => {
  audio.init();
  audio.setVolumes(settings);
};
window.addEventListener('pointerdown', unlockAudio, { passive: true });
window.addEventListener('keydown', unlockAudio);

let currentGame: Game | null = null;
let starting = false;

ui.onStartGame = async (state: GameState) => {
  if (starting || currentGame) return;
  starting = true;
  ui.showBoot(true);
  backdrop?.stop();
  menuCanvas.classList.add('hidden');
  // give the boot screen a frame to appear before the heavy world build
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      resolve();
    };
    requestAnimationFrame(finish);
    window.setTimeout(finish, 80);
  });
  try {
    gameCanvas.classList.remove('hidden');
    const game = new Game(gameCanvas, state, settings, ui);
    currentGame = game;
    // Dev-only handle so automated smoke tests can inspect live game state.
    if ((import.meta as any).env?.DEV) (window as any).__game = game;
    ui.enterGame(game);
    await game.init();
    ui.showBoot(false);
    starting = false;
  } catch (err) {
    console.error('启动游戏失败', err);
    starting = false;
    try { currentGame?.dispose(); } catch { /* ignore */ }
    currentGame = null;
    gameCanvas.classList.add('hidden');
    menuCanvas.classList.remove('hidden');
    ui.fatal(`无法进入农场：${err instanceof Error ? err.message : String(err)}\n请刷新页面重试，或尝试在设置里调低画质。`);
  }
};

// Reveal the main menu once the first frames are ready (with a timer fallback for throttled tabs).
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    window.setTimeout(() => ui.showBoot(false), 180);
  });
});
window.setTimeout(() => ui.showBoot(false), 1200);

window.addEventListener('beforeunload', () => {
  try { currentGame?.save(); } catch { /* ignore */ }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && currentGame) {
    try { currentGame.save(); } catch { /* ignore */ }
  }
});
