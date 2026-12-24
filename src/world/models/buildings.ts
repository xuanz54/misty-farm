import * as THREE from 'three';
import {
  GCone, MAT, SPECIAL_MATS, group, mkBox, mkCone, mkCyl, mkIco, mkSphere, signBoard,
} from './core';

function hipRoof(parent: THREE.Object3D, material: THREE.Material | string, width: number, depth: number, height: number, x: number, yBase: number, z: number, ry = 0): THREE.Mesh {
  const m = new THREE.Mesh(GCone(4), typeof material === 'string' ? MAT(material) : material);
  m.rotation.y = Math.PI / 4 + ry;
  m.scale.set(width / 1.4142, height, depth / 1.4142);
  m.position.set(x, yBase + height / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function windowBox(parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, ry = 0, flowers = false, shutters = false): THREE.Group {
  const g = group('window');
  g.position.set(x, y, z);
  g.rotation.y = ry;
  mkBox(g, MAT('#7a5a40'), w + 0.22, h + 0.22, 0.12, 0, 0, 0);
  mkBox(g, SPECIAL_MATS.window, w, h, 0.08, 0, 0, 0.055, { cast: false });
  mkBox(g, MAT('#f3e6ca'), 0.07, h, 0.1, 0, 0, 0.09);
  mkBox(g, MAT('#f3e6ca'), w, 0.07, 0.1, 0, 0, 0.09);
  mkBox(g, MAT('#8b6849'), w + 0.34, 0.1, 0.22, 0, -h / 2 - 0.12, 0.1);
  if (shutters) {
    mkBox(g, MAT('#6e9279'), 0.16, h + 0.1, 0.07, -w / 2 - 0.17, 0, 0.05);
    mkBox(g, MAT('#6e9279'), 0.16, h + 0.1, 0.07, w / 2 + 0.17, 0, 0.05);
  }
  if (flowers) {
    mkBox(g, MAT('#8a6141'), w + 0.1, 0.22, 0.26, 0, -h / 2 - 0.28, 0.2);
    const cols = ['#eb8a78', '#f3d16a', '#f2e6d0', '#d68ab0'];
    for (let i = 0; i < 4; i++) {
      const fx = -w / 2 + 0.14 + (i / 3) * (w - 0.28);
      mkSphere(g, MAT('#6b9b5a'), 0.11, fx, -h / 2 - 0.18, 0.2, { sy: 0.75, seg: 5 });
      mkSphere(g, MAT(cols[i % cols.length]), 0.075, fx, -h / 2 - 0.11, 0.25, { seg: 5 });
    }
  }
  parent.add(g);
  return g;
}

function frontDoor(parent: THREE.Object3D, x: number, zFront: number, color = '#7c5438', stepColor = '#b7ad9a'): void {
  mkBox(parent, MAT('#6f5139'), 1.3, 2.15, 0.16, x, 1.4, zFront + 0.04);
  mkBox(parent, MAT(color), 1.04, 1.94, 0.13, x, 1.38, zFront + 0.1);
  mkBox(parent, MAT('#4f3828'), 0.04, 1.86, 0.04, x, 1.38, zFront + 0.175);
  mkBox(parent, MAT('#5e422d'), 0.44, 0.7, 0.06, x - 0.23, 1.7, zFront + 0.17);
  mkBox(parent, MAT('#5e422d'), 0.44, 0.7, 0.06, x + 0.23, 1.7, zFront + 0.17);
  mkBox(parent, MAT('#5e422d'), 0.44, 0.6, 0.06, x - 0.23, 0.9, zFront + 0.17);
  mkBox(parent, MAT('#5e422d'), 0.44, 0.6, 0.06, x + 0.23, 0.9, zFront + 0.17);
  mkSphere(parent, MAT('#e2ba5c', { metal: 0.6, rough: 0.35 }), 0.065, x + 0.36, 1.3, zFront + 0.2, { seg: 6 });
  mkBox(parent, MAT('#8f867a'), 1.55, 0.14, 0.72, x, 0.24, zFront + 0.6);
  mkBox(parent, MAT(stepColor), 1.15, 0.14, 0.48, x, 0.12, zFront + 0.45);
  // Porch canopy
  mkBox(parent, MAT('#74543b'), 1.72, 0.1, 0.72, x, 2.72, zFront + 0.4, { rx: 0.2 });
  mkBox(parent, MAT('#8a6647'), 0.1, 2.3, 0.1, x - 0.75, 1.35, zFront + 0.68);
  mkBox(parent, MAT('#8a6647'), 0.1, 2.3, 0.1, x + 0.75, 1.35, zFront + 0.68);
}

export function createHouse(level = 1): THREE.Group {
  const g = group('farmhouse');
  const w = 8.2, d = 6.2;
  const plaster = MAT('#f1dfbf');
  const plaster2 = MAT('#ead3b0');
  const timber = MAT('#77563c');
  const stone = MAT('#a9a191');
  mkBox(g, stone, w + 0.8, 0.5, d + 0.8, 0, 0.25, 0);
  mkBox(g, plaster, w, 3.2, d, 0, 2.0, 0);
  // Timber frame
  const beam = (x: number, y: number, z: number, bw: number, bh: number, bd: number) => mkBox(g, timber, bw, bh, bd, x, y, z);
  for (const x of [-w / 2, w / 2]) {
    for (const z of [-d / 2, d / 2]) beam(x, 1.95, z, 0.3, 3.3, 0.3);
  }
  beam(0, 3.57, d / 2 + 0.02, w + 0.1, 0.24, 0.28);
  beam(0, 3.57, -d / 2 - 0.02, w + 0.1, 0.24, 0.28);
  beam(w / 2 + 0.02, 3.57, 0, 0.28, 0.24, d + 0.1);
  beam(-w / 2 - 0.02, 3.57, 0, 0.28, 0.24, d + 0.1);
  beam(0.35, 1.95, d / 2 + 0.02, 0.24, 3.3, 0.24);
  beam(-4.05, 1.95, d / 2 + 0.02, 0.22, 3.3, 0.22);
  beam(w / 2 + 0.02, 1.95, -1.2, 0.24, 3.3, 0.22);
  // windows lower
  windowBox(g, -2.3, 2.05, d / 2 + 0.06, 1.25, 1.15, 0, true, true);
  windowBox(g, 0.25, 2.08, d / 2 + 0.06, 0.82, 0.9, 0, true, false);
  windowBox(g, w / 2 + 0.06, 2.05, 0.7, 1.15, 1.1, Math.PI / 2, false, true);
  windowBox(g, w / 2 + 0.06, 2.05, -1.5, 1.0, 1.05, Math.PI / 2, false, true);
  windowBox(g, -w / 2 - 0.06, 2.05, 0.6, 1.05, 1.05, -Math.PI / 2, false, true);
  windowBox(g, -w / 2 - 0.06, 2.05, -1.5, 1.05, 1.05, -Math.PI / 2, false, true);
  windowBox(g, -1.1, 2.05, -d / 2 - 0.06, 1.1, 1.0, Math.PI, false, true);
  frontDoor(g, 2.4, d / 2);

  if (level < 2) {
    hipRoof(g, '#b8654f', w + 1.6, d + 1.6, 2.85, 0, 3.62, 0);
    mkBox(g, MAT('#9f5240'), w + 1.5, 0.14, d + 1.5, 0, 3.68, 0);
    // Dormer
    mkBox(g, plaster2, 1.15, 0.85, 0.9, 0.4, 4.85, 1.45);
    hipRoof(g, '#b8654f', 1.5, 1.35, 0.75, 0.4, 5.26, 1.45);
    windowBox(g, 0.4, 4.82, 1.92, 0.55, 0.55, 0, false, false);
    // Chimney
    mkBox(g, stone, 0.72, 2.3, 0.72, -2.3, 5.65, -1.35);
    mkBox(g, MAT('#8b8375'), 0.9, 0.2, 0.9, -2.3, 6.86, -1.35);
  } else {
    // Skirt roof + upper storey + bigger roof
    hipRoof(g, '#a95b49', w + 1.2, d + 1.2, 1.3, 0, 3.56, 0);
    mkBox(g, plaster2, w - 1.3, 2.35, d - 1.1, 0, 4.95, 0);
    for (const x of [-w / 2 + 0.72, w / 2 - 0.72]) {
      for (const z of [-d / 2 + 0.62, d / 2 - 0.62]) beam(x, 4.95, z, 0.26, 2.4, 0.26);
    }
    mkBox(g, timber, w - 1.2, 0.22, 0.26, 0, 6.08, d / 2 - 0.6);
    mkBox(g, timber, w - 1.2, 0.22, 0.26, 0, 6.08, -d / 2 + 0.6);
    // Upper windows
    windowBox(g, -1.6, 5.12, d / 2 - 0.49, 1.05, 1.05, 0, true, true);
    windowBox(g, 0.9, 5.12, d / 2 - 0.49, 1.05, 1.05, 0, true, true);
    windowBox(g, w / 2 - 0.6, 5.12, 0.2, 1.1, 1.05, Math.PI / 2, false, true);
    windowBox(g, -w / 2 + 0.6, 5.12, -0.3, 1.1, 1.05, -Math.PI / 2, false, true);
    // Balcony
    mkBox(g, MAT('#8d6a4a'), 2.5, 0.14, 1.05, 0.6, 3.95, d / 2 + 0.2);
    for (let i = 0; i < 7; i++) mkBox(g, MAT('#9b7653'), 0.085, 0.72, 0.085, -0.52 + i * 0.37, 4.38, d / 2 + 0.66);
    mkBox(g, MAT('#9b7653'), 2.55, 0.1, 0.12, 0.6, 4.76, d / 2 + 0.66);
    mkBox(g, MAT('#9b7653'), 0.1, 0.86, 0.95, -0.58, 4.36, d / 2 + 0.2);
    mkBox(g, MAT('#9b7653'), 0.1, 0.86, 0.95, 1.78, 4.36, d / 2 + 0.2);
    hipRoof(g, '#b25e4b', w + 1.0, d + 0.9, 2.9, 0, 6.1, 0);
    mkBox(g, MAT('#9f5240'), w + 0.95, 0.14, d + 0.85, 0, 6.16, 0);
    // Small round attic window
    const frame = mkCyl(g, MAT('#7a5a40'), 0.42, 0.12, 0.2, 7.1, 2.43, { seg: 12, rx: Math.PI / 2 });
    frame.castShadow = false;
    mkCyl(g, SPECIAL_MATS.window, 0.31, 0.1, 0.2, 7.1, 2.5, { seg: 12, rx: Math.PI / 2, cast: false });
    // Taller chimney
    mkBox(g, stone, 0.75, 3.2, 0.75, -2.45, 7.2, -1.5);
    mkBox(g, MAT('#8b8375'), 0.95, 0.22, 0.95, -2.45, 8.88, -1.5);
    // Porch flower pots on balcony
    mkCyl(g, MAT('#c37f5d'), 0.2, 0.24, -0.2, 5.25, d / 2 + 0.05, { ratio: 1.15, seg: 8 });
    mkBox(g, MAT('#6b9b5a'), 0.48, 0.12, 0.44, -0.2, 5.03, d / 2 + 0.05);
  }
  // Warm porch lamp
  mkBox(g, MAT('#4e4238'), 0.09, 0.35, 0.09, 3.2, 2.55, d / 2 + 0.72);
  mkBox(g, SPECIAL_MATS.lamp, 0.24, 0.3, 0.24, 3.2, 2.45, d / 2 + 0.76, { cast: false });
  return g;
}

// ─────────────────────────────────────────────────────────────
// Farm outbuildings
// ─────────────────────────────────────────────────────────────
export function createCoop(): THREE.Group {
  const g = group('coop');
  const w = 4.8, d = 3.9;
  mkBox(g, MAT('#a69b88'), w + 0.5, 0.32, d + 0.5, 0, 0.16, 0);
  mkBox(g, MAT('#f0dcb8'), w, 2.5, d, 0, 1.57, 0);
  mkBox(g, MAT('#b56f4d'), w + 0.05, 0.68, d + 0.05, 0, 0.56, 0);
  const timber = MAT('#7d5b3e');
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) mkBox(g, timber, 0.24, 2.6, 0.24, x, 1.58, z);
  mkBox(g, timber, w + 0.12, 0.22, d + 0.12, 0, 2.84, 0);
  hipRoof(g, '#b26347', w + 1.25, d + 1.2, 1.85, 0, 2.9, 0);
  mkBox(g, MAT('#9b5340'), w + 1.1, 0.14, d + 1.05, 0, 2.95, 0);
  // Coop door + ramp
  mkBox(g, MAT('#6e4d34'), 1.15, 1.45, 0.13, 0, 1.02, d / 2 + 0.05);
  mkBox(g, MAT('#3c2b21'), 0.9, 1.2, 0.08, 0, 0.92, d / 2 + 0.12);
  mkBox(g, MAT('#a97b50'), 0.95, 0.09, 1.35, 0, 0.28, d / 2 + 0.72, { rx: 0.38 });
  for (let i = 0; i < 4; i++) mkBox(g, MAT('#8a6240'), 0.96, 0.035, 0.1, 0, 0.38 + i * 0.07, d / 2 + 0.42 + i * 0.19, { rx: 0.38 });
  mkBox(g, MAT('#f0dcb8'), 0.3, 0.2, 0.06, 0, 1.95, d / 2 + 0.1);
  windowBox(g, -1.55, 1.72, d / 2 + 0.05, 0.72, 0.72, 0, false, false);
  windowBox(g, 1.55, 1.72, d / 2 + 0.05, 0.72, 0.72, 0, false, true);
  windowBox(g, w / 2 + 0.05, 1.72, 0, 0.9, 0.85, Math.PI / 2, false, false);
  // Cupola + tiny weather vane
  mkBox(g, MAT('#e9d8b8'), 0.75, 0.62, 0.75, 0, 4.95, 0);
  hipRoof(g, '#9d5741', 1.05, 1.05, 0.62, 0, 5.25, 0);
  mkCyl(g, MAT('#4a4642', { metal: 0.5 }), 0.035, 0.7, 0, 6.2, 0, { seg: 5 });
  mkBox(g, MAT('#d2a54e'), 0.5, 0.25, 0.05, 0.1, 6.42, 0);
  signBoard(g, '鸡舍', 1.15, 0.46, 0, 2.38, d / 2 + 0.2, { bg: '#b9664b', fg: '#fff1d3', border: '#f0d9a8', sub: 'COOP' });
  // Hay bale beside
  mkCyl(g, MAT('#d9b65f', { rough: 0.95 }), 0.44, 0.85, 2.2, 0.44, -0.7, { seg: 9, rz: Math.PI / 2 });
  return g;
}

export function createBarn(): THREE.Group {
  const g = group('barn');
  const w = 6.8, d = 5.2;
  mkBox(g, MAT('#9c9383'), w + 0.6, 0.36, d + 0.6, 0, 0.18, 0);
  mkBox(g, MAT('#b65242'), w, 3.4, d, 0, 2.06, 0);
  const trim = MAT('#f3e7cf');
  for (const x of [-w / 2, 0, w / 2]) {
    for (const z of [-d / 2 - 0.03, d / 2 + 0.03]) mkBox(g, trim, x === 0 ? 0.2 : 0.26, 3.5, 0.14, x, 2.06, z);
  }
  mkBox(g, trim, w + 0.25, 0.22, 0.16, 0, 3.78, d / 2 + 0.03);
  mkBox(g, trim, 0.16, 3.5, d + 0.05, w / 2 + 0.03, 2.06, 0);
  mkBox(g, trim, 0.16, 3.5, d + 0.05, -w / 2 - 0.03, 2.06, 0);
  // Gambrel-style roof (two stacked low hips, wide then narrow)
  hipRoof(g, '#5a4a48', w + 1.5, d + 1.45, 1.35, 0, 3.78, 0);
  hipRoof(g, '#524240', w + 0.4, d + 0.1, 1.85, 0, 4.95, 0);
  // Big double doors with white X braces
  mkBox(g, MAT('#8c3f34'), 2.55, 2.65, 0.14, 0, 1.64, d / 2 + 0.08);
  mkBox(g, MAT('#a5493b'), 1.17, 2.42, 0.1, -0.61, 1.62, d / 2 + 0.16);
  mkBox(g, MAT('#a5493b'), 1.17, 2.42, 0.1, 0.61, 1.62, d / 2 + 0.16);
  for (const sx of [-1, 1]) {
    mkBox(g, trim, 1.0, 0.11, 0.06, sx * 0.61, 2.35, d / 2 + 0.225);
    mkBox(g, trim, 1.0, 0.11, 0.06, sx * 0.61, 0.9, d / 2 + 0.225);
    mkBox(g, trim, 0.1, 2.45, 0.06, sx * 0.61, 1.62, d / 2 + 0.225);
    mkBox(g, trim, 0.1, 2.95, 0.06, sx * 0.61, 1.62, d / 2 + 0.225, { rz: sx * 0.72 });
    mkBox(g, trim, 0.1, 2.95, 0.06, sx * 0.61, 1.62, d / 2 + 0.225, { rz: -sx * 0.72 });
    mkBox(g, MAT('#e2ba5c', { metal: 0.5 }), 0.11, 0.11, 0.1, sx * 0.12, 1.62, d / 2 + 0.25);
  }
  // Hayloft door + hoist beam
  mkBox(g, MAT('#855040'), 1.25, 1.15, 0.14, 0, 5.0, d / 2 + 0.38);
  mkBox(g, trim, 0.94, 0.92, 0.1, 0, 5.0, d / 2 + 0.45);
  mkBox(g, MAT('#5a3f33'), 0.85, 0.82, 0.07, 0, 5.0, d / 2 + 0.5);
  mkBox(g, trim, 0.09, 1.15, 0.06, 0, 5.0, d / 2 + 0.56, { rz: 0.78 });
  mkBox(g, MAT('#6c503c'), 0.16, 0.16, 1.15, 0, 5.88, d / 2 + 0.15);
  mkCyl(g, MAT('#4e4843'), 0.025, 0.75, 0, 5.58, d / 2 + 0.68, { seg: 5 });
  mkCyl(g, MAT('#d6b25e'), 0.19, 0.3, 0, 5.17, d / 2 + 0.68, { ratio: 0.8, seg: 7 });
  // Side windows
  windowBox(g, w / 2 + 0.05, 2.35, 0.8, 0.95, 0.95, Math.PI / 2, false, false);
  windowBox(g, w / 2 + 0.05, 2.35, -1.0, 0.95, 0.95, Math.PI / 2, false, false);
  windowBox(g, -w / 2 - 0.05, 2.3, 0, 1.05, 1.0, -Math.PI / 2, false, false);
  signBoard(g, '谷仓', 1.15, 0.46, 0, 3.42, d / 2 + 0.16, { bg: '#7d3b32', fg: '#fff1d3', border: '#f0d9a8', sub: 'BARN' });
  // Silo attachment on the left
  mkCyl(g, MAT('#d8cdb8'), 1.02, 5.6, -4.25, 2.9, -0.8, { seg: 12 });
  for (let i = 0; i < 4; i++) mkCyl(g, MAT('#a99e8b'), 1.045, 0.12, -4.25, 0.75 + i * 1.45, -0.8, { seg: 12 });
  mkCyl(g, MAT('#f1e7d2'), 1.08, 0.3, -4.25, 5.75, -0.8, { seg: 12 });
  mkSphere(g, MAT('#7c6e66'), 1.0, -4.25, 5.95, -0.8, { sy: 0.7, seg: 10 });
  mkCyl(g, MAT('#5a5652', { metal: 0.4 }), 0.035, 0.55, -4.25, 6.68, -0.8, { seg: 5 });
  windowBox(g, -3.12 + 0.08, 3.75, -0.8, 0.7, 0.78, Math.PI / 2, false, false);
  return g;
}

export function createGreenhouse(restored: boolean): THREE.Group {
  const g = group('greenhouse');
  const w = 7.0, d = 4.8;
  const stone = MAT('#b0a998');
  const frameMat = MAT(restored ? '#f0ead9' : '#7e7468');
  const glass = restored ? SPECIAL_MATS.glass : SPECIAL_MATS.glassBroken;
  mkBox(g, stone, w + 0.5, 0.5, d + 0.5, 0, 0.25, 0);
  mkBox(g, MAT(restored ? '#8a755c' : '#63594e'), w - 0.4, 0.12, d - 0.4, 0, 0.55, 0);
  if (restored) {
    mkBox(g, MAT('#6b5340'), w, 0.55, d, 0, 0.78, 0);
    mkBox(g, MAT('#7c5e46'), w + 0.12, 0.12, d + 0.12, 0, 1.08, 0);
  }
  const baseY = restored ? 1.12 : 0.56;
  const wallH = 2.55;
  // Corner & frame posts
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) {
    mkBox(g, frameMat, 0.14, wallH + 0.4, 0.14, x, baseY + wallH / 2, -d / 2);
    if (restored || x !== -w / 6) mkBox(g, frameMat, 0.14, wallH + 0.4, 0.14, x, baseY + wallH / 2, d / 2);
  }
  mkBox(g, frameMat, w + 0.12, 0.16, 0.16, 0, baseY + wallH, -d / 2);
  if (restored) mkBox(g, frameMat, w + 0.12, 0.16, 0.16, 0, baseY + wallH, d / 2);
  for (const z of [-d / 2, 0, d / 2]) {
    for (const x of [-w / 2, w / 2]) mkBox(g, frameMat, 0.14, wallH + 0.4, 0.14, x, baseY + wallH / 2, z);
  }
  // Glass walls
  if (restored) {
    mkBox(g, glass, w - 0.15, wallH - 0.25, d - 0.15, 0, baseY + wallH / 2, 0, { cast: false });
    // mullions (front and sides)
    for (const x of [-2.3, -1.1, 1.1, 2.3]) mkBox(g, frameMat, 0.07, wallH - 0.2, 0.07, x, baseY + wallH / 2, d / 2 + 0.03);
    for (const z of [-1.2, 1.2]) {
      mkBox(g, frameMat, 0.07, wallH - 0.2, 0.07, -w / 2 - 0.03, baseY + wallH / 2, z);
      mkBox(g, frameMat, 0.07, wallH - 0.2, 0.07, w / 2 + 0.03, baseY + wallH / 2, z);
    }
    mkBox(g, frameMat, w + 0.05, 0.08, 0.08, 0, baseY + 1.3, d / 2 + 0.03);
    mkBox(g, frameMat, 0.08, 0.08, d + 0.05, -w / 2 - 0.03, baseY + 1.3, 0);
    mkBox(g, frameMat, 0.08, 0.08, d + 0.05, w / 2 + 0.03, baseY + 1.3, 0);
    // Roof glass slopes (ridge along x)
    for (const s of [-1, 1]) {
      const slope = mkBox(g, glass, w + 0.2, 0.09, d * 0.66, 0, baseY + wallH + 0.88, s * d * 0.25, { rx: s * 0.68, cast: false });
      slope.name = 'glassRoof';
    }
    // Roof ridge + rafters
    mkBox(g, frameMat, w + 0.24, 0.14, 0.16, 0, baseY + wallH + 1.62, 0);
    for (let i = -3; i <= 3; i++) {
      const x = (i / 3.5) * (w / 2);
      for (const s of [-1, 1]) mkBox(g, frameMat, 0.08, 0.08, d * 0.57, x, baseY + wallH + 0.9, s * d * 0.235, { rx: s * 0.68 });
    }
    // Interior plants visible through glass
    const plantMat = MAT('#69a45a');
    const flowerCols = ['#e9675c', '#f2c94c', '#e58bb2'];
    for (let i = 0; i < 6; i++) {
      const x = -2.6 + (i % 3) * 2.4, z = -1.1 + Math.floor(i / 3) * 2.1;
      mkBox(g, MAT('#6b4f3b'), 1.6, 0.22, 0.75, x, 0.78, z);
      for (let j = 0; j < 3; j++) {
        mkSphere(g, plantMat, 0.3, x - 0.45 + j * 0.45, 1.12, z, { sy: 0.85, seg: 6 });
        mkSphere(g, MAT(flowerCols[(i + j) % 3]), 0.1, x - 0.45 + j * 0.45 + 0.1, 1.4, z + 0.08, { seg: 5 });
      }
    }
    // Front door
    mkBox(g, frameMat, 1.35, 2.45, 0.16, 0, 2.3, d / 2 + 0.08);
    mkBox(g, SPECIAL_MATS.glass, 1.08, 2.15, 0.08, 0, 2.28, d / 2 + 0.13, { cast: false });
    mkBox(g, frameMat, 0.08, 2.15, 0.1, 0, 2.28, d / 2 + 0.16);
    mkSphere(g, MAT('#e2ba5c', { metal: 0.6 }), 0.07, 0.38, 1.9, d / 2 + 0.2, { seg: 6 });
  } else {
    // Ruined: broken low walls, collapsed roof corner, scattered shards
    mkBox(g, glass, w - 0.2, 0.9, 0.09, 0, baseY + 0.45, -d / 2 + 0.05, { cast: false });
    mkBox(g, glass, 2.3, 1.3, 0.09, -2.2, baseY + 0.66, d / 2 - 0.05, { cast: false });
    mkBox(g, glass, 1.4, 0.7, 0.09, 2.5, baseY + 0.35, d / 2 - 0.05, { cast: false });
    mkBox(g, glass, 0.09, 1.4, 2.0, w / 2 - 0.05, baseY + 0.7, -1.1, { cast: false });
    mkBox(g, frameMat, w + 0.05, 0.14, 0.14, 0, baseY + wallH - 0.25, -d / 2, { rx: 0.06 });
    const sag = mkBox(g, frameMat, w + 0.05, 0.14, 0.14, 0.2, baseY + wallH - 0.65, d / 2, { rz: -0.1 });
    sag.rotation.x = 0.12;
    for (const x of [-2.3, -1.0, 2.4]) {
      const m = mkBox(g, frameMat, 0.12, wallH - 0.2, 0.12, x, baseY + (wallH - 0.3) / 2, d / 2, {});
      m.rotation.z = x > 2 ? -0.24 : x < -2 ? 0.07 : 0.05;
    }
    // Slope remnants
    const roof1 = mkBox(g, glass, w * 0.62, 0.08, d * 0.6, -1.4, baseY + wallH + 0.75, -d * 0.22, { rx: -0.68, cast: false });
    roof1.name = 'glassRoofRuined';
    mkBox(g, frameMat, w * 0.62, 0.12, 0.12, -1.4, baseY + wallH + 1.46, -0.1, { rz: 0.0 });
    // Shards on the ground
    for (let i = 0; i < 7; i++) {
      const x = -2.6 + i * 0.85, z = 1.8 + (i % 3) * 0.55;
      const s = mkBox(g, glass, 0.5 + (i % 3) * 0.2, 0.06, 0.38, x, 0.52, z, { ry: i * 0.8, cast: false });
      s.rotation.z = (i % 2 ? 0.22 : -0.16);
    }
    // Weeds reclaiming the ruin
    for (let i = 0; i < 6; i++) {
      mkIco(g, MAT('#6c8c52'), 0.3 + (i % 2) * 0.12, -2.8 + i * 1.1, 0.68, 0.7 + (i % 3) * 0.6, { sy: 0.65 });
    }
    signBoard(g, '待修复的温室', 2.1, 0.5, 0, 1.15, d / 2 + 0.35, { bg: '#5b5148', fg: '#f0e2c4', border: '#b9a480', sub: '可在木语工坊修复' });
  }
  return g;
}

