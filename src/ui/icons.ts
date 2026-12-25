// Hand-drawn line icon set for the MISTY FARM interface.
// Every glyph is a 24×24 currentColor stroke icon so it inherits theme colours.

const PATHS: Record<string, string> = {
  leaf: '<path d="M20 4c-8 0-14 3.5-14 11 0 2.5 2 5 5 5 7.5 0 9-7 9-16z"/><path d="M4 20c3-5 7-8.5 12-11"/>',
  sprout: '<path d="M12 21v-9.5"/><path d="M12 11.5c-4.2.2-7.2-2.2-7.6-6.2 4.2-.2 7.2 2.2 7.6 6.2z"/><path d="M12 9.5c.4-3.6 3-5.8 7-6-.1 4-2.7 6.4-7 6z"/>',
  play: '<path d="M8 5.2v13.6L19 12z"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14" stroke-width="2.4"/>',
  folder: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2.5h8.5A1.5 1.5 0 0 1 21 10v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z"/>',
  sliders: '<path d="M4 7h8"/><path d="M17 7h3"/><circle cx="14.5" cy="7" r="2.2"/><path d="M4 12h3"/><path d="M11.5 12h8.5"/><circle cx="9" cy="12" r="2.2"/><path d="M4 17h8"/><path d="M17 17h3"/><circle cx="14.5" cy="17" r="2.2"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5z"/><path d="M8 7.5h7"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 9.5V14"/><circle cx="12" cy="17" r=".7" fill="currentColor" stroke="none"/>',
  save: '<path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M8 4v5h7V4"/><path d="M8 20v-6h8v6"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".9" fill="currentColor" stroke="none"/>',
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
  chat: '<path d="M20 12.3a7.6 7.6 0 0 1-11 6.8L4 20l1-4.8A7.6 7.6 0 1 1 20 12.3z"/><path d="M8.8 11.5h.01M12 11.5h.01M15.2 11.5h.01" stroke-width="2.4"/>',
  hammer: '<path d="m14.2 6 3.8 3.8"/><path d="m15.6 4.4 4 4-2.5 2.5-4-4z"/><path d="m13 9-7.5 8.5"/><path d="m5.8 16.2 2.4 2.4"/>',
  cook: '<path d="M4 10.5h16v5.5a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 16z"/><path d="M2.5 10.5h19"/><path d="M2.2 12.5h2M19.8 12.5h2"/><path d="M9 7.2c0-1.3 1.2-1.6 1.2-2.8M13.2 7.2c0-1.3 1.2-1.6 1.2-2.8"/>',
  flame: '<path d="M12 21c4 0 6.5-2.8 6.5-6.1 0-4.5-4-6.5-4.5-11-2.5 2-4 4.5-4 7-1-.8-1.6-2-1.8-3.3C6.5 9.4 5.5 11.8 5.5 15c0 3.2 2.5 6 6.5 6z"/><path d="M12 21c-1.8 0-3-1.4-3-3.1 0-1.9 1.4-2.8 2.2-4.4 1 1 1.8 2.2 1.8 4.2 0 1.9-.8 3.3-1 3.3z"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4.8h6V7"/><path d="m6.5 7 .8 11.2A1.8 1.8 0 0 0 9.1 20h5.8a1.8 1.8 0 0 0 1.8-1.8L17.5 7"/><path d="M10 11v5M14 11v5"/>',
  gift: '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5V20h14v-7.5"/><path d="M12 8.5V20"/><path d="M12 8.5C9.5 8.5 7.5 7 7.5 5.5A1.8 1.8 0 0 1 9.3 3.7c1.8 0 2.7 2.4 2.7 4.8zM12 8.5c2.5 0 4.5-1.5 4.5-3a1.8 1.8 0 0 0-1.8-1.8c-1.8 0-2.7 2.4-2.7 4.8z"/>',
  heart: '<path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  map: '<path d="m3.5 6.5 5-2 7 2.5 5-2v12.5l-5 2-7-2.5-5 2z"/><path d="M8.5 4.5v12M15.5 7v12"/>',
  backpack: '<path d="M7 9.5a5 5 0 0 1 10 0V20H7z"/><path d="M5.5 12.5h13"/><path d="M9 9.5V8a3 3 0 0 1 6 0v1.5"/><path d="M9.5 16h5"/>',
  box: '<path d="M3.5 8 12 3.5 20.5 8v9L12 21.5 3.5 17z"/><path d="M3.5 8 12 12.5 20.5 8M12 12.5v9"/>',
  basket: '<path d="M5 9h14l-1.5 10.5h-11z"/><path d="M8.5 9 12 4l3.5 5"/><path d="M9.5 12.5v4M14.5 12.5v4"/>',
  build: '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/><path d="M12 4v5"/>',
  mountain: '<path d="m3 19 6-11 3.5 6L15 10l6 9z"/><path d="m7.5 11.5 1.5 1.5 1.5-1.5"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7.5 8 6 8-6"/>',
  clipboard: '<rect x="5" y="4.5" width="14" height="16" rx="2"/><rect x="8.5" y="2.8" width="7" height="3.4" rx="1"/><path d="M9 10.5h6M9 14.5h4"/>',
  shrine: '<path d="M12 3.5c2.3 1.8 3.5 4.2 3.5 7.2 0 2-1 3.5-3.5 3.5s-3.5-1.5-3.5-3.5c0-3 1.2-5.4 3.5-7.2z"/><path d="M7.5 21c.8-3.2 2.3-4.8 4.5-4.8s3.7 1.6 4.5 4.8z"/>',
  bolt: '<path d="M13 2.5 5 13.5h5.5L10 21.5l8.5-11.5H13z"/>',
  droplet: '<path d="M12 3.5c3.2 3.8 6 6.9 6 10.5a6 6 0 0 1-12 0c0-3.6 2.8-6.7 6-10.5z"/>',
  pickaxe: '<path d="M3.5 20.5 15 9"/><path d="M7.5 4.5c4.2-1.6 8.6-.2 11.5 3.9-3.3-.6-6.5.2-9.2 2.3"/>',
  axe: '<path d="m5 20 9.5-9.5"/><path d="M11.5 5.5c2.6-.9 5.3-.4 7.5 1.5l-2.2 5.4c-2-1.6-4.3-2-6.6-1.2z"/>',
  fish: '<path d="M3.5 12c2.8-4 7-5.3 10.8-3.6L20 5.8c.5 2 .5 4.2 0 6.2.5 2 .5 4.2 0 6.2l-5.7-2.6C10.5 17.3 6.3 16 3.5 12z"/><circle cx="8" cy="11" r=".7" fill="currentColor" stroke="none"/>',
  star: '<path d="m12 3.5 2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.3 2.8 1-6L3.3 9.9l6-.9z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.1" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1" fill="currentColor" stroke="none"/>',
  sparkle: '<path d="M11 3.5c.6 4.5 2.5 6.4 7 7-4.5.6-6.4 2.5-7 7-.6-4.5-2.5-6.4-7-7 4.5-.6 6.4-2.5 7-7z"/><path d="M18.5 3.5c.25 1.8 1 2.55 2.8 2.8-1.8.25-2.55 1-2.8 2.8-.25-1.8-1-2.55-2.8-2.8 1.8-.25 2.55-1 2.8-2.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  utensils: '<path d="M6 3v6a2 2 0 0 0 4 0V3"/><path d="M8 3v18"/><path d="M17 3c-1.5 1.6-2.5 3.6-2.5 6 0 1.8 1 3 2.5 3.5V21"/><path d="M17 3v18"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.2v9.6"/><path d="M14.7 9.4c-.5-.9-1.5-1.5-2.7-1.5-1.7 0-2.9 1-2.9 2.3 0 3 5.8 1.6 5.8 4.4 0 1.4-1.3 2.4-2.9 2.4-1.3 0-2.4-.5-3-1.6"/>',
};

export function icon(name: string, cls = ''): string {
  const body = PATHS[name] ?? '';
  const className = cls ? `ico-svg ${cls}` : 'ico-svg';
  return `<svg class="${className}" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

// Panels describe their header glyph with an emoji; render matching line icons for
// the structural ones and keep the rest as warm illustrated emoji.
const PANEL_ICONS: Record<string, string> = {
  '🎒': 'backpack',
  '🧰': 'box',
  '🛒': 'basket',
  '⚒️': 'hammer',
  '🏗️': 'build',
  '📦': 'box',
  '🛠️': 'hammer',
  '💬': 'chat',
  '⛰️': 'mountain',
  '📬': 'mail',
  '📋': 'clipboard',
  '🗿': 'shrine',
  '🗺️': 'map',
  '🎯': 'target',
  '⏸️': 'pause',
  '📖': 'book',
  '⚙️': 'sliders',
  '🎣': 'fish',
  '☀️': 'sun',
  '🏡': 'home',
};

export function panelIcon(key: string): string {
  const name = PANEL_ICONS[key];
  if (name) return icon(name);
  return `<span class="m-emoji">${String(key).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))}</span>`;
}
