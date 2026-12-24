import * as THREE from 'three';
import type { CharacterLook, FigureLook, ToolType } from '../../core/types';
import { LOOK_OPTIONS } from '../../data/items';

// ─────────────────────────────────────────────────────────────
// Shared material & geometry caches
// ─────────────────────────────────────────────────────────────
export interface MatOpts {
  rough?: number;
  metal?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  transparent?: boolean;
  flat?: boolean;
  side?: THREE.Side;
  depthWrite?: boolean;
  color?: string;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();

export function MAT(color: string, opts: MatOpts = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${JSON.stringify(opts)}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: opts.color ?? color,
      roughness: opts.rough ?? 0.82,
      metalness: opts.metal ?? 0.02,
      flatShading: opts.flat ?? true,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color('#000000'),
      emissiveIntensity: opts.emissiveIntensity ?? 1,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide,
      depthWrite: opts.depthWrite ?? true,
    });
    matCache.set(key, m);
  }
  return m;
}

/** Shared materials whose intensity changes with the time of day / seasons. */
export const SPECIAL_MATS = {
  window: MAT('window', { color: '#ffe7ae', rough: 0.3, emissive: '#ffc466', emissiveIntensity: 0.25 }),
  lamp: MAT('lamp', { color: '#ffe3a0', rough: 0.4, emissive: '#ffbb55', emissiveIntensity: 0.4 }),
  torch: MAT('torch', { color: '#ffb45e', rough: 0.5, emissive: '#ff8a2a', emissiveIntensity: 1.6 }),
  rune: MAT('rune', { color: '#a8f0dc', rough: 0.3, emissive: '#63d6b8', emissiveIntensity: 1.2 }),
  shrineGlow: MAT('shrineGlow', { color: '#ffe7a0', rough: 0.3, emissive: '#f4c15f', emissiveIntensity: 1.0 }),
  crystal: MAT('crystal', { color: '#8fd8f0', rough: 0.18, metal: 0.1, emissive: '#3aa6cf', emissiveIntensity: 0.7 }),
  gem: MAT('gem', { color: '#e489e2', rough: 0.15, metal: 0.15, emissive: '#b34bb0', emissiveIntensity: 0.65 }),
  water: MAT('fountainWater', { color: '#6fc4dd', rough: 0.15, metal: 0.15, opacity: 0.85, emissive: '#2f86a0', emissiveIntensity: 0.25 }),
  glass: MAT('glass', { color: '#bfe6ea', rough: 0.1, metal: 0.1, opacity: 0.38, transparent: true, depthWrite: false }),
  glassBroken: MAT('glassBroken', { color: '#a9b8b0', rough: 0.45, opacity: 0.42, transparent: true, depthWrite: false }),
};

// Seasonal foliage materials (updated by applySeason).
export const SEASON_MATS = {
  oak: MAT('leafOak', { color: '#6ea055', rough: 0.9 }),
  oakLight: MAT('leafOakLight', { color: '#8fbd62', rough: 0.9 }),
  pine: MAT('leafPine', { color: '#3f7350', rough: 0.9 }),
  pineLight: MAT('leafPineLight', { color: '#548a60', rough: 0.9 }),
  bush: MAT('leafBush', { color: '#5f9356', rough: 0.9 }),
  snowfall: MAT('snowCap', { color: '#f4f8fb', rough: 0.95 }),
};

const geoCache = new Map<string, THREE.BufferGeometry>();

export function GBox(): THREE.BoxGeometry {
  let g = geoCache.get('box') as THREE.BoxGeometry | undefined;
  if (!g) { g = new THREE.BoxGeometry(1, 1, 1); geoCache.set('box', g); }
  return g;
}

export function GSphere(seg = 8): THREE.SphereGeometry {
  const k = `sph${seg}`;
  let g = geoCache.get(k) as THREE.SphereGeometry | undefined;
  if (!g) { g = new THREE.SphereGeometry(1, seg, Math.max(5, Math.floor(seg * 0.75))); geoCache.set(k, g); }
  return g;
}

export function GIco(detail = 0): THREE.IcosahedronGeometry {
  const k = `ico${detail}`;
  let g = geoCache.get(k) as THREE.IcosahedronGeometry | undefined;
  if (!g) { g = new THREE.IcosahedronGeometry(1, detail); geoCache.set(k, g); }
  return g;
}

