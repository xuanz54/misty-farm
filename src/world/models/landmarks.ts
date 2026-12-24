import * as THREE from 'three';
import { SPECIAL_MATS, group, mkBox, mkCone, mkCyl, mkDodeca, mkSphere, signBoard, MAT } from './core';

function segBox(parent: THREE.Object3D, mat: THREE.Material, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, h: number, d: number): void {
  const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
  const len = Math.hypot(dx, dy, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  m.scale.set(len, h, d);
  if (Math.abs(dx) >= Math.abs(dz)) {
    m.rotation.z = Math.atan2(dy, dx);
    if (dz !== 0) m.rotation.y = -Math.atan2(dz, Math.hypot(dx, dy));
  } else {
    m.rotation.x = -Math.atan2(dy, dz);
  }
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
}

export function createBridge(cfg: { x1: number; x2: number; z: number; halfW: number }): THREE.Group {
  const g = group('bridge');
  const cx = (cfg.x1 + cfg.x2) / 2;
  const len = cfg.x2 - cfg.x1;
  g.position.set(cx, 0, cfg.z);
  const deckAt = (t: number) => 0.28 + 0.16 * Math.sin(t * Math.PI);
  const half = len / 2;
  const n = Math.round(len / 0.72);
  const woods = [MAT('#a77b50'), MAT('#9a6f47'), MAT('#b18557'), MAT('#8f6742')];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = -half + t * len;
    const y = deckAt(t);
    const plank = mkBox(g, woods[i % woods.length], len / n - 0.035, 0.12, cfg.halfW * 2, x, y - 0.06, (i % 3 - 1) * 0.03, { ry: ((i % 5) - 2) * 0.006 });
    plank.castShadow = true;
  }
  // Longitudinal support beams
  for (const zz of [-cfg.halfW + 0.35, cfg.halfW - 0.35]) {
    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const t1 = i / segs, t2 = (i + 1) / segs;
      segBox(g, MAT('#6f5038'), -half + t1 * len, deckAt(t1) - 0.24, zz, -half + t2 * len, deckAt(t2) - 0.24, zz, 0.22, 0.22);
    }
  }
  // Railing posts & handrails on both sides
  const posts = 8;
  const postMat = MAT('#765538');
  for (const side of [-1, 1]) {
    const zz = side * (cfg.halfW - 0.13);
    let prevX = 0, prevY = 0;
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const x = -half + 0.12 + t * (len - 0.24);
      const y = deckAt(t);
      mkBox(g, postMat, 0.16, 1.25, 0.16, x, y + 0.5, zz);
      mkCyl(g, MAT('#d6a653'), 0.12, 0.16, x, y + 1.19, zz, { ratio: 0.7, seg: 6 });
      if (i > 0) {
        segBox(g, MAT('#9a724c'), prevX, prevY + 0.9, zz, x, y + 0.9, zz, 0.11, 0.13);
        segBox(g, MAT('#85623f'), prevX, prevY + 0.45, zz, x, y + 0.45, zz, 0.07, 0.08);
      }
      prevX = x; prevY = y;
    }
  }
  // Entrance lanterns
  for (const sx of [-1, 1]) {
    const x = sx * (half - 0.12);
    mkBox(g, MAT('#3f3b37'), 0.06, 0.55, 0.06, x, 2.1, cfg.halfW - 0.13, { rz: sx * 0.5 });
    mkBox(g, SPECIAL_MATS.lamp, 0.26, 0.32, 0.26, x + sx * 0.16, 1.88, cfg.halfW - 0.13, { cast: false });
    mkCone(g, MAT('#3f3b37'), 0.24, 0.16, x + sx * 0.16, 2.12, cfg.halfW - 0.13, { seg: 4, ry: Math.PI / 4 });
  }
  return g;
}

