import * as THREE from 'three';
import type { PlaceType } from '../../core/types';
import {
  GCone, GCyl, MAT, SPECIAL_MATS, group, mkBox, mkCone, mkCyl, mkDodeca, mkIco, mkSphere, signBoard,
} from './core';

export function createFountain(): THREE.Group {
  const g = group('fountain');
  const stone = MAT('#c9c1ae');
  const stoneDark = MAT('#a79f8d');
  mkCyl(g, stoneDark, 2.15, 0.35, 0, 0.175, 0, { seg: 18 });
  mkCyl(g, stone, 1.95, 0.52, 0, 0.58, 0, { seg: 18 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.17, 6, 20), stone);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.84;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);
  mkCyl(g, SPECIAL_MATS.water, 1.82, 0.08, 0, 0.82, 0, { seg: 20, cast: false });
  // Central pedestal + bowl
  mkCyl(g, stone, 0.42, 0.95, 0, 1.28, 0, { ratio: 0.75, seg: 10 });
  mkCyl(g, stoneDark, 0.95, 0.24, 0, 1.78, 0, { ratio: 0.42, seg: 12 });
  mkCyl(g, SPECIAL_MATS.water, 0.8, 0.06, 0, 1.9, 0, { seg: 12, cast: false });
  mkCyl(g, stone, 0.18, 0.55, 0, 2.15, 0, { ratio: 0.9, seg: 8 });
  mkSphere(g, stone, 0.23, 0, 2.52, 0, { seg: 8 });
  mkCone(g, SPECIAL_MATS.water, 0.16, 0.55, 0, 2.95, 0, { seg: 7 });
  // Little arcs of water droplets
  const drops = group('fountainDrops');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (let j = 0; j < 3; j++) {
      const r = 0.75 + j * 0.28;
      mkSphere(drops, MAT('#8bd6ea', { rough: 0.2, opacity: 0.82, transparent: true }), 0.065, Math.cos(a) * r * 0.75, 2.44 - j * 0.26 + j * j * 0.07, Math.sin(a) * r * 0.75, { seg: 5, cast: false });
    }
  }
  g.add(drops);
  return g;
}

export function createLampPost(): THREE.Group {
  const g = group('lampPost');
  const iron = MAT('#3e4448', { metal: 0.55, rough: 0.5 });
  mkCyl(g, iron, 0.2, 0.2, 0, 0.1, 0, { ratio: 0.7, seg: 8 });
  mkCyl(g, iron, 0.075, 3.3, 0, 1.8, 0, { ratio: 0.72, seg: 7 });
  mkBox(g, iron, 0.7, 0.08, 0.08, 0.28, 3.45, 0);
  mkCyl(g, iron, 0.03, 0.35, 0.6, 3.28, 0, { seg: 5 });
  const lampG = group('lampHead');
  lampG.position.set(0.6, 3.0, 0);
  mkCyl(lampG, SPECIAL_MATS.lamp, 0.2, 0.36, 0, 0, 0, { ratio: 0.82, seg: 6, cast: false });
  mkCone(lampG, iron, 0.28, 0.2, 0, 0.27, 0, { seg: 6 });
  mkCyl(lampG, iron, 0.22, 0.07, 0, -0.21, 0, { seg: 6 });
  mkCyl(lampG, iron, 0.03, 0.2, 0, 0.4, 0, { seg: 5 });
  g.add(lampG);
  return g;
}

export function createBenchDecor(): THREE.Group {
  const g = group('bench');
  const wood = MAT('#b38354');
  const woodDark = MAT('#8d6540');
  const iron = MAT('#474c4f', { metal: 0.5, rough: 0.5 });
  mkBox(g, wood, 1.85, 0.11, 0.22, 0, 0.52, -0.19);
  mkBox(g, wood, 1.85, 0.11, 0.22, 0, 0.52, 0.06);
  mkBox(g, wood, 1.85, 0.11, 0.22, 0, 0.52, 0.31);
  for (const y of [0.86, 1.08]) {
    mkBox(g, woodDark, 1.85, 0.16, 0.08, 0, y, -0.34, { rx: -0.12 });
  }
  for (const x of [-0.72, 0.72]) {
    mkBox(g, iron, 0.09, 0.52, 0.09, x, 0.26, 0.28);
    mkBox(g, iron, 0.09, 0.52, 0.09, x, 0.26, -0.26);
    mkBox(g, iron, 0.09, 0.6, 0.09, x, 0.8, -0.38, { rx: -0.12 });
    mkBox(g, iron, 0.11, 0.06, 0.72, x, 0.68, 0.0);
    mkBox(g, iron, 0.11, 0.06, 0.52, x, 0.93, 0.26, { rx: 0.1 });
  }
  return g;
}