export function createWell(): THREE.Group {
  const g = group('well');
  const stone = MAT('#b2ac9d');
  const stoneDark = MAT('#8f897b');
  mkCyl(g, stoneDark, 1.22, 0.25, 0, 0.125, 0, { seg: 12 });
  mkCyl(g, stone, 0.98, 0.78, 0, 0.65, 0, { seg: 12 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.13, 6, 14), stone);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.05;
  rim.castShadow = true;
  g.add(rim);
  mkCyl(g, SPECIAL_MATS.water, 0.83, 0.08, 0, 0.92, 0, { seg: 14, cast: false });
  // stone blocks accents
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    mkBox(g, MAT(i % 2 ? '#c3bcab' : '#a39c8d'), 0.34, 0.2, 0.16, Math.cos(a) * 0.96, 0.35 + (i % 3) * 0.19, Math.sin(a) * 0.96, { ry: -a + Math.PI / 2 });
  }
  const wood = MAT('#855f41');
  const woodDark = MAT('#6a4a34');
  for (const sx of [-1, 1]) {
    mkBox(g, woodDark, 0.13, 2.45, 0.13, sx * 0.9, 2.0, 0);
  }
  mkCyl(g, wood, 0.07, 2.0, 0, 2.65, 0, { seg: 6, rz: Math.PI / 2 });
  mkCyl(g, MAT('#c9b78f'), 0.025, 2.2, 0, 2.65, 0.05, { seg: 5, rz: Math.PI / 2 });
  mkCyl(g, woodDark, 0.07, 0.26, -1.12, 2.65, 0, { seg: 6, rz: Math.PI / 2 });
  // Handle crank
  mkBox(g, MAT('#5f635f', { metal: 0.5 }), 0.07, 0.45, 0.07, 1.15, 2.45, 0.12);
  mkCyl(g, woodDark, 0.045, 0.28, 1.15, 2.24, 0.24, { seg: 6, rx: Math.PI / 2 });
  // Roof
  hipRoof(g, '#a85a43', 2.95, 2.1, 1.05, 0, 3.2, 0);
  mkBox(g, '#8f4b38', 2.6, 0.1, 1.8, 0, 3.26, 0);
  // Rope + bucket
  mkCyl(g, MAT('#d6c39a'), 0.024, 1.15, 0.55, 2.1, 0, { seg: 4 });
  mkCyl(g, MAT('#966b45'), 0.22, 0.32, 0.55, 1.42, 0, { ratio: 0.86, seg: 8 });
  mkCyl(g, MAT('#577078'), 0.19, 0.05, 0.55, 1.58, 0, { seg: 8 });
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 5, 10, Math.PI), MAT('#5f5a52', { metal: 0.5 }));
  handle.position.set(0.55, 1.6, 0);
  handle.castShadow = true;
  g.add(handle);
  return g;
}