export function createDock(cfg: { x: number; z1: number; z2: number; halfW: number }): THREE.Group {
  const g = group('dock');
  const len = cfg.z1 - cfg.z2;
  const cz = (cfg.z1 + cfg.z2) / 2;
  g.position.set(cfg.x, 0, cz);
  const half = len / 2;
  const width = cfg.halfW * 2 + 0.55;
  const woods = [MAT('#a77b50'), MAT('#987048'), MAT('#b38658')];
  const n = Math.round(len / 0.58);
  for (let i = 0; i < n; i++) {
    const z = -half + (i + 0.5) * (len / n);
    mkBox(g, woods[i % woods.length], width + (i % 2) * 0.08, 0.11, len / n - 0.035, (i % 3 - 1) * 0.02, 0.025, z);
  }
  // Beams under planks
  for (const xx of [-cfg.halfW + 0.15, cfg.halfW - 0.15]) mkBox(g, MAT('#6f5038'), 0.2, 0.22, len, xx, -0.14, 0);
  // Posts reaching down into the water
  const rows = 4;
  for (let i = 0; i < rows; i++) {
    const z = -half + 0.25 + (i / (rows - 1)) * (len - 0.5);
    for (const sx of [-1, 1]) {
      const x = sx * (cfg.halfW + 0.22);
      mkCyl(g, MAT('#75563a'), 0.14, 1.7, x, -0.35, z, { ratio: 0.88, seg: 7 });
      mkCyl(g, MAT('#d1b680'), 0.15, 0.06, x, 0.51, z, { seg: 7 });
    }
  }
  // Low rope rails
  for (const sx of [-1, 1]) {
    const x = sx * (cfg.halfW + 0.22);
    for (let i = 0; i < rows - 1; i++) {
      const z1 = -half + 0.25 + (i / (rows - 1)) * (len - 0.5);
      const z2 = -half + 0.25 + ((i + 1) / (rows - 1)) * (len - 0.5);
      mkBox(g, MAT('#c8ad7d'), 0.035, 0.035, z2 - z1, x, 0.36, (z1 + z2) / 2, { rx: 0.12 });
    }
  }
  // Lantern pole at far end + coiled rope
  mkCyl(g, MAT('#6f5239'), 0.08, 2.2, cfg.halfW + 0.15, 1.1, -half + 0.2, { seg: 6 });
  mkBox(g, MAT('#6f5239'), 0.55, 0.08, 0.08, cfg.halfW - 0.08, 2.12, -half + 0.2);
  mkBox(g, SPECIAL_MATS.lamp, 0.24, 0.3, 0.24, cfg.halfW - 0.3, 1.88, -half + 0.2, { cast: false });
  mkCone(g, MAT('#4a433c'), 0.23, 0.15, cfg.halfW - 0.3, 2.1, -half + 0.2, { seg: 4, ry: Math.PI / 4 });
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 5, 12), MAT('#d2bb8d'));
  rope.rotation.x = Math.PI / 2;
  rope.position.set(-cfg.halfW + 0.25, 0.14, -half + 0.65);
  g.add(rope);
  // Bench-style crate at end
  mkBox(g, MAT('#9b7249'), 0.8, 0.48, 0.52, -cfg.halfW + 0.28, 0.33, half - 0.7);
  mkBox(g, MAT('#b58a5d'), 0.86, 0.08, 0.58, -cfg.halfW + 0.28, 0.6, half - 0.7);
  return g;
}