export function createMailbox(): THREE.Group {
  const g = group('mailbox');
  const wood = MAT('#7e5a3d');
  mkCyl(g, wood, 0.09, 1.15, 0, 0.575, 0, { ratio: 0.85, seg: 6 });
  mkBox(g, MAT('#c95b4f'), 0.5, 0.32, 0.75, 0, 1.28, 0.02);
  mkCyl(g, MAT('#c95b4f'), 0.25, 0.78, 0, 1.44, 0.02, { seg: 10, rz: Math.PI / 2, sy: 0.6 });
  mkBox(g, MAT('#f1dfb6'), 0.04, 0.36, 0.04, 0.27, 1.5, -0.12);
  mkBox(g, MAT('#f1dfb6'), 0.04, 0.18, 0.22, 0.27, 1.64, -0.04);
  mkBox(g, MAT('#f7e9c7'), 0.32, 0.2, 0.02, 0, 1.28, 0.4);
  return g;
}

export function createShippingBin(): THREE.Group {
  const g = group('shippingBin');
  const wood = MAT('#a8794e');
  const woodDark = MAT('#7f5a3b');
  const iron = MAT('#4b5052', { metal: 0.5, rough: 0.5 });
  mkBox(g, woodDark, 1.9, 0.18, 1.1, 0, 0.12, 0);
  mkBox(g, wood, 1.72, 0.74, 0.94, 0, 0.56, 0);
  for (const x of [-0.58, 0, 0.58]) {
    mkBox(g, woodDark, 0.06, 0.78, 0.98, x, 0.56, 0);
    mkBox(g, iron, 0.08, 0.82, 1.0, x, 0.56, 0);
  }
  const lid = group('lid');
  lid.position.set(0, 0.98, -0.46);
  lid.rotation.x = 0.25;
  mkBox(lid, wood, 1.82, 0.12, 1.02, 0, 0.02, 0.48);
  mkBox(lid, woodDark, 1.84, 0.08, 0.12, 0, 0.06, 0.94);
  g.add(lid);
  signBoard(g, '出货箱', 0.85, 0.32, 0, 0.63, 0.485, { bg: '#496a52', fg: '#f6e7c2', border: '#d9b86e' });
  return g;
}

export function createChestBox(open = false): THREE.Group {
  const g = group('chest');
  const wood = MAT('#a8794e');
  const wood2 = MAT('#8f633f');
  const iron = MAT('#c7a14b', { metal: 0.65, rough: 0.4 });
  mkBox(g, wood2, 1.0, 0.52, 0.72, 0, 0.28, 0);
  for (const x of [-0.32, 0.32]) mkBox(g, iron, 0.09, 0.55, 0.75, x, 0.28, 0);
  mkBox(g, iron, 1.02, 0.08, 0.74, 0, 0.1, 0);
  const lid = group('lid');
  lid.position.set(0, 0.54, -0.36);
  if (open) lid.rotation.x = -1.0;
  mkCyl(lid, wood, 0.36, 1.0, 0, 0.02, 0.36, { seg: 8, rz: Math.PI / 2, sy: 0.62 });
  for (const x of [-0.32, 0.32]) mkBox(lid, iron, 0.09, 0.24, 0.76, x, 0.03, 0.36);
  mkBox(lid, iron, 0.16, 0.18, 0.07, 0, 0.02, 0.73);
  g.add(lid);
  mkBox(g, iron, 0.15, 0.19, 0.06, 0, 0.52, 0.37);
  return g;
}

export function createFenceModel(): THREE.Group {
  const g = group('fence');
  const wood = MAT('#b98a5a');
  const dark = MAT('#936a43');
  for (const x of [-0.78, 0.78]) {
    mkBox(g, dark, 0.16, 0.95, 0.16, x, 0.475, 0);
    mkCone(g, wood, 0.13, 0.16, x, 1.03, 0, { seg: 4, ry: Math.PI / 4 });
  }
  mkBox(g, wood, 1.85, 0.13, 0.08, 0, 0.68, 0);
  mkBox(g, wood, 1.85, 0.13, 0.08, 0, 0.36, 0);
  // little diagonal brace
  mkBox(g, wood, 0.75, 0.08, 0.06, 0, 0.52, 0.02, { rz: 0.62 });
  return g;
}