export function GDodeca(): THREE.DodecahedronGeometry {
  let g = geoCache.get('dod') as THREE.DodecahedronGeometry | undefined;
  if (!g) { g = new THREE.DodecahedronGeometry(1, 0); geoCache.set('dod', g); }
  return g;
}

export function GCyl(ratio = 1, seg = 8): THREE.CylinderGeometry {
  const k = `cyl${ratio.toFixed(3)}:${seg}`;
  let g = geoCache.get(k) as THREE.CylinderGeometry | undefined;
  if (!g) { g = new THREE.CylinderGeometry(ratio, 1, 1, seg); geoCache.set(k, g); }
  return g;
}

export function GCone(seg = 6): THREE.ConeGeometry {
  const k = `cone${seg}`;
  let g = geoCache.get(k) as THREE.ConeGeometry | undefined;
  if (!g) { g = new THREE.ConeGeometry(1, 1, seg); geoCache.set(k, g); }
  return g;
}

export function GPlane(): THREE.PlaneGeometry {
  let g = geoCache.get('plane') as THREE.PlaneGeometry | undefined;
  if (!g) { g = new THREE.PlaneGeometry(1, 1); geoCache.set('plane', g); }
  return g;
}

export interface MeshOpts {
  rx?: number; ry?: number; rz?: number;
  cast?: boolean; recv?: boolean;
  sx?: number; sy?: number; sz?: number;
}

function finish(mesh: THREE.Mesh, o: MeshOpts): THREE.Mesh {
  if (o.rx) mesh.rotation.x = o.rx;
  if (o.ry) mesh.rotation.y = o.ry;
  if (o.rz) mesh.rotation.z = o.rz;
  if (o.sx !== undefined || o.sy !== undefined || o.sz !== undefined) {
    mesh.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
  }
  mesh.castShadow = o.cast ?? true;
  mesh.receiveShadow = o.recv ?? true;
  return mesh;
}

/** Box helper. x,y,z is the CENTER of the box. */
export function mkBox(parent: THREE.Object3D, material: THREE.Material | string, w: number, h: number, d: number, x: number, y: number, z: number, o: MeshOpts = {}): THREE.Mesh {
  const m = new THREE.Mesh(GBox(), typeof material === 'string' ? MAT(material) : material);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  finish(m, o);
  parent.add(m);
  return m;
}

export function mkSphere(parent: THREE.Object3D, material: THREE.Material | string, r: number, x: number, y: number, z: number, o: MeshOpts & { seg?: number } = {}): THREE.Mesh {
  const m = new THREE.Mesh(GSphere(o.seg ?? 8), typeof material === 'string' ? MAT(material) : material);
  m.position.set(x, y, z);
  const sx = (o.sx ?? 1) * r, sy = (o.sy ?? 1) * r, sz = (o.sz ?? 1) * r;
  finish(m, { ...o, sx, sy, sz });
  parent.add(m);
  return m;
}

export function mkIco(parent: THREE.Object3D, material: THREE.Material | string, r: number, x: number, y: number, z: number, o: MeshOpts = {}): THREE.Mesh {
  const m = new THREE.Mesh(GIco(0), typeof material === 'string' ? MAT(material) : material);
  m.position.set(x, y, z);
  const sx = (o.sx ?? 1) * r, sy = (o.sy ?? 1) * r, sz = (o.sz ?? 1) * r;
  finish(m, { ...o, sx, sy, sz });
  parent.add(m);
  return m;
}

export function mkDodeca(parent: THREE.Object3D, material: THREE.Material | string, r: number, x: number, y: number, z: number, o: MeshOpts = {}): THREE.Mesh {
  const m = new THREE.Mesh(GDodeca(), typeof material === 'string' ? MAT(material) : material);
  m.position.set(x, y, z);
  const sc = o.sx ?? 1;
  finish(m, { ...o, sx: sc * r, sy: (o.sy ?? sc) * r, sz: (o.sz ?? sc) * r });
  parent.add(m);
  return m;
}