// ─────────────────────────────────────────────────────────────
// Town shops & houses
// ─────────────────────────────────────────────────────────────
export type ShopKind = 'grocery' | 'tackle' | 'tavern' | 'blacksmith' | 'carpenter';

export function createShop(kind: ShopKind, w: number, d: number): THREE.Group {
  const g = group(`shop_${kind}`);
  const theme = {
    grocery: { wall: '#f0e1c2', roof: '#5f8468', timber: '#806043', door: '#5f7f60', awning: '#6e9877', sign: { bg: '#45664f', fg: '#fff1d4', border: '#d7b56b', sub: 'GENERAL STORE · 种子与生活' } },
    tackle: { wall: '#dfe8e6', roof: '#4f708a', timber: '#5a6d7a', door: '#486c85', awning: '#5f8ba8', sign: { bg: '#3b5f7a', fg: '#f6efdc', border: '#c9d6d8', sub: "ALAN'S TACKLE · 鱼具与鱼讯" } },
    tavern: { wall: '#efd9b7', roof: '#7d4339', timber: '#6f4a35', door: '#8a4d37', awning: '#c27a4a', sign: { bg: '#7a3f34', fg: '#ffe9b8', border: '#e0b25c', sub: 'WARM LANTERN · 营业至深夜' } },
    blacksmith: { wall: '#aaa69d', roof: '#4d4e56', timber: '#594a41', door: '#5e5048', awning: '#7e6a5b', sign: { bg: '#4a4b52', fg: '#ffe6ba', border: '#d99a56', sub: 'BARTO FORGE · 农具升级' } },
    carpenter: { wall: '#dfc193', roof: '#5f7350', timber: '#825d3c', door: '#8a5e3c', awning: '#8fae72', sign: { bg: '#586b47', fg: '#fff1d0', border: '#e2c47e', sub: 'WOOD & TALE · 建造与修复' } },
  }[kind];
  const stone = MAT('#a59f92');
  const timber = MAT(theme.timber);
  mkBox(g, stone, w + 0.7, 0.42, d + 0.7, 0, 0.21, 0);
  mkBox(g, MAT(theme.wall), w, 3.25, d, 0, 2.02, 0);
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) mkBox(g, timber, 0.3, 3.3, 0.3, x, 2.02, z);
  mkBox(g, timber, w + 0.2, 0.24, 0.25, 0, 3.6, d / 2 + 0.02);
  mkBox(g, timber, w + 0.2, 0.24, 0.25, 0, 3.6, -d / 2 - 0.02);
  mkBox(g, timber, 0.25, 0.24, d + 0.2, w / 2 + 0.02, 3.6, 0);
  mkBox(g, timber, 0.25, 0.24, d + 0.2, -w / 2 - 0.02, 3.6, 0);
  // Extra decorative panels / braces
  mkBox(g, timber, w + 0.1, 0.16, d + 0.1, 0, 0.55, 0);
  hipRoof(g, theme.roof, w + 1.6, d + 1.5, 2.55, 0, 3.62, 0);
  mkBox(g, MAT(theme.roof), w + 1.45, 0.16, d + 1.35, 0, 3.68, 0);

  // Front door centered
  frontDoor(g, 0, d / 2, theme.door);

  // Large shop windows
  const winW = Math.min(1.6, (w - 3.4) / 2);
  if (winW > 0.5) {
    windowBox(g, -(w / 2 - winW / 2 - 0.55), 2.0, d / 2 + 0.06, winW, 1.25, 0, kind === 'grocery' || kind === 'tavern', kind === 'carpenter');
    windowBox(g, w / 2 - winW / 2 - 0.55, 2.0, d / 2 + 0.06, winW, 1.25, 0, kind === 'grocery' || kind === 'tavern', kind === 'carpenter');
  }
  windowBox(g, w / 2 + 0.06, 2.1, 0, 1.2, 1.1, Math.PI / 2, false, true);
  windowBox(g, -w / 2 - 0.06, 2.1, 0, 1.2, 1.1, -Math.PI / 2, false, true);
  windowBox(g, -1.3, 2.1, -d / 2 - 0.06, 1.1, 1.1, Math.PI, false, true);
  windowBox(g, 1.3, 2.1, -d / 2 - 0.06, 1.1, 1.1, Math.PI, false, true);

  // Striped awning over the shopfront
  const awning = group('awning');
  awning.position.set(0, 3.1, d / 2 + 0.02);
  const stripes = Math.max(6, Math.floor(w / 0.8));
  for (let i = 0; i < stripes; i++) {
    const sw = (w + 0.5) / stripes;
    const x = -(w + 0.5) / 2 + sw / 2 + i * sw;
    const stripe = mkBox(awning, i % 2 === 0 ? MAT(theme.awning) : MAT('#f6ecd8'), sw, 0.08, 1.15, x, -0.18, 0.56, { rx: 0.42 });
    // Scalloped valance at the front edge
    mkBox(awning, i % 2 === 0 ? MAT(theme.awning) : MAT('#f6ecd8'), sw, 0.26, 0.07, x, -0.56, 1.05, {});
  }
  g.add(awning);

  // Big sign above awning
  const signW = Math.min(w - 1.2, 5.2);
  signBoard(g, {
    grocery: '雾集杂货铺', tackle: '阿澜鱼具店', tavern: '暖灯酒馆', blacksmith: '巴尔托铁匠铺', carpenter: '木语工坊',
  }[kind], signW, 0.92, 0, 3.92, d / 2 + 0.2, { ...theme.sign, sub: theme.sign.sub });

  // Chimney
  if (kind !== 'carpenter' || true) {
    mkBox(g, kind === 'blacksmith' ? MAT('#6c6863') : stone, kind === 'blacksmith' ? 0.95 : 0.72, 2.7, kind === 'blacksmith' ? 0.95 : 0.72, -w / 2 + 1.3, 5.35, -d / 4);
    mkBox(g, MAT('#7a756c'), kind === 'blacksmith' ? 1.15 : 0.9, 0.2, kind === 'blacksmith' ? 1.15 : 0.9, -w / 2 + 1.3, 6.75, -d / 4);
  }

  // ── Kind-specific shop dressing ──
  if (kind === 'grocery') {
    // Produce crates left & right of the door
    const crate = (cx: number, produce: [string, number, number, number][]) => {
      mkBox(g, MAT('#b58a5c'), 1.05, 0.55, 0.72, cx, 0.62, d / 2 + 0.75);
      mkBox(g, MAT('#956f48'), 1.1, 0.08, 0.78, cx, 0.9, d / 2 + 0.75);
      mkBox(g, MAT('#a67d53'), 1.0, 0.36, 0.68, cx, 1.08, d / 2 + 0.75, { rx: -0.35 });
      for (const [c, ox, oy, oz] of produce) {
        mkSphere(g, MAT(c), 0.13, cx + ox, 0.9 + oy, d / 2 + 0.75 + oz, { seg: 6 });
      }
    };
    crate(-w / 2 + 0.85, [['#e9e2cf', -0.25, 0.05, 0.1], ['#e9e2cf', 0.05, 0.06, 0.2], ['#e9e2cf', 0.3, 0.04, 0.1], ['#e98a3b', -0.15, 0.14, -0.06], ['#e98a3b', 0.16, 0.15, 0.02], ['#6ea655', -0.3, 0.13, -0.08]]);
    crate(w / 2 - 0.85, [['#d95b47', -0.25, 0.05, 0.1], ['#d95b47', 0.06, 0.07, 0.16], ['#d95b47', 0.28, 0.04, 0.04], ['#f0c34a', -0.18, 0.15, -0.08], ['#a8c65c', 0.15, 0.13, -0.04], ['#8d5aa3', 0.3, 0.14, -0.1]]);
    mkCyl(g, MAT('#8f6842'), 0.34, 0.78, -w / 2 - 0.45, 0.55, d / 2 + 0.2, { ratio: 0.9, seg: 10 });
    mkCyl(g, MAT('#c6a15e'), 0.35, 0.07, -w / 2 - 0.45, 0.68, d / 2 + 0.2, { seg: 10 });
    mkCyl(g, MAT('#c6a15e'), 0.35, 0.07, -w / 2 - 0.45, 0.92, d / 2 + 0.2, { seg: 10 });
  } else if (kind === 'tackle') {
    // Leaning fishing rods, buoys & net
    for (let i = 0; i < 3; i++) {
      const r = mkCyl(g, MAT(i === 1 ? '#c7a050' : '#a88054'), 0.035, 3.1, w / 2 - 0.35 + i * 0.18, 1.45, d / 2 + 0.35, { ratio: 0.45, seg: 5 });
      r.rotation.x = 0.22;
      r.rotation.z = -0.12 - i * 0.06;
    }
    for (let i = 0; i < 4; i++) {
      mkSphere(g, MAT(i % 2 ? '#f1e5d0' : '#d9604f'), 0.23, -w / 2 + 0.2 + i * 0.38, 2.0, d / 2 + 0.38, { seg: 8 });
      mkCyl(g, MAT('#5c8a9a'), 0.235, 0.11, -w / 2 + 0.2 + i * 0.38, 2.0, d / 2 + 0.38, { seg: 8 });
      mkCyl(g, MAT('#d3b070'), 0.02, 0.5, -w / 2 + 0.2 + i * 0.38, 2.42, d / 2 + 0.38, { seg: 4 });
    }
    // Wooden fish cut-out above the door
    mkSphere(g, MAT('#e7b45a'), 0.38, 0, 4.82, d / 2 + 0.02, { sx: 1.7, sy: 0.8, sz: 0.4, seg: 8 });
    mkCone(g, MAT('#e7b45a'), 0.3, 0.42, 0.76, 4.82, d / 2 + 0.02, { rz: -Math.PI / 2, sz: 0.42, seg: 4 });
    mkSphere(g, MAT('#3a3936'), 0.05, -0.4, 4.87, d / 2 + 0.15, { seg: 5 });
  } else if (kind === 'tavern') {
    // Barrels & hanging lanterns
    for (const [bx, bz, sc] of [[-w / 2 + 0.2, d / 2 + 0.65, 1], [-w / 2 + 1.05, d / 2 + 0.85, 0.82], [w / 2 - 0.3, d / 2 + 0.72, 0.95]] as [number, number, number][]) {
      mkCyl(g, MAT('#8e623f'), 0.42 * sc, 0.9 * sc, bx, 0.45 * sc, bz, { seg: 10 });
      mkCyl(g, MAT('#5b5855', { metal: 0.45 }), 0.445 * sc, 0.08 * sc, bx, 0.25 * sc, bz, { seg: 10 });
      mkCyl(g, MAT('#5b5855', { metal: 0.45 }), 0.445 * sc, 0.08 * sc, bx, 0.66 * sc, bz, { seg: 10 });
    }
    for (const sx of [-w / 2 + 0.8, w / 2 - 0.8]) {
      mkBox(g, MAT('#4c4239'), 0.06, 0.5, 0.06, sx, 3.02, d / 2 + 0.72);
      mkBox(g, SPECIAL_MATS.lamp, 0.28, 0.34, 0.28, sx, 2.72, d / 2 + 0.72, { cast: false });
      mkCone(g, MAT('#4c4239'), 0.24, 0.16, sx, 2.97, d / 2 + 0.72, { seg: 4, ry: Math.PI / 4 });
    }
    // Menu board beside door
    mkBox(g, MAT('#5a4130'), 0.68, 0.88, 0.07, w / 2 - 1.55, 1.6, d / 2 + 0.1);
    mkBox(g, MAT('#e9e0c9'), 0.55, 0.72, 0.04, w / 2 - 1.55, 1.6, d / 2 + 0.145);
    for (let i = 0; i < 4; i++) mkBox(g, MAT('#8a7d6b'), 0.36 - (i % 2) * 0.1, 0.035, 0.02, w / 2 - 1.55, 1.84 - i * 0.14, d / 2 + 0.175, { cast: false });
  } else if (kind === 'blacksmith') {
    // Anvil on stump, tool rack, ember window
    mkCyl(g, MAT('#7a5a3e'), 0.5, 0.62, w / 2 - 0.85, 0.64, d / 2 + 0.75, { seg: 9 });
    mkBox(g, MAT('#4a4d51', { metal: 0.65, rough: 0.4 }), 0.75, 0.2, 0.34, w / 2 - 0.85, 1.04, d / 2 + 0.75);
    mkBox(g, MAT('#565a5f', { metal: 0.65, rough: 0.4 }), 0.34, 0.22, 0.42, w / 2 - 1.12, 1.04, d / 2 + 0.75);
    mkCone(g, MAT('#565a5f', { metal: 0.65, rough: 0.4 }), 0.12, 0.35, w / 2 - 0.36, 1.06, d / 2 + 0.75, { rz: -Math.PI / 2 });
    // Weapon/tool display
    for (let i = 0; i < 3; i++) {
      mkCyl(g, MAT('#9b7248'), 0.035, 1.5, -w / 2 + 0.62 + i * 0.3, 1.5, d / 2 + 0.22, { seg: 5, rz: 0.0 + (i - 1) * 0.08 });
      mkBox(g, MAT('#72787c', { metal: 0.6 }), 0.32, 0.1, 0.1, -w / 2 + 0.62 + i * 0.3, 2.22, d / 2 + 0.22);
    }
    // Glowing forge window
    mkBox(g, MAT('#3f342e'), 1.5, 1.25, 0.14, w / 2 - 0.85, 2.0, d / 2 + 0.03);
    mkBox(g, MAT('#ff9b43', { emissive: '#ff6a1f', emissiveIntensity: 1.6, rough: 0.4 }), 1.22, 0.95, 0.08, w / 2 - 0.85, 2.0, d / 2 + 0.1, { cast: false });
    for (const dx of [-0.36, 0, 0.36]) mkBox(g, MAT('#4a3a31'), 0.07, 1.05, 0.11, w / 2 - 0.85 + dx, 2.0, d / 2 + 0.12);
    mkBox(g, MAT('#4a3a31'), 1.3, 0.07, 0.11, w / 2 - 0.85, 2.0, d / 2 + 0.12);
  } else {
    // Carpenter: stacked planks, logs, saw sign
    for (let i = 0; i < 4; i++) mkBox(g, MAT(i % 2 ? '#c69a63' : '#b28654'), 2.0 - i * 0.12, 0.13, 0.5, w / 2 - 0.2, 0.58 + i * 0.14, d / 2 + 0.72, { ry: 0.08 * (i - 1) });
    for (let i = 0; i < 3; i++) {
      const log = mkCyl(g, MAT(i % 2 ? '#7f5b3d' : '#6e4e36'), 0.28, 1.55, -w / 2 + 0.65, 0.68 + i * 0.46, d / 2 + 0.72, { seg: 8, rz: Math.PI / 2, ry: 0.06 });
      log.rotation.z = Math.PI / 2;
      mkCyl(g, MAT('#d7b17b'), 0.24, 0.04, -w / 2 + 0.65 + 0.8, 0.68 + i * 0.46, d / 2 + 0.72 + 0.04 * i, { seg: 8, rz: Math.PI / 2 });
    }
    // Saw blade emblem above sign
    mkCyl(g, MAT('#c1c8cc', { metal: 0.7, rough: 0.3 }), 0.48, 0.07, 0, 4.85, d / 2 + 0.02, { seg: 14, rx: Math.PI / 2 });
    mkCyl(g, MAT('#7b5b3d'), 0.16, 0.12, 0, 4.85, d / 2 + 0.08, { seg: 8, rx: Math.PI / 2 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const tooth = mkBox(g, MAT('#c1c8cc', { metal: 0.7, rough: 0.3 }), 0.16, 0.16, 0.06, Math.cos(a) * 0.58, 4.85 + Math.sin(a) * 0.58, d / 2 + 0.02, { rz: a + Math.PI / 4 });
      tooth.castShadow = false;
    }
  }
  // A little cold frame / signpost / stepping stone always
  for (let i = 0; i < 2; i++) mkBox(g, MAT('#b7ad9b'), 0.9, 0.08, 0.55, (i - 0.5) * 0.75, 0.08, d / 2 + 1.25);
  return g;
}