export function createSprinkler(): THREE.Group {
  const g = group('sprinkler');
  const metal = MAT('#c58a56', { metal: 0.55, rough: 0.42 });
  const steel = MAT('#9fa8ac', { metal: 0.6, rough: 0.4 });
  mkCyl(g, steel, 0.36, 0.14, 0, 0.07, 0, { seg: 9 });
  mkCyl(g, metal, 0.1, 0.62, 0, 0.44, 0, { ratio: 0.8, seg: 7 });
  mkSphere(g, metal, 0.16, 0, 0.78, 0, { seg: 7 });
  const spinner = group('sprinklerSpinner');
  spinner.position.set(0, 0.82, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const arm = mkCyl(spinner, metal, 0.045, 0.5, Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24, { seg: 5, rz: Math.PI / 2, ry: -a, ratio: 0.8 });
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = -a;
    mkSphere(spinner, MAT('#7fc6dc', { rough: 0.3 }), 0.08, Math.cos(a) * 0.5, 0.04, Math.sin(a) * 0.5, { seg: 6 });
  }
  g.add(spinner);
  return g;
}

export function createBeehive(): THREE.Group {
  const g = group('beehive');
  const cream = MAT('#f0dfb8');
  const wood = MAT('#9b7248');
  const yellow = MAT('#e1ae43');
  for (const x of [-0.36, 0.36]) mkBox(g, wood, 0.13, 0.42, 0.62, x, 0.21, 0.16);
  mkBox(g, wood, 1.1, 0.1, 0.8, 0, 0.48, 0);
  const hives = [
    [0.98, 0.48, 0.64, 0.68], [0.82, 0.44, 0.56, 1.04], [0.66, 0.42, 0.48, 1.38],
  ];
  hives.forEach(([w, h, d, y], i) => {
    mkBox(g, i === 1 ? MAT('#e9d5a8') : cream, w, h, d, 0, y, 0);
    mkBox(g, MAT('#b98a4e'), w + 0.02, 0.04, d + 0.02, 0, y - h / 2, 0);
  });
  mkCone(g, yellow, 0.56, 0.36, 0, 1.78, 0, { seg: 4, ry: Math.PI / 4 });
  mkSphere(g, MAT('#3a2d22'), 0.075, 0, 0.6, 0.331, { sz: 0.3, seg: 6 });
  mkBox(g, MAT('#f4ead2'), 1.0, 0.3, 0.04, 0, 0.98, 0.34);
  // Tiny bees hovering around
  for (let i = 0; i < 3; i++) {
    const bee = group('bee');
    bee.position.set((i - 1) * 0.32, 1.45 + i * 0.15, 0.55 + (i % 2) * 0.2);
    mkSphere(bee, MAT('#efc13f'), 0.07, 0, 0, 0, { sx: 1.2, sy: 0.85, sz: 0.85, seg: 6 });
    mkBox(bee, MAT('#3a2d22'), 0.03, 0.1, 0.11, 0, 0, 0.01);
    mkSphere(bee, MAT('#e9f4f7', { opacity: 0.7, transparent: true }), 0.08, 0, 0.06, -0.02, { sx: 1.2, sy: 0.2, sz: 0.6, seg: 5, cast: false });
    g.add(bee);
  }
  return g;
}