/** Cylinder with bottom radius r, top radius r*ratio, height h, centered at y. */
export function mkCyl(parent: THREE.Object3D, material: THREE.Material | string, r: number, h: number, x: number, y: number, z: number, o: MeshOpts & { ratio?: number; seg?: number; rTop?: number; rBot?: number } = {}): THREE.Mesh {
  let geo: THREE.BufferGeometry;
  let baseR = r;
  if (o.rTop !== undefined && o.rBot !== undefined) {
    if (o.rTop === o.rBot) geo = GCyl(1, o.seg ?? 8);
    else geo = new THREE.CylinderGeometry(o.rTop, o.rBot, 1, o.seg ?? 8);
    baseR = 1;
  } else {
    geo = GCyl(o.ratio ?? 1, o.seg ?? 8);
  }
  const m = new THREE.Mesh(geo, typeof material === 'string' ? MAT(material) : material);
  m.position.set(x, y, z);
  finish(m, { ...o, sx: (o.sx ?? 1) * baseR, sy: (o.sy ?? 1) * h, sz: (o.sz ?? 1) * baseR });
  parent.add(m);
  return m;
}

export function mkCone(parent: THREE.Object3D, material: THREE.Material | string, r: number, h: number, x: number, y: number, z: number, o: MeshOpts & { seg?: number } = {}): THREE.Mesh {
  const m = new THREE.Mesh(GCone(o.seg ?? 6), typeof material === 'string' ? MAT(material) : material);
  m.position.set(x, y, z);
  finish(m, { ...o, sx: (o.sx ?? 1) * r, sy: (o.sy ?? 1) * h, sz: (o.sz ?? 1) * r });
  parent.add(m);
  return m;
}

export function group(name = ''): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  return g;
}

/** Create a canvas texture with stylised text, used for shop signs. */
export function signTexture(text: string, opts: { bg?: string; fg?: string; border?: string; sub?: string; w?: number; h?: number } = {}): THREE.CanvasTexture {
  const w = opts.w ?? 512, h = opts.h ?? 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = opts.bg ?? '#3e5b45';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = opts.border ?? '#f1dfb6';
  g.lineWidth = Math.max(8, w * 0.025);
  g.strokeRect(14, 14, w - 28, h - 28);
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.lineWidth = 3;
  g.strokeRect(28, 28, w - 56, h - 56);
  g.fillStyle = opts.fg ?? '#fff3d6';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const size = Math.floor(h * (opts.sub ? 0.34 : 0.42));
  g.font = `700 ${size}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif`;
  g.fillText(text, w / 2, opts.sub ? h * 0.43 : h * 0.52);
  if (opts.sub) {
    g.font = `500 ${Math.floor(h * 0.15)}px Georgia, serif`;
    g.fillStyle = 'rgba(255,240,210,0.75)';
    g.fillText(opts.sub, w / 2, h * 0.73);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function signBoard(parent: THREE.Object3D, text: string, w: number, h: number, x: number, y: number, z: number, opts: { bg?: string; fg?: string; border?: string; sub?: string; ry?: number; twoSided?: boolean } = {}): THREE.Group {
  const grp = group('sign');
  grp.position.set(x, y, z);
  if (opts.ry) grp.rotation.y = opts.ry;
  const frame = mkBox(grp, '#5d4531', w + 0.16, h + 0.16, 0.09, 0, 0, 0);
  frame.castShadow = true;
  const tex = signTexture(text, opts);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.02 });
  const face = new THREE.Mesh(GPlane(), mat);
  face.scale.set(w, h, 1);
  face.position.z = 0.051;
  grp.add(face);
  if (opts.twoSided) {
    const back = new THREE.Mesh(GPlane(), mat);
    back.scale.set(w, h, 1);
    back.position.z = -0.051;
    back.rotation.y = Math.PI;
    grp.add(back);
  }
  parent.add(grp);
  return grp;
}

// ─────────────────────────────────────────────────────────────
// Characters
// ─────────────────────────────────────────────────────────────
export interface FigureRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  handR: THREE.Group;
  handL: THREE.Group;
  toolMount: THREE.Group;
  look: FigureLook;
}

export function toFigureLook(look: CharacterLook): FigureLook {
  const hats: FigureLook['hat'][] = ['none', 'straw', 'bandana', 'cap'];
  return {
    skin: LOOK_OPTIONS.skin[look.skin % LOOK_OPTIONS.skin.length],
    hair: LOOK_OPTIONS.hair[look.hair % LOOK_OPTIONS.hair.length],
    hairStyle: look.hairStyle % 4,
    shirt: LOOK_OPTIONS.shirt[look.shirt % LOOK_OPTIONS.shirt.length],
    pants: LOOK_OPTIONS.pants[look.pants % LOOK_OPTIONS.pants.length],
    hat: hats[look.hat % hats.length],
    hatColor: '#d6a953',
  };
}