export function createPier(cfg: { x1: number; x2: number; z: number; halfW: number }): THREE.Group {
  const g = group('pier');
  const len = cfg.x2 - cfg.x1;
  const cx = (cfg.x1 + cfg.x2) / 2;
  g.position.set(cx, 0, cfg.z);
  const half = len / 2;
  const width = cfg.halfW * 2 + 0.55;
  const woods = [MAT('#a77b50'), MAT('#987048'), MAT('#b38658')];
  const n = Math.round(len / 0.6);
  for (let i = 0; i < n; i++) {
    const x = -half + (i + 0.5) * (len / n);
    mkBox(g, woods[i % woods.length], len / n - 0.035, 0.11, width + (i % 2) * 0.06, x, 0.025, (i % 3 - 1) * 0.02);
  }
  for (const zz of [-cfg.halfW + 0.15, cfg.halfW - 0.15]) mkBox(g, MAT('#6f5038'), len, 0.22, 0.2, 0, -0.14, zz);
  const rows = 4;
  for (let i = 0; i < rows; i++) {
    const x = -half + 0.25 + (i / (rows - 1)) * (len - 0.5);
    for (const sz of [-1, 1]) {
      const z = sz * (cfg.halfW + 0.2);
      mkCyl(g, MAT('#75563a'), 0.14, 1.7, x, -0.35, z, { ratio: 0.88, seg: 7 });
      mkCyl(g, MAT('#d1b680'), 0.15, 0.06, x, 0.51, z, { seg: 7 });
    }
  }
  // Life ring & tackle box on the pier
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.075, 6, 14), MAT('#e26a55'));
  ring.position.set(-half + 0.7, 0.55, cfg.halfW + 0.02);
  ring.castShadow = true;
  g.add(ring);
  mkBox(g, MAT('#5d8ca0'), 0.56, 0.34, 0.4, half - 0.8, 0.25, -cfg.halfW + 0.18);
  mkBox(g, MAT('#e6dcc2'), 0.58, 0.06, 0.42, half - 0.8, 0.45, -cfg.halfW + 0.18);
  mkBox(g, SPECIAL_MATS.lamp, 0.2, 0.26, 0.2, half - 0.2, 0.7, cfg.halfW - 0.1, { cast: false });
  return g;
}