export function createFurnace(): THREE.Group {
  const g = group('furnace');
  const stone = MAT('#8e8d88');
  const stoneDark = MAT('#6f6f6c');
  const brick = MAT('#8a6a5d');
  mkBox(g, stoneDark, 1.35, 0.2, 1.2, 0, 0.1, 0);
  mkBox(g, stone, 1.05, 1.0, 0.95, 0, 0.68, 0);
  mkBox(g, brick, 1.1, 0.14, 1.0, 0, 0.94, 0);
  mkBox(g, stone, 0.52, 1.0, 0.52, 0, 1.55, -0.14);
  mkBox(g, stoneDark, 0.64, 0.15, 0.64, 0, 2.08, -0.14);
  // Glowing fire mouth
  const mouth = mkBox(g, MAT('#2c2523'), 0.54, 0.46, 0.1, 0, 0.56, 0.455);
  mouth.castShadow = false;
  const glow = mkBox(g, MAT('#ff9a3c', { rough: 0.5, emissive: '#ff6a1f', emissiveIntensity: 1.8 }), 0.36, 0.26, 0.06, 0, 0.46, 0.49, { cast: false });
  glow.name = 'ember';
  mkBox(g, MAT('#ffcc66', { emissive: '#ff9a2a', emissiveIntensity: 2, rough: 0.5 }), 0.2, 0.14, 0.04, 0, 0.42, 0.51, { cast: false });
  // arch stone top
  mkBox(g, stoneDark, 0.7, 0.12, 0.16, 0, 0.83, 0.44);
  // little iron cauldron on top of chimney? no, side bellows
  mkBox(g, MAT('#77553a'), 0.4, 0.4, 0.6, 0.72, 0.36, 0.1);
  mkCyl(g, MAT('#9ba3a7', { metal: 0.6, rough: 0.4 }), 0.07, 0.36, 0.78, 0.5, 0.38, { rx: 1.0, seg: 6 });
  return g;
}

export function createWorkbench(): THREE.Group {
  const g = group('workbench');
  const wood = MAT('#b08254');
  const dark = MAT('#855e3c');
  const metal = MAT('#9ea7ab', { metal: 0.6, rough: 0.4 });
  mkBox(g, wood, 1.5, 0.13, 0.9, 0, 0.9, 0);
  for (const [x, z] of [[-0.62, 0.34], [0.62, 0.34], [-0.62, -0.34], [0.62, -0.34]]) {
    mkBox(g, dark, 0.14, 0.86, 0.14, x, 0.43, z);
  }
  mkBox(g, dark, 1.3, 0.08, 0.08, 0, 0.3, 0.34);
  mkBox(g, wood, 1.46, 0.62, 0.09, 0, 1.35, -0.4);
  mkBox(g, dark, 1.6, 0.1, 0.14, 0, 1.7, -0.4);
  // Tools on backboard
  mkBox(g, metal, 0.42, 0.1, 0.05, -0.38, 1.42, -0.34);
  mkBox(g, dark, 0.09, 0.34, 0.06, -0.52, 1.2, -0.34);
  mkBox(g, metal, 0.09, 0.26, 0.06, 0.3, 1.48, -0.34);
  mkBox(g, MAT('#c98c57', { metal: 0.4 }), 0.24, 0.14, 0.08, 0.3, 1.62, -0.34);
  // Vise + wood plank + blueprint
  mkBox(g, metal, 0.3, 0.18, 0.3, -0.52, 1.04, 0.24);
  mkBox(g, dark, 0.08, 0.08, 0.42, 0.42, 1.02, 0.1);
  mkBox(g, MAT('#f1e2bd'), 0.5, 0.03, 0.36, -0.05, 0.98, 0.05, { ry: 0.15 });
  mkCyl(g, wood, 0.09, 0.55, 0.58, 1.1, -0.12, { seg: 7, rz: Math.PI / 2, ry: 0.3 });
  return g;
}

export function createFlowerpotDecor(): THREE.Group {
  const g = group('flowerpot');
  const clay = MAT('#c97d58');
  mkCyl(g, clay, 0.25, 0.2, 0, 0.1, 0, { ratio: 1.25, seg: 10 });
  mkCyl(g, MAT('#a96446'), 0.33, 0.1, 0, 0.27, 0, { ratio: 1.1, seg: 10 });
  mkCyl(g, MAT('#5e4533'), 0.29, 0.04, 0, 0.32, 0, { seg: 10 });
  const leafMat = MAT('#6da25e');
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    const l = mkCone(g, leafMat, 0.1, 0.36, Math.cos(a) * 0.14, 0.48, Math.sin(a) * 0.14, { seg: 4 });
    l.rotation.z = Math.cos(a) * 0.5;
    l.rotation.x = -Math.sin(a) * 0.5;
  }
  const colors = ['#f5f0e3', '#f3c4cf', '#f2d36b'];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4;
    const x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16, y = 0.62 + (i % 2) * 0.12;
    mkCyl(g, leafMat, 0.025, 0.28, x, y - 0.12, z, { seg: 4 });
    mkSphere(g, MAT(colors[i]), 0.13, x, y, z, { sy: 0.6, seg: 6 });
    mkSphere(g, MAT('#e9b53f'), 0.055, x, y + 0.05, z, { seg: 5 });
  }
  return g;
}

