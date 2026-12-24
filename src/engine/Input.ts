export interface MouseState {
  x: number;
  y: number;
  ndcX: number;
  ndcY: number;
  leftDown: boolean;
  rightDown: boolean;
  leftPressed: boolean;
  rightPressed: boolean;
  leftReleased: boolean;
  wheel: number;
  inside: boolean;
}

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyI', 'KeyM', 'KeyJ', 'KeyC', 'KeyB', 'Space',
  'ShiftLeft', 'ShiftRight', 'Tab', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0',
  'KeyR', 'KeyF', 'KeyQ',
]);

export class Input {
  keys = new Set<string>();
  pressed = new Set<string>();
  released = new Set<string>();
  mouse: MouseState = {
    x: 0, y: 0, ndcX: 0, ndcY: 0, leftDown: false, rightDown: false,
    leftPressed: false, rightPressed: false, leftReleased: false, wheel: 0, inside: false,
  };
  private canvas: HTMLCanvasElement;
  private enabled = true;
  private bound = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.bind();
  }

  private bind() {
    if (this.bound) return;
    this.bound = true;
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('blur', () => this.clearAll());
    this.canvas.addEventListener('pointermove', (e) => {
      this.updateMousePos(e);
      this.mouse.inside = true;
    });
    this.canvas.addEventListener('pointerenter', (e) => {
      this.updateMousePos(e);
      this.mouse.inside = true;
    });
    this.canvas.addEventListener('pointerleave', () => {
      this.mouse.inside = false;
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.updateMousePos(e);
      if (e.button === 0) {
        this.mouse.leftDown = true;
        this.mouse.leftPressed = true;
      } else if (e.button === 2) {
        this.mouse.rightDown = true;
        this.mouse.rightPressed = true;
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (e.button === 0) {
        if (this.mouse.leftDown) this.mouse.leftReleased = true;
        this.mouse.leftDown = false;
      } else if (e.button === 2) {
        this.mouse.rightDown = false;
      }
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('wheel', (e) => {
      this.mouse.wheel += Math.sign(e.deltaY);
      e.preventDefault();
    }, { passive: false });
  }

  private updateMousePos(e: PointerEvent | MouseEvent) {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    this.mouse.ndcX = (e.clientX / window.innerWidth) * 2 - 1;
    this.mouse.ndcY = -(e.clientY / window.innerHeight) * 2 + 1;
  }

  private onKeyDown(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null;
    const isTyping = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if (isTyping) return;
    if (GAME_KEYS.has(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Escape must always reach the game even when focus is on a button.
      if (e.code !== 'Escape' || target?.tagName !== 'BUTTON') e.preventDefault();
    }
    if (!this.keys.has(e.code)) this.pressed.add(e.code);
    this.keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  }

  private onKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
    this.released.add(e.code);
  }

  isDown(code: string): boolean {
    return this.enabled && this.keys.has(code);
  }

  wasPressed(code: string): boolean {
    return this.enabled && this.pressed.has(code);
  }

  wasReleased(code: string): boolean {
    return this.enabled && this.released.has(code);
  }

  setEnabled(v: boolean) {
    this.enabled = v;
    if (!v) this.clearAll();
  }

  clearAll() {
    this.keys.clear();
    this.mouse.leftDown = false;
    this.mouse.rightDown = false;
  }

  /** Called at the very end of every game frame. */
  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.mouse.leftPressed = false;
    this.mouse.rightPressed = false;
    this.mouse.leftReleased = false;
    this.mouse.wheel = 0;
  }

  /** Clear pointer presses so a click that closed a modal doesn't also swing a tool. */
  consumeMouse() {
    this.mouse.leftPressed = false;
    this.mouse.rightPressed = false;
    this.mouse.leftReleased = false;
    this.mouse.wheel = 0;
  }
}

export function isEditableTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}