export function createMineEntrance(): THREE.Group {
  const g = group('mineEntrance');
  const rock = MAT('#71777d');
  const rockDark = MAT('#5a6067');
  const rockWarm = MAT('#806f60');
  // Mountain mass behind the entrance
  const chunks: [number, number, number, number, string][] = [
    [-4.6, 1.5, -1.8, 2.8, 'rock'], [4.6, 1.5, -1.8, 2.8, 'rock'], [-2.8, 3.0, -1.6, 2.5, 'dark'], [2.8, 3.0, -1.6, 2.5, 'dark'],
    [0, 3.7, -1.8, 2.6, 'warm'], [-6.8, 0.8, -2.6, 2.3, 'dark'], [6.9, 0.7, -2.6, 2.3, 'dark'], [-1.5, 0.7, 0.2, 1.5, 'dark'], [1.5, 0.7, 0.2, 1.5, 'dark'],
    [-1.25, 2.45, 0.15, 1.4, 'rock'], [1.25, 2.45, 0.15, 1.4, 'rock'], [0, 3.0, 0.12, 1.55, 'dark'],
  ];
  for (const [x, y, z, r, c] of chunks) {
    mkDodeca(g, c === 'warm' ? rockWarm : c === 'dark' ? rockDark : rock, r, x, y, z, { sx: 1.05, sy: 0.9, sz: 0.85, ry: x * 0.7 + y });
  }
  // Dark opening
  const opening = mkBox(g, MAT('#11161a', { rough: 1 }), 2.15, 2.45, 0.3, 0, 1.22, 0.82);
  opening.castShadow = false;
  // Timber supports
  const wood = MAT('#78573a');
  const woodDark = MAT('#5f432d');
  for (const sx of [-1, 1]) {
    mkBox(g, wood, 0.26, 2.85, 0.28, sx * 1.28, 1.42, 1.0);
    mkBox(g, woodDark, 0.36, 0.22, 0.38, sx * 1.28, 0.11, 1.0);
  }
  mkBox(g, wood, 3.05, 0.28, 0.32, 0, 2.88, 1.0);
  mkBox(g, woodDark, 0.18, 0.84, 0.22, -0.7, 2.88, 1.14, { rz: 0.78 });
  mkBox(g, woodDark, 0.18, 0.84, 0.22, 0.7, 2.88, 1.14, { rz: -0.78 });
  // Rails and mine ties coming out of the entrance
  for (let i = 0; i < 5; i++) mkBox(g, MAT('#5f4935'), 2.1, 0.08, 0.22, 0, 0.06, 1.25 + i * 0.55);
  for (const sx of [-0.55, 0.55]) mkBox(g, MAT('#858b90', { metal: 0.55, rough: 0.45 }), 0.09, 0.1, 3.1, sx, 0.15, 2.25);
  // Mine cart sitting on the left
  const cart = group('cart');
  cart.position.set(-3.2, 0.0, 1.4);
  cart.rotation.y = 0.35;
  mkBox(cart, MAT('#6a6f73', { metal: 0.55, rough: 0.5 }), 1.15, 0.58, 0.75, 0, 0.62, 0);
  mkBox(cart, MAT('#4d5155', { metal: 0.5, rough: 0.5 }), 1.2, 0.1, 0.8, 0, 0.9, 0);
  mkBox(cart, MAT('#34383b'), 0.9, 0.12, 0.6, 0, 0.95, 0);
  for (const [wx, wz] of [[-0.36, 0.3], [0.36, 0.3], [-0.36, -0.3], [0.36, -0.3]]) {
    mkCyl(cart, MAT('#3f4347'), 0.18, 0.1, wx, 0.24, wz, { seg: 10, rz: Math.PI / 2 });
  }
  mkSphere(cart, MAT('#8f8c85'), 0.17, 0.3, 0.98, 0.1, { seg: 6 });
  mkSphere(cart, MAT('#8f8c85'), 0.14, 0.1, 0.94, -0.1, { seg: 6 });
  g.add(cart);
  // Lanterns on hooks
  for (const sx of [-1.62, 1.62]) {
    mkBox(g, MAT('#3f3a35'), 0.07, 0.5, 0.07, sx, 2.45, 1.08, { rz: -sx * 0.45 });
    const lx = sx + Math.sign(sx) * 0.15;
    mkBox(g, SPECIAL_MATS.lamp, 0.24, 0.3, 0.24, lx, 2.17, 1.08, { cast: false });
    mkCone(g, MAT('#3f3a35'), 0.23, 0.14, lx, 2.4, 1.08, { seg: 4, ry: Math.PI / 4 });
  }
  signBoard(g, '雾隐矿洞', 2.15, 0.72, 0, 3.46, 0.92, { bg: '#384751', fg: '#f6e8c6', border: '#c9a35e', sub: 'MISTY MINE' });
  // Glowing entrance crystals
  for (let i = 0; i < 4; i++) {
    const sx = i < 2 ? -1 : 1;
    const c = mkCone(g, i % 2 ? SPECIAL_MATS.crystal : SPECIAL_MATS.gem, 0.17, 0.62, sx * (2.5 + (i % 2) * 0.45), 0.35, 1.1 + (i % 2) * 0.3, { seg: 5, rz: sx * 0.4 });
    c.castShadow = true;
  }
  return g;
}

export function createSignpost(text: string, sub?: string): THREE.Group {
  const g = group('signpost');
  const wood = MAT('#7c5b3f');
  mkCyl(g, wood, 0.085, 2.1, 0, 1.05, 0, { ratio: 0.86, seg: 6 });
  signBoard(g, text, 1.65, 0.72, 0, 1.82, 0.08, { bg: '#8d6a48', fg: '#fff1d0', border: '#d9b77e', sub });
  return g;
}

export function createMooringPost(): THREE.Group {
  const g = group('mooring');
  mkCyl(g, MAT('#6e5138'), 0.2, 1.2, 0, 0.25, 0, { ratio: 0.82, seg: 8 });
  mkCyl(g, MAT('#c7b07c'), 0.21, 0.08, 0, 0.88, 0, { seg: 8 });
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.06, 5, 12), MAT('#d2bb8d'));
  rope.rotation.x = Math.PI / 2;
  rope.position.y = 0.62;
  g.add(rope);
  return g;
}

void mkSphere;