export function createLanternDecor(): THREE.Group {
  const g = group('lantern');
  const stone = MAT('#b3aa9a');
  const stoneDark = MAT('#8f8678');
  mkBox(g, stoneDark, 0.72, 0.16, 0.72, 0, 0.08, 0);
  mkCyl(g, stone, 0.16, 0.9, 0, 0.6, 0, { ratio: 0.8, seg: 6 });
  mkBox(g, stone, 0.62, 0.14, 0.62, 0, 1.12, 0);
  const glow = mkBox(g, SPECIAL_MATS.lamp, 0.42, 0.4, 0.42, 0, 1.4, 0, { cast: false });
  glow.name = 'lanternGlow';
  for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
    mkBox(g, stoneDark, 0.08, 0.46, 0.08, x, 1.4, z);
  }
  mkCone(g, stoneDark, 0.56, 0.38, 0, 1.82, 0, { seg: 4, ry: Math.PI / 4 });
  mkSphere(g, stone, 0.11, 0, 2.05, 0, { seg: 6 });
  return g;
}

export function createScarecrow(): THREE.Group {
  const g = group('scarecrow');
  const wood = MAT('#8f6845');
  const cloth = MAT('#c96c52');
  const straw = MAT('#e1bf6a');
  mkCyl(g, wood, 0.08, 2.1, 0, 1.05, 0, { ratio: 0.8, seg: 6 });
  mkBox(g, wood, 1.5, 0.11, 0.11, 0, 1.5, 0);
  mkBox(g, cloth, 0.62, 0.72, 0.22, 0, 1.32, 0.02);
  mkCone(g, cloth, 0.5, 0.5, 0, 0.82, 0.02, { seg: 4, rx: Math.PI, sz: 0.5 });
  for (const sx of [-1, 1]) {
    mkCone(g, cloth, 0.22, 0.5, sx * 0.48, 1.45, 0, { seg: 4, rz: sx * Math.PI / 2, sz: 0.6 });
    for (let i = 0; i < 3; i++) {
      mkCyl(g, straw, 0.035, 0.32, sx * (0.76 + i * 0.03), 1.45 + (i - 1) * 0.07, 0, { seg: 4, rz: sx * (1.1 + i * 0.14) });
    }
  }
  mkSphere(g, MAT('#e2c08e'), 0.28, 0, 2.02, 0, { sy: 1.05, seg: 8 });
  mkSphere(g, MAT('#2b2421'), 0.04, -0.1, 2.07, 0.25, { seg: 5 });
  mkSphere(g, MAT('#2b2421'), 0.04, 0.1, 2.07, 0.25, { seg: 5 });
  mkBox(g, MAT('#8a5640'), 0.15, 0.025, 0.03, 0, 1.94, 0.26);
  mkCyl(g, straw, 0.52, 0.06, 0, 2.25, 0, { seg: 12 });
  mkCyl(g, straw, 0.26, 0.22, 0, 2.37, 0, { ratio: 0.8, seg: 9 });
  mkBox(g, MAT('#8f5e3c'), 0.44, 0.07, 0.45, 0, 2.29, 0);
  mkCone(g, straw, 0.16, 0.28, 0.38, 2.18, 0.05, { seg: 5, rz: -1.2 });
  return g;
}