export function createTownHouse(style: number, w = 5.6, d = 5.2): THREE.Group {
  const g = group('townHouse');
  const palettes = [
    { wall: '#dfe8e0', roof: '#5d7f86', trim: '#7a5b43', door: '#648776', accent: '#7fa38f' },
    { wall: '#f2dfd2', roof: '#b56858', trim: '#7b5a45', door: '#9b5c4b', accent: '#d39882' },
    { wall: '#f1e3b5', roof: '#7b627f', trim: '#75573c', door: '#88664d', accent: '#c9a55a' },
  ][style % 3];
  const stone = MAT('#a8a091');
  mkBox(g, stone, w + 0.5, 0.38, d + 0.5, 0, 0.19, 0);
  mkBox(g, MAT(palettes.wall), w, 2.95, d, 0, 1.85, 0);
  mkBox(g, MAT(palettes.accent), w + 0.04, 0.6, d + 0.04, 0, 0.56, 0);
  const trim = MAT(palettes.trim);
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) mkBox(g, trim, 0.25, 3.0, 0.25, x, 1.86, z);
  mkBox(g, trim, w + 0.1, 0.2, d + 0.1, 0, 3.28, 0);
  hipRoof(g, palettes.roof, w + 1.35, d + 1.3, 2.2, 0, 3.34, 0);
  mkBox(g, MAT(palettes.roof), w + 1.2, 0.13, d + 1.15, 0, 3.4, 0);
  frontDoor(g, 0.2, d / 2, palettes.door);
  windowBox(g, -w / 2 + 1.15, 2.02, d / 2 + 0.06, 0.98, 1.0, 0, true, true);
  windowBox(g, w / 2 - 0.95, 2.02, d / 2 + 0.06, 0.78, 0.95, 0, true, true);
  windowBox(g, w / 2 + 0.06, 2.05, 0, 1.0, 1.0, Math.PI / 2, false, true);
  windowBox(g, -w / 2 - 0.06, 2.05, 0, 1.0, 1.0, -Math.PI / 2, false, true);
  mkBox(g, stone, 0.68, 2.0, 0.68, -w / 2 + 1.3, 5.1, -0.8);
  mkBox(g, MAT('#857f74'), 0.86, 0.18, 0.86, -w / 2 + 1.3, 6.16, -0.8);
  // Small flowerbed out front
  mkBox(g, MAT('#8b6443'), 1.25, 0.24, 0.5, -w / 2 + 1.15, 0.26, d / 2 + 0.5);
  for (let i = 0; i < 4; i++) {
    mkSphere(g, MAT('#6f9e5c'), 0.12, -w / 2 + 0.7 + i * 0.3, 0.44, d / 2 + 0.52, { sy: 0.7, seg: 5 });
    mkSphere(g, MAT(['#f0c74e', '#ee8d83', '#f4ead9', '#d18eb5'][(i + style) % 4]), 0.085, -w / 2 + 0.7 + i * 0.3, 0.54, d / 2 + 0.55, { seg: 5 });
  }
  return g;
}

void mkIco;