const TORUS_EYE = new THREE.TorusGeometry(0.072, 0.015, 5, 12);

export function createFigure(look: FigureLook): FigureRig {
  const root = group('figure');
  const scale = look.scale ?? 1;
  root.scale.setScalar(scale);
  const body = group('body');
  root.add(body);

  const skin = MAT(look.skin);
  const hair = MAT(look.hair);
  const shirt = MAT(look.shirt);
  const pants = MAT(look.pants);
  const dark = MAT('#2b2421');
  const shoe = MAT('#4b382d');

  // Legs
  const legL = group('legL');
  legL.position.set(-0.145, 0.62, 0);
  const legR = group('legR');
  legR.position.set(0.145, 0.62, 0);
  body.add(legL, legR);
  for (const leg of [legL, legR]) {
    mkBox(leg, pants, 0.2, 0.46, 0.23, 0, -0.23, 0);
    mkBox(leg, shoe, 0.23, 0.15, 0.32, 0, -0.5, 0.045);
    mkBox(leg, MAT('#2f2622'), 0.24, 0.045, 0.33, 0, -0.575, 0.045);
  }

  // Torso
  const torso = group('torso');
  torso.position.set(0, 0.62, 0);
  body.add(torso);
  mkBox(torso, shirt, 0.5, 0.5, 0.31, 0, 0.28, 0);
  // Overall bib and straps (subtle, matches pants colour).
  mkBox(torso, pants, 0.33, 0.3, 0.035, 0, 0.2, 0.163);
  mkBox(torso, pants, 0.065, 0.22, 0.035, -0.15, 0.48, 0.15, { rx: 0.15 });
  mkBox(torso, pants, 0.065, 0.22, 0.035, 0.15, 0.48, 0.15, { rx: 0.15 });
  mkBox(torso, MAT('#d8b25e'), 0.06, 0.06, 0.03, -0.15, 0.5, 0.178);
  mkBox(torso, MAT('#d8b25e'), 0.06, 0.06, 0.03, 0.15, 0.5, 0.178);
  mkBox(torso, shirt, 0.22, 0.07, 0.02, 0, 0.54, 0.16); // collar
  mkBox(torso, MAT('#3b2c23'), 0.52, 0.06, 0.33, 0, 0.04, 0); // belt

  // Arms
  const armL = group('armL');
  armL.position.set(-0.315, 0.5, 0);
  const armR = group('armR');
  armR.position.set(0.315, 0.5, 0);
  torso.add(armL, armR);
  for (const [arm, side] of [[armL, -1], [armR, 1]] as [THREE.Group, number][]) {
    mkBox(torso, shirt, 0.13, 0.2, 0.24, side * 0.32, 0.46, 0); // shoulder cap
    mkBox(arm, shirt, 0.15, 0.3, 0.18, 0, -0.13, 0);
    mkBox(arm, skin, 0.135, 0.2, 0.155, 0, -0.36, 0);
    mkBox(arm, skin, 0.15, 0.15, 0.17, 0, -0.49, 0.005);
  }
  const handR = group('handR');
  handR.position.set(0, -0.5, 0.03);
  armR.add(handR);
  const handL = group('handL');
  handL.position.set(0, -0.5, 0.03);
  armL.add(handL);
  const toolMount = group('toolMount');
  handR.add(toolMount);

  // Head
  const head = group('head');
  head.position.set(0, 0.82, 0);
  torso.add(head);

  mkSphere(head, skin, 0.3, 0, 0.12, 0, { sx: 1, sy: 0.95, sz: 0.95, seg: 10 });
  mkBox(head, skin, 0.075, 0.11, 0.09, 0, 0.03, 0); // neck
  // Ears
  mkSphere(head, skin, 0.07, -0.29, 0.11, 0, { sx: 0.55, sy: 1, sz: 0.8, seg: 6 });
  mkSphere(head, skin, 0.07, 0.29, 0.11, 0, { sx: 0.55, sy: 1, sz: 0.8, seg: 6 });
  // Eyes
  for (const sx of [-1, 1]) {
    mkSphere(head, dark, 0.042, sx * 0.108, 0.145, 0.263, { sz: 0.45, seg: 6 });
    mkSphere(head, MAT('#ffffff'), 0.013, sx * 0.108 - 0.014, 0.163, 0.283, { seg: 5 });
    // Blush
    mkSphere(head, MAT('#ef9b8f'), 0.045, sx * 0.185, 0.075, 0.24, { sx: 1, sy: 0.55, sz: 0.22, seg: 6, cast: false });
    // Eyebrows
    mkBox(head, hair, 0.075, 0.018, 0.02, sx * 0.108, 0.222, 0.272, { rz: sx * -0.12 });
  }
  // Mouth
  mkBox(head, MAT('#9a564b'), 0.07, 0.022, 0.025, 0, 0.035, 0.282);

  // Hair styles (0 short, 1 bob, 2 bun, 3 long)
  const hs = look.hairStyle;
  mkSphere(head, hair, 0.315, 0, 0.2, -0.055, { sx: 1.01, sy: 0.72, sz: 0.98, seg: 8 });
  mkBox(head, hair, 0.56, 0.24, 0.18, 0, 0.13, -0.235);
  // Fringe
  mkBox(head, hair, 0.36, 0.11, 0.09, -0.06, 0.32, 0.22, { rz: 0.12 });
  mkBox(head, hair, 0.18, 0.09, 0.09, 0.17, 0.31, 0.225, { rz: -0.18 });
  if (hs === 1) {
    mkBox(head, hair, 0.12, 0.38, 0.26, -0.29, 0.02, -0.02);
    mkBox(head, hair, 0.12, 0.38, 0.26, 0.29, 0.02, -0.02);
    mkBox(head, hair, 0.5, 0.14, 0.24, 0, -0.14, -0.09);
  } else if (hs === 2) {
    mkSphere(head, hair, 0.17, 0, 0.43, -0.16, { seg: 8 });
    mkBox(head, MAT('#d8b25e'), 0.19, 0.04, 0.05, 0, 0.38, -0.03);
    mkBox(head, hair, 0.1, 0.25, 0.2, -0.285, 0.02, 0.0);
    mkBox(head, hair, 0.1, 0.25, 0.2, 0.285, 0.02, 0.0);
  } else if (hs === 3) {
    mkBox(head, hair, 0.6, 0.52, 0.16, 0, -0.11, -0.23);
    mkBox(head, hair, 0.12, 0.5, 0.23, -0.295, -0.08, -0.03);
    mkBox(head, hair, 0.12, 0.5, 0.23, 0.295, -0.08, -0.03);
    mkBox(head, hair, 0.5, 0.12, 0.2, 0, -0.38, -0.2);
  }

  // Beard
  if (look.beard) {
    mkSphere(head, hair, 0.28, 0, 0.0, 0.07, { sx: 1.0, sy: 0.85, sz: 0.82, seg: 8 });
    mkBox(head, hair, 0.26, 0.1, 0.08, 0, 0.085, 0.235);
    mkBox(head, hair, 0.17, 0.16, 0.1, 0, -0.08, 0.265);
  }

  // Glasses
  if (look.glasses) {
    for (const sx of [-1, 1]) {
      const ring = new THREE.Mesh(TORUS_EYE, MAT('#3b2f2a', { rough: 0.5 }));
      ring.position.set(sx * 0.108, 0.15, 0.3);
      head.add(ring);
    }
    mkBox(head, '#3b2f2a', 0.07, 0.018, 0.02, 0, 0.15, 0.3);
  }

  // Hats
  const hat = look.hat;
  if (hat === 'straw') {
    mkCyl(head, MAT('#dfb863'), 0.52, 0.045, 0, 0.36, -0.01, { seg: 14 });
    mkCyl(head, MAT('#d3a851'), 0.25, 0.22, 0, 0.47, -0.01, { ratio: 0.82, seg: 12 });
    mkCyl(head, MAT('#a66548'), 0.265, 0.055, 0, 0.4, -0.01, { seg: 12 });
    mkBox(head, MAT('#a66548'), 0.09, 0.16, 0.035, 0.24, 0.36, 0.1, { rz: -0.45 });
  } else if (hat === 'bandana') {
    mkSphere(head, MAT(look.hatColor ?? '#b7493c'), 0.328, 0, 0.27, -0.02, { sx: 1.02, sy: 0.55, sz: 1.0, seg: 8 });
    mkBox(head, MAT(look.hatColor ?? '#b7493c'), 0.14, 0.13, 0.06, 0.2, 0.28, -0.24, { rz: 0.5 });
    mkBox(head, MAT(look.hatColor ?? '#b7493c'), 0.12, 0.2, 0.05, 0.29, 0.18, -0.25, { rz: -0.35 });
  } else if (hat === 'cap') {
    mkSphere(head, MAT(look.hatColor ?? '#d66b4f'), 0.322, 0, 0.26, -0.03, { sx: 1.02, sy: 0.66, sz: 1.0, seg: 10 });
    mkBox(head, MAT(look.hatColor ?? '#d66b4f'), 0.42, 0.045, 0.32, 0, 0.28, 0.29, { rx: 0.12 });
    mkSphere(head, MAT(look.hatColor ?? '#d66b4f'), 0.045, 0, 0.48, -0.03, { seg: 6 });
  } else if (hat === 'chef') {
    mkCyl(head, MAT('#f6f1e5'), 0.27, 0.25, 0, 0.46, -0.03, { seg: 12 });
    mkSphere(head, MAT('#fbf7ee'), 0.22, -0.12, 0.63, -0.03, { sx: 1, sy: 0.8, sz: 1, seg: 7 });
    mkSphere(head, MAT('#fbf7ee'), 0.24, 0.1, 0.65, -0.03, { sx: 1, sy: 0.8, sz: 1, seg: 7 });
    mkSphere(head, MAT('#fbf7ee'), 0.2, 0, 0.62, -0.13, { sx: 1, sy: 0.8, sz: 1, seg: 7 });
    mkCyl(head, MAT('#e6dcc4'), 0.275, 0.06, 0, 0.35, -0.03, { seg: 12 });
  } else if (hat === 'flower') {
    const fc = MAT(look.hatColor ?? '#f0c5a8');
    const center = MAT('#f0c24f');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      mkSphere(head, fc, 0.055, 0.22 + Math.cos(a) * 0.075, 0.35 + Math.sin(a) * 0.075, 0.12, { seg: 6, sz: 0.5 });
    }
    mkSphere(head, center, 0.045, 0.22, 0.35, 0.14, { seg: 6 });
  }

  return { root, body, torso, head, armL, armR, legL, legR, handR, handL, toolMount, look };
}