export function createShrine(): THREE.Group {
  const g = group('shrine');
  const stone = MAT('#7f8b84');
  const stoneDark = MAT('#5e6a65');
  const moss = MAT('#5f8a5a');
  mkCyl(g, stoneDark, 2.1, 0.26, 0, 0.13, 0, { seg: 8 });
  mkCyl(g, stone, 1.65, 0.26, 0, 0.36, 0, { seg: 8 });
  mkCyl(g, stoneDark, 1.2, 0.22, 0, 0.58, 0, { seg: 8 });
  // Three standing stones
  const stones: [number, number, number, number, number, number][] = [
    [-1.15, 0.45, 0.1, 0.62, 2.3, 0.9], [0.22, 0.45, -0.62, 0.72, 2.7, 0], [1.15, 0.45, 0.12, 0.6, 2.1, -0.8],
  ];
  for (const [x, y, z, w, h, ry] of stones) {
    mkBox(g, stone, w, h, 0.42, x, y + h / 2, z, { ry, rz: (x * 4) * 0.035 });
    mkBox(g, SPECIAL_MATS.rune, 0.1, 0.5, 0.045, x, y + h * 0.62, z + 0.225, { ry, rz: (x * 4) * 0.035, cast: false });
    mkBox(g, SPECIAL_MATS.rune, 0.28, 0.09, 0.045, x, y + h * 0.42, z + 0.225, { ry, rz: (x * 4) * 0.035, cast: false });
    mkIco(g, moss, 0.35, x * 0.9, 0.72, z + 0.1, { sy: 0.35, sz: 0.7, cast: false });
  }
  // Altar
  mkBox(g, stoneDark, 1.2, 0.68, 0.72, 0, 1.02, 0.55);
  mkBox(g, stone, 1.38, 0.15, 0.88, 0, 1.43, 0.55);
  mkCyl(g, stoneDark, 0.32, 0.16, 0, 1.58, 0.55, { ratio: 1.14, seg: 8 });
  const orb = mkIco(g, SPECIAL_MATS.shrineGlow, 0.29, 0, 2.0, 0.55, { sy: 1.05, cast: false });
  orb.name = 'shrineOrb';
  const light = new THREE.PointLight('#ffd884', 1.2, 9, 2);
  light.position.set(0, 2.2, 0.9);
  g.add(light);
  // Vines + mushrooms
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 0.4;
    const v = mkCone(g, moss, 0.22, 0.9, Math.cos(a) * 1.4, 0.62, Math.sin(a) * 1.4, { seg: 5, rz: Math.cos(a) * 0.7, rx: -Math.sin(a) * 0.7 });
    v.castShadow = false;
  }
  mkSphere(g, MAT('#c9795d'), 0.14, -1.3, 0.4, 0.85, { sy: 0.55, seg: 7 });
  mkSphere(g, MAT('#c9795d'), 0.1, -1.1, 0.36, 0.98, { sy: 0.55, seg: 7 });
  return g;
}

export function createNoticeBoard(): THREE.Group {
  const g = group('noticeBoard');
  const wood = MAT('#8d6543');
  const dark = MAT('#6b4b31');
  for (const x of [-0.85, 0.85]) mkBox(g, dark, 0.16, 2.0, 0.16, x, 1.0, 0);
  mkBox(g, wood, 2.15, 1.35, 0.16, 0, 1.65, 0.02);
  mkBox(g, dark, 2.35, 0.14, 0.32, 0, 2.4, 0.04);
  mkBox(g, dark, 2.25, 0.15, 0.3, 0, 0.95, 0.04);
  const notes: [number, number, number, string, number][] = [
    [-0.62, 1.88, 0.11, '#f2e4bf', -0.08], [-0.2, 1.7, 0.11, '#f5d9b0', 0.06], [0.3, 1.9, 0.11, '#e2ebd2', -0.04],
    [0.68, 1.68, 0.11, '#f1d2c4', 0.09], [-0.16, 1.25, 0.11, '#f7edcf', 0.03], [0.46, 1.28, 0.11, '#dce9ea', -0.07],
  ];
  for (const [x, y, z, c, rz] of notes) {
    mkBox(g, MAT(c), 0.42, 0.4, 0.025, x, y, z, { rz, cast: false });
    mkSphere(g, MAT('#c95b4f'), 0.04, x, y + 0.15, z + 0.03, { sz: 0.4, seg: 5, cast: false });
  }
  return g;
}

export function createPlaceableModel(type: PlaceType): THREE.Group {
  switch (type) {
    case 'chest': return createChestBox();
    case 'fence': return createFenceModel();
    case 'sprinkler': return createSprinkler();
    case 'beehive': return createBeehive();
    case 'furnace': return createFurnace();
    case 'workbench': return createWorkbench();
    case 'flowerpot': return createFlowerpotDecor();
    case 'lantern': return createLanternDecor();
    case 'scarecrow': return createScarecrow();
    case 'bench': return createBenchDecor();
  }
}

void GCone;
void GCyl;
void GCyl;
void GCyl;
void GCyl;