// ─────────────────────────────────────────────────────────────
// Held tools
// ─────────────────────────────────────────────────────────────
export interface ToolMeshRig {
  group: THREE.Group;
  tip?: THREE.Object3D;
}

const metalMat = MAT('#a9b3b8', { metal: 0.65, rough: 0.38 });
const woodMat = MAT('#9a6b43');
const woodDark = MAT('#6f4a30');

export function createToolMesh(tool: ToolType | 'seed' | 'food' | 'none', tier = 0): ToolMeshRig {
  const g = group('tool');
  let tip: THREE.Object3D | undefined;
  if (tool === 'hoe') {
    mkCyl(g, woodMat, 0.035, 1.25, 0, -0.28, 0, { ratio: 0.82, seg: 6 });
    const head = group();
    head.position.set(0, -0.9, 0.06);
    head.rotation.x = 0.25;
    mkBox(head, metalMat, 0.1, 0.13, 0.36, 0, 0, 0.12);
    mkBox(head, tier >= 1 ? MAT('#c98958', { metal: 0.55, rough: 0.4 }) : metalMat, 0.12, 0.035, 0.42, 0, -0.06, 0.16);
    g.add(head);
  } else if (tool === 'axe') {
    mkCyl(g, woodMat, 0.038, 1.0, 0, -0.2, 0, { ratio: 0.82, seg: 6 });
    const hm = tier >= 2 ? metalMat : tier === 1 ? MAT('#cf8b58', { metal: 0.6, rough: 0.4 }) : MAT('#8f9699', { metal: 0.5, rough: 0.5 });
    mkBox(g, hm, 0.1, 0.32, 0.24, 0.03, -0.64, 0.14);
    mkBox(g, MAT('#e2e6e8', { metal: 0.7, rough: 0.3 }), 0.07, 0.34, 0.1, 0.03, -0.64, 0.28);
    mkBox(g, woodDark, 0.11, 0.13, 0.12, 0, -0.64, 0.02);
  } else if (tool === 'pickaxe') {
    const pm = tier >= 2 ? metalMat : tier === 1 ? MAT('#d28d5c', { metal: 0.6, rough: 0.4 }) : metalMat;
    mkCyl(g, woodMat, 0.04, 1.08, 0, -0.26, 0, { ratio: 0.82, seg: 6 });
    mkBox(g, pm, 0.65, 0.12, 0.12, 0, -0.78, 0.0);
    mkCone(g, pm, 0.075, 0.2, -0.36, -0.78, 0, { rz: Math.PI / 2, seg: 5 });
    mkCone(g, pm, 0.075, 0.2, 0.36, -0.78, 0, { rz: -Math.PI / 2, seg: 5 });
    mkBox(g, woodDark, 0.13, 0.16, 0.14, 0, -0.78, 0);
  } else if (tool === 'can') {
    const canMat = tier >= 1 ? MAT('#c98d5b', { metal: 0.55, rough: 0.42 }) : MAT('#7fa8b5', { metal: 0.45, rough: 0.5 });
    mkCyl(g, canMat, 0.19, 0.3, 0, -0.15, 0.08, { seg: 10 });
    mkCyl(g, MAT('#5b7f8c', { metal: 0.4, rough: 0.5 }), 0.2, 0.035, 0, -0.01, 0.08, { seg: 10 });
    const spout = mkCyl(g, canMat, 0.055, 0.42, 0, -0.05, 0.36, { ratio: 0.65, seg: 6 });
    spout.rotation.x = -0.95;
    const rose = mkCyl(g, MAT('#d9b968', { metal: 0.4, rough: 0.5 }), 0.11, 0.06, 0, 0.12, 0.51, { ratio: 1.1, seg: 8 });
    rose.rotation.x = -0.95;
    // Handle arc
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 5, 10, Math.PI), canMat);
    handle.position.set(0, 0.0, 0.08);
    handle.rotation.y = Math.PI / 2;
    handle.castShadow = true;
    g.add(handle);
    g.rotation.x = 0.45;
  } else if (tool === 'rod') {
    mkCyl(g, woodMat, 0.032, 0.32, 0, -0.05, 0, { ratio: 0.9, seg: 6 });
    mkCyl(g, MAT(tier >= 1 ? '#7cd0c4' : '#b89258'), 0.028, 1.75, 0, 0.9, 0.04, { ratio: 0.38, seg: 6, rx: -0.2 });
    mkSphere(g, MAT('#d9b25e', { metal: 0.45, rough: 0.4 }), 0.075, 0, 0.02, 0.12, { seg: 6 });
    mkCyl(g, MAT('#3c3a39'), 0.018, 0.15, 0.06, 0.02, 0.12, { rz: 1.1, seg: 5 });
    tip = new THREE.Object3D();
    tip.position.set(0, 1.74, -0.3);
    g.add(tip);
  } else if (tool === 'seed') {
    mkSphere(g, MAT('#d9b276'), 0.15, 0, -0.1, 0.05, { sx: 0.95, sy: 1.15, sz: 0.85, seg: 7 });
    mkCyl(g, MAT('#7b5a3b'), 0.085, 0.07, 0, 0.07, 0.05, { seg: 7 });
    mkCone(g, MAT('#6da55c'), 0.08, 0.14, 0.05, 0.15, 0.04, { rz: -0.4, seg: 5 });
    mkCone(g, MAT('#80b56b'), 0.07, 0.12, -0.06, 0.13, 0.04, { rz: 0.4, seg: 5 });
    mkBox(g, MAT('#f2e3bf'), 0.15, 0.1, 0.02, 0, -0.08, 0.185);
  } else if (tool === 'food') {
    mkCyl(g, MAT('#f1e4cd'), 0.16, 0.05, 0, -0.1, 0.06, { seg: 10 });
    mkCyl(g, MAT('#e9c98f'), 0.11, 0.07, 0, -0.05, 0.06, { seg: 10 });
    mkSphere(g, MAT('#d9644c'), 0.06, 0.02, 0.0, 0.06, { seg: 6 });
    mkSphere(g, MAT('#7aa85d'), 0.04, -0.05, 0.01, 0.09, { seg: 5 });
  }
  return { group: g, tip };
}
