import * as THREE from 'three';
import {
  GCone, GCyl, MAT, SEASON_MATS, SPECIAL_MATS, group, mkBox, mkCone, mkCyl, mkDodeca, mkIco, mkSphere,
} from './core';

// ─────────────────────────────────────────────────────────────
// Trees
// ─────────────────────────────────────────────────────────────
export interface TreeRig {
  group: THREE.Group;
  trunk: THREE.Group;
  canopy: THREE.Group;
  stump: THREE.Group;
  snow: THREE.Mesh[];
  height: number;
  radius: number;
}

function addSnow(mesh: THREE.Mesh, snow: THREE.Mesh[]): void {
  mesh.visible = false;
  mesh.name = 'snow';
  mesh.castShadow = false;
  snow.push(mesh);
}

export function createTree(kind: 'oak' | 'pine', variant = 0, choppable = true): TreeRig {
  const root = group(`tree_${kind}`);
  const trunkG = group('trunkG');
  const canopyG = group('canopyG');
  const snow: THREE.Mesh[] = [];
  const bark = MAT(variant % 2 ? '#7a563b' : '#6c4a34');
  const barkDark = MAT('#5b3d2c');

  if (kind === 'pine') {
    const h = 2.3 + (variant % 3) * 0.25;
    mkCyl(trunkG, bark, 0.3, h, 0, h / 2, 0, { ratio: 0.62, seg: 7 });
    mkCyl(trunkG, barkDark, 0.42, 0.25, 0, 0.12, 0, { ratio: 0.75, seg: 7 });
    const radii = [1.62, 1.26, 0.9, 0.56];
    const heights = [1.55, 1.45, 1.3, 1.05];
    let y = h - 0.35;
    for (let i = 0; i < 4; i++) {
      const m = i < 2 ? SEASON_MATS.pine : SEASON_MATS.pineLight;
      mkCone(canopyG, m, radii[i], heights[i], 0, y + heights[i] * 0.42, 0, { seg: 7, ry: i * 0.5 + variant });
      const s = mkCone(canopyG, SEASON_MATS.snowfall, radii[i] * 0.72, heights[i] * 0.36, 0, y + heights[i] * 0.72, 0, { seg: 7, cast: false, ry: i * 0.5 + variant });
      addSnow(s, snow);
      y += heights[i] * 0.58;
    }
  } else {
    const h = 2.2 + (variant % 3) * 0.22;
    mkCyl(trunkG, bark, 0.34, h, 0, h / 2, 0, { ratio: 0.65, seg: 7 });
    mkCyl(trunkG, barkDark, 0.48, 0.24, 0, 0.12, 0, { ratio: 0.7, seg: 7 });
    // A couple of chunky branches
    const b1 = mkCyl(trunkG, bark, 0.14, 1.1, 0.42, h * 0.8, 0.05, { ratio: 0.6, seg: 5 });
    b1.rotation.z = -0.75;
    const b2 = mkCyl(trunkG, bark, 0.13, 1.0, -0.4, h * 0.86, -0.05, { ratio: 0.6, seg: 5 });
    b2.rotation.z = 0.8;
    const blobs: [number, number, number, number, boolean][] = [
      [0, h + 0.95, 0, 1.42, false],
      [-0.95, h + 0.55, 0.25, 1.05, true],
      [0.95, h + 0.6, -0.15, 1.08, false],
      [0.15, h + 0.5, 0.85, 0.95, true],
      [-0.15, h + 0.7, -0.85, 1.0, false],
      [0.2, h + 1.55, 0.05, 0.86, false],
    ];
    blobs.forEach(([x, y, z, r, light], i) => {
      mkIco(canopyG, light ? SEASON_MATS.oakLight : SEASON_MATS.oak, r, x, y, z, { sy: 0.86, ry: variant * 0.7 + i });
      const s = mkSphere(canopyG, SEASON_MATS.snowfall, r * 0.78, x, y + r * 0.52, z, { sy: 0.28, sz: 0.82, seg: 7, cast: false });
      addSnow(s, snow);
    });
  }

  const stump = group('stump');
  mkCyl(stump, bark, 0.38, 0.46, 0, 0.23, 0, { ratio: 0.86, seg: 7 });
  mkCyl(stump, MAT('#d9b17a'), 0.32, 0.04, 0, 0.47, 0, { seg: 7 });
  stump.visible = false;

  root.add(trunkG, canopyG, stump);
  if (choppable) root.userData.tree = true;
  return { group: root, trunk: trunkG, canopy: canopyG, stump, snow, height: kind === 'pine' ? 5.9 : 5.0, radius: 0.7 };
}

export interface FruitTreeRig {
  group: THREE.Group;
  fruits: THREE.Group;
  canopy: THREE.Group;
  snow: THREE.Mesh[];
}

export function createFruitTree(kind: 'apple' | 'peach'): FruitTreeRig {
  const root = group('fruitTree');
  const canopy = group('canopy');
  const snow: THREE.Mesh[] = [];
  const bark = MAT('#75523a');
  mkCyl(root, bark, 0.34, 2.1, 0, 1.05, 0, { ratio: 0.66, seg: 7 });
  mkCyl(root, MAT('#61432f'), 0.5, 0.22, 0, 0.11, 0, { ratio: 0.75, seg: 7 });
  const blobs: [number, number, number, number][] = [
    [0, 3.0, 0, 1.32], [-0.9, 2.65, 0.2, 0.95], [0.9, 2.7, -0.1, 1.0], [0.1, 2.7, 0.85, 0.9], [-0.05, 3.55, 0, 0.82],
  ];
  blobs.forEach(([x, y, z, r], i) => {
    mkIco(canopy, i % 2 ? SEASON_MATS.oakLight : SEASON_MATS.oak, r, x, y, z, { sy: 0.86, ry: i * 0.8 });
    const s = mkSphere(canopy, SEASON_MATS.snowfall, r * 0.78, x, y + r * 0.52, z, { sy: 0.28, sz: 0.82, seg: 7, cast: false });
    addSnow(s, snow);
  });
  const fruits = group('fruits');
  const fm = MAT(kind === 'apple' ? '#df5a48' : '#f2ab8f', { rough: 0.5 });
  const positions: [number, number, number][] = [
    [-0.8, 2.35, 0.65], [0.65, 2.45, 0.72], [0.2, 2.95, 0.95], [-1.1, 2.85, 0.1],
    [1.05, 2.85, 0.45], [-0.25, 3.1, -0.95], [0.55, 2.3, -0.8], [-0.55, 2.55, -0.55],
  ];
  positions.forEach(([x, y, z], i) => {
    mkSphere(fruits, fm, 0.19, x, y, z, { seg: 7 });
    mkCyl(fruits, MAT('#5b4932'), 0.02, 0.1, x, y + 0.19, z, { seg: 4 });
    if (i % 3 === 0) mkSphere(fruits, MAT('#6fa05a'), 0.08, x + 0.07, y + 0.21, z, { sx: 1.4, sy: 0.35, sz: 0.8, seg: 5 });
  });
  fruits.visible = false;
  root.add(canopy, fruits);
  return { group: root, fruits, canopy, snow };
}

export function createPalmTree(variant = 0): THREE.Group {
  const g = group('palm');
  const bark = MAT('#a8885f');
  const bark2 = MAT('#93754f');
  let x = 0, y = 0;
  const bend = (variant % 2 ? -1 : 1) * 0.1;
  for (let i = 0; i < 5; i++) {
    const seg = mkCyl(g, i % 2 ? bark : bark2, 0.28 - i * 0.02, 0.95, x, y + 0.55, 0, { ratio: 0.8, seg: 7, rz: bend * (i + 1) * 0.5 });
    seg.rotation.z = bend * (i + 1) * 0.55;
    x += Math.sin(bend * (i + 1) * 0.55) * 0.86 * (variant % 2 ? -1 : 1);
    y += 0.82;
  }
  const crown = group('crown');
  crown.position.set(x, y + 0.35, 0);
  const leafMat = MAT('#5f9b54', { side: THREE.DoubleSide });
  const leafMat2 = MAT('#75ae60', { side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + variant * 0.4;
    const frond = group();
    const leaf = mkCone(frond, i % 2 ? leafMat : leafMat2, 0.34, 2.3, 0, 0, 0, { seg: 4, sx: 0.55, sy: 1, sz: 1 });
    leaf.rotation.x = -Math.PI / 2 - 0.35;
    leaf.position.set(0, -0.15, 1.0);
    leaf.scale.set(0.22, 2.2, 0.5);
    frond.rotation.y = a;
    frond.rotation.x = 0.24;
    crown.add(frond);
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + variant;
    mkSphere(crown, MAT('#7d5a3a'), 0.2, Math.cos(a) * 0.25, -0.18, Math.sin(a) * 0.25, { seg: 7 });
  }
  g.add(crown);
  return g;
}

export function createBush(berry = false, variant = 0): THREE.Group {
  const g = group('bush');
  mkIco(g, SEASON_MATS.bush, 0.65, 0, 0.5, 0, { sy: 0.82, ry: variant });
  mkIco(g, SEASON_MATS.oak, 0.48, 0.5, 0.36, 0.15, { sy: 0.8, ry: variant + 1 });
  mkIco(g, SEASON_MATS.oakLight, 0.42, -0.45, 0.38, -0.1, { sy: 0.8, ry: variant + 2 });
  if (berry) {
    const bm = MAT('#5f5aa8', { rough: 0.5 });
    const pts: [number, number, number][] = [[0.3, 0.72, 0.42], [-0.32, 0.62, 0.42], [0.5, 0.45, 0.46], [-0.12, 0.84, 0.2], [0.06, 0.6, 0.58], [-0.52, 0.42, 0.26]];
    pts.forEach(([x, y, z]) => mkSphere(g, bm, 0.085, x, y, z, { seg: 6 }));
  }
  return g;
}

export function createStump(): THREE.Group {
  const g = group('stumpDecor');
  mkCyl(g, MAT('#74513a'), 0.38, 0.4, 0, 0.2, 0, { ratio: 0.86, seg: 7 });
  mkCyl(g, MAT('#d8b07b'), 0.32, 0.04, 0, 0.41, 0, { seg: 7 });
  return g;
}

export function createLog(): THREE.Group {
  const g = group('log');
  const m = mkCyl(g, MAT('#76533a'), 0.3, 2.0, 0, 0.3, 0, { seg: 7 });
  m.rotation.z = Math.PI / 2;
  mkCyl(g, MAT('#d8b07b'), 0.27, 0.04, 1.0, 0.3, 0, { seg: 7, rz: -Math.PI / 2 });
  mkSphere(g, SEASON_MATS.bush, 0.28, -0.4, 0.62, 0.05, { sy: 0.6, seg: 6 });
  return g;
}

export function createRock(scale = 1, color = '#9a9a94'): THREE.Group {
  const g = group('rock');
  mkDodeca(g, MAT(color), 0.62 * scale, 0, 0.36 * scale, 0, { sy: 0.72, ry: Math.random() * 3 });
  mkDodeca(g, MAT('#86867f'), 0.34 * scale, 0.45 * scale, 0.2 * scale, 0.12 * scale, { sy: 0.7, ry: Math.random() * 3 });
  return g;
}

export function createFlowerBush(color = '#f4d35e', variant = 0): THREE.Group {
  const g = group('flowerBush');
  mkIco(g, SEASON_MATS.bush, 0.45, 0, 0.32, 0, { sy: 0.72, ry: variant });
  const petal = MAT(color);
  const center = MAT('#e8a63c');
  const pts: [number, number, number][] = [[0.18, 0.6, 0.22], [-0.22, 0.55, 0.2], [0.02, 0.68, 0.0], [0.3, 0.46, -0.12], [-0.1, 0.6, -0.28], [-0.32, 0.42, 0.02]];
  for (const [x, y, z] of pts) {
    mkSphere(g, petal, 0.1, x, y, z, { sy: 0.55, seg: 6 });
    mkSphere(g, center, 0.042, x, y + 0.04, z, { seg: 5 });
  }
  return g;
}

// ─────────────────────────────────────────────────────────────
// Crops (five growth stages)
// ─────────────────────────────────────────────────────────────
function leaf(parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, rz: number, ry: number, len = 0.42, width = 0.16): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 4), mat);
  m.position.set(x, y, z);
  m.scale.set(len, 0.055, width);
  m.rotation.set(0, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

export function createCropModel(cropId: string, stage: number, variant = 0): THREE.Group {
  const g = group(`crop_${cropId}_${stage}`);
  const green = MAT('#5f9d55');
  const greenLight = MAT('#83b95f');
  const greenDark = MAT('#447e4c');
  const soil = MAT('#6a4b32');
  // Deterministic slight rotation/scale variation per tile.
  g.rotation.y = (variant % 7) * 0.21;
  g.scale.setScalar(0.92 + (variant % 5) * 0.035);

  if (stage <= 0) {
    // Freshly sown seeds: tiny mounds in the soil.
    for (let i = 0; i < 3; i++) mkSphere(g, MAT('#4d3624'), 0.07, (i - 1) * 0.28, 0.04, (i % 2) * 0.22 - 0.08, { sy: 0.4, seg: 5 });
    return g;
  }

  if (stage === 1) {
    // Sprout
    mkCyl(g, green, 0.035, 0.2, 0, 0.1, 0, { ratio: 0.8, seg: 5 });
    leaf(g, greenLight, 0.11, 0.18, 0, -0.55, 0.3, 0.17, 0.08);
    leaf(g, green, -0.11, 0.18, 0, 0.55, -0.3, 0.17, 0.08);
    return g;
  }

  if (stage === 2) {
    // Seedling
    mkCyl(g, green, 0.04, 0.38, 0, 0.19, 0, { ratio: 0.75, seg: 5 });
    leaf(g, greenLight, 0.2, 0.32, 0, -0.45, 0.3, 0.26, 0.11);
    leaf(g, green, -0.2, 0.32, 0.03, 0.45, -0.3, 0.26, 0.11);
    leaf(g, green, 0.04, 0.42, 0.16, -0.2, 1.2, 0.2, 0.09);
    return g;
  }

  const mature = stage >= 4;
  const grown = stage >= 3;

  switch (cropId) {
    case 'turnip': {
      const s = grown ? 1 : 0.72;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        leaf(g, i % 2 ? green : greenLight, Math.cos(a) * 0.22, 0.34 * s, Math.sin(a) * 0.14, -0.95, -a + Math.PI / 2, 0.4 * s, 0.17 * s);
      }
      if (mature) {
        mkSphere(g, MAT('#f3eddc'), 0.3, 0, 0.22, 0, { sy: 0.95, seg: 8 });
        mkSphere(g, MAT('#b586ae'), 0.265, 0, 0.36, 0, { sy: 0.5, seg: 8 });
        mkCone(g, MAT('#ede3ca'), 0.09, 0.22, 0, 0.0, 0, { seg: 5 });
      } else {
        mkSphere(g, MAT('#e8e0cc'), 0.17, 0, 0.13, 0, { sy: 0.85, seg: 7 });
      }
      break;
    }
    case 'carrot': {
      const s = grown ? 1 : 0.65;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const l = mkCone(g, i % 2 ? green : greenLight, 0.11 * s, 0.62 * s, Math.cos(a) * 0.13, 0.4 * s, Math.sin(a) * 0.13, { seg: 4 });
        l.rotation.z = Math.cos(a) * 0.32;
        l.rotation.x = -Math.sin(a) * 0.32;
      }
      if (mature) {
        mkCone(g, MAT('#ef8a35'), 0.2, 0.5, 0, 0.22, 0, { rx: Math.PI, seg: 9 });
        mkSphere(g, MAT('#f19a49'), 0.2, 0, 0.46, 0, { sy: 0.3, seg: 8 });
      } else {
        mkSphere(g, MAT('#e88a3e'), 0.13, 0, 0.1, 0, { sy: 0.7, seg: 7 });
      }
      break;
    }
    case 'potato': {
      const s = grown ? 1 : 0.68;
      mkIco(g, greenDark, 0.4 * s, 0, 0.34 * s, 0, { sy: 0.85 });
      mkIco(g, green, 0.33 * s, 0.3 * s, 0.4 * s, 0.1, { sy: 0.8 });
      mkIco(g, greenLight, 0.3 * s, -0.28 * s, 0.38 * s, -0.1, { sy: 0.8 });
      // Flowers
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7;
        mkSphere(g, MAT('#fff1cf'), 0.075 * s, Math.cos(a) * 0.32, 0.74 * s, Math.sin(a) * 0.24, { sy: 0.6, seg: 6 });
        mkSphere(g, MAT('#f0c34a'), 0.036 * s, Math.cos(a) * 0.32, 0.79 * s, Math.sin(a) * 0.24, { seg: 5 });
      }
      if (mature) {
        mkSphere(g, MAT('#c59458'), 0.17, 0.34, 0.13, 0.3, { sy: 0.8, seg: 7 });
        mkSphere(g, MAT('#b8874d'), 0.15, -0.34, 0.12, 0.26, { sy: 0.8, seg: 7 });
        mkSphere(g, MAT('#c9995d'), 0.14, 0.02, 0.13, 0.44, { sy: 0.8, seg: 7 });
      }
      break;
    }
    case 'tomato': {
      const h = grown ? 1.15 : 0.72;
      mkCyl(g, MAT('#8a6a48'), 0.035, h + 0.2, 0.06, (h + 0.2) / 2, -0.08, { seg: 5 });
      mkCyl(g, greenDark, 0.055, h, -0.02, h / 2, 0, { ratio: 0.8, seg: 5, rz: 0.08 });
      for (let i = 0; i < 5; i++) {
        const a = i * 2.3;
        leaf(g, i % 2 ? green : greenLight, Math.cos(a) * 0.24, 0.3 + i * (h * 0.15), Math.sin(a) * 0.2, -0.5 + (i % 2) * 0.7, -a, 0.38, 0.17);
      }
      if (grown) {
        const fruitMat = mature ? MAT('#e04f3d', { rough: 0.45 }) : MAT('#c7c05c', { rough: 0.5 });
        const pts: [number, number, number][] = [[0.28, 0.55, 0.2], [-0.26, 0.72, 0.22], [0.22, 0.92, -0.12], [-0.2, 0.48, -0.18], [0.04, 1.02, 0.2]];
        const n = mature ? 5 : 3;
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          mkSphere(g, fruitMat, mature ? 0.17 : 0.1, p[0], p[1], p[2], { sy: 0.92, seg: 7 });
          mkCone(g, greenDark, 0.07, 0.06, p[0], p[1] + (mature ? 0.16 : 0.1), p[2], { rx: Math.PI, seg: 5 });
        }
      }
      break;
    }
    case 'corn': {
      const h = grown ? 1.75 : 1.05;
      mkCyl(g, green, 0.065, h, 0, h / 2, 0, { ratio: 0.62, seg: 6 });
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4;
        const l = mkCone(g, i % 2 ? green : greenLight, 0.14, 0.95, Math.cos(a) * 0.34, 0.34 + i * (h * 0.13), Math.sin(a) * 0.34, { seg: 4 });
        l.rotation.z = (Math.cos(a) > 0 ? -1 : 1) * 1.02;
        l.rotation.y = -a;
        l.rotation.x = Math.sin(a) * 0.5;
      }
      if (grown) {
        const cm = mature ? MAT('#f4ce48', { rough: 0.5 }) : MAT('#c5cf6d');
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1 + 0.4;
          const cob = mkSphere(g, cm, mature ? 0.15 : 0.1, Math.cos(a) * 0.19, 0.72 + i * 0.22, Math.sin(a) * 0.19, { sy: 2.3, sz: 0.9, seg: 7 });
          cob.rotation.z = Math.cos(a) * 0.35;
          cob.rotation.x = Math.sin(a) * -0.35;
          if (mature) mkSphere(g, MAT('#e7b93a'), 0.13, Math.cos(a) * 0.19, 0.72 + i * 0.22, Math.sin(a) * 0.19, { sy: 2.45, sz: 0.82, seg: 6 });
        }
        mkCone(g, MAT('#d9b56a'), 0.1, 0.3, 0, h + 0.12, 0, { seg: 5 });
      }
      break;
    }
    case 'strawberry': {
      const s = grown ? 1 : 0.72;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        leaf(g, i % 2 ? green : greenLight, Math.cos(a) * 0.28 * s, 0.22 * s, Math.sin(a) * 0.24 * s, -0.35, -a + Math.PI / 2, 0.34 * s, 0.2 * s);
      }
      mkIco(g, greenDark, 0.27 * s, 0, 0.24 * s, 0, { sy: 0.7 });
      // white flowers
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + 0.4;
        mkSphere(g, MAT('#fff8ea'), 0.085, Math.cos(a) * 0.32 * s, 0.42 * s, Math.sin(a) * 0.28 * s, { sy: 0.65, seg: 6 });
        mkSphere(g, MAT('#f0c849'), 0.04, Math.cos(a) * 0.32 * s, 0.47 * s, Math.sin(a) * 0.28 * s, { seg: 5 });
      }
      if (grown) {
        const fm = mature ? MAT('#e24f54', { rough: 0.42 }) : MAT('#ead9c8');
        for (let i = 0; i < (mature ? 5 : 3); i++) {
          const a = i * 1.45 + 0.8;
          const r = 0.38 * s;
          mkSphere(g, fm, mature ? 0.15 : 0.085, Math.cos(a) * r, (mature ? 0.22 : 0.2) * s, Math.sin(a) * r, { sy: 1.15, sz: 0.95, seg: 7 });
          mkCone(g, green, 0.09, 0.07, Math.cos(a) * r, (mature ? 0.4 : 0.29) * s, Math.sin(a) * r, { rx: Math.PI, seg: 5 });
        }
      }
      break;
    }
    case 'pumpkin': {
      if (mature) {
        mkSphere(g, MAT('#e8842d', { rough: 0.65 }), 0.42, 0, 0.34, 0, { sy: 0.8, seg: 10 });
        mkSphere(g, MAT('#f0953f'), 0.42, 0, 0.34, 0, { sy: 0.8, sz: 0.55, seg: 10 });
        mkSphere(g, MAT('#d97725'), 0.42, 0, 0.34, 0, { sy: 0.8, sx: 0.55, seg: 10 });
        const stem = mkCyl(g, MAT('#5f7a45'), 0.085, 0.3, 0, 0.7, 0, { ratio: 0.7, seg: 6 });
        stem.rotation.z = 0.22;
      } else if (grown) {
        mkSphere(g, MAT('#9bb95f'), 0.24, 0, 0.22, 0, { sy: 0.82, seg: 9 });
        mkSphere(g, MAT('#f0c64a'), 0.11, 0.12, 0.45, 0.08, { sy: 0.8, seg: 6 });
      }
      for (let i = 0; i < 5; i++) {
        const a = i * 1.25 + 0.5;
        leaf(g, i % 2 ? green : greenLight, Math.cos(a) * (grown ? 0.55 : 0.36), 0.14, Math.sin(a) * (grown ? 0.5 : 0.32), -0.25 + Math.cos(a) * 0.3, -a, grown ? 0.46 : 0.32, grown ? 0.3 : 0.2);
      }
      break;
    }
    case 'sunflower': {
      const h = grown ? (mature ? 1.85 : 1.55) : 1.0;
      const stalk = mkCyl(g, green, 0.075, h, 0, h / 2, 0, { ratio: 0.62, seg: 6 });
      stalk.rotation.z = 0.05;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.9;
        leaf(g, i % 2 ? green : greenLight, Math.cos(a) * 0.28, 0.3 + i * (h * 0.18), Math.sin(a) * 0.24, -0.45 + (i % 2) * 0.55, -a, grown ? 0.46 : 0.3, 0.24);
      }
      const fy = h + 0.08;
      const flower = group();
      flower.position.set(0, fy, 0.14);
      flower.rotation.x = 0.45;
      if (mature) {
        const petalMat = MAT('#f6c83e', { rough: 0.55 });
        mkSphere(flower, MAT('#6b4a2c', { rough: 0.8 }), 0.26, 0, 0, 0.06, { sz: 0.42, seg: 10 });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const p = mkSphere(flower, petalMat, 0.15, Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0, { sx: 1, sy: 0.42, sz: 0.3, seg: 6 });
          p.rotation.z = a;
        }
      } else {
        mkSphere(flower, MAT('#7faa59'), 0.19, 0, 0, 0, { sy: 1.3, sz: 0.7, seg: 7 });
        mkSphere(flower, MAT('#e8c34d'), 0.1, 0, 0.05, 0.11, { sy: 1.2, seg: 6 });
      }
      g.add(flower);
      break;
    }
    case 'wheat': {
      const s = grown ? 1 : 0.7;
      const gm = mature ? MAT('#e3bb5a', { rough: 0.65 }) : MAT('#b7c56b');
      const gm2 = mature ? MAT('#d4a746', { rough: 0.65 }) : MAT('#a2b85f');
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const r = i === 0 ? 0 : 0.16 + (i % 3) * 0.08;
        const h = (mature ? 1.15 : 0.8) * s + (i % 3) * 0.12;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        mkCyl(g, i % 2 ? gm : gm2, 0.028, h, x, h / 2, z, { ratio: 0.7, seg: 5, rz: Math.cos(a) * 0.08 });
        mkSphere(g, i % 2 ? gm : gm2, 0.075, x + Math.cos(a) * 0.04, h + 0.06, z, { sy: 2.1, seg: 6 });
      }
      break;
    }
    case 'eggplant': {
      const s = grown ? 1 : 0.7;
      mkCyl(g, greenDark, 0.065, 0.95 * s, 0, 0.47 * s, 0, { ratio: 0.72, seg: 6 });
      mkIco(g, green, 0.36 * s, 0, 0.68 * s, 0, { sy: 0.8 });
      mkIco(g, greenDark, 0.3 * s, 0.26 * s, 0.6 * s, 0.1);
      mkIco(g, greenLight, 0.27 * s, -0.26 * s, 0.56 * s, -0.08);
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7;
        leaf(g, greenLight, Math.cos(a) * 0.3 * s, 0.52 * s, Math.sin(a) * 0.26 * s, -0.5, -a, 0.36 * s, 0.2 * s);
      }
      if (grown) {
        const fm = mature ? MAT('#5c3a78', { rough: 0.35 }) : MAT('#7c9a5f');
        const pts: [number, number, number][] = [[0.3, 0.46, 0.2], [-0.26, 0.5, 0.24], [0.08, 0.42, -0.3]];
        for (let i = 0; i < (mature ? 3 : 2); i++) {
          const p = pts[i];
          mkSphere(g, fm, mature ? 0.17 : 0.1, p[0] * s, p[1] * s, p[2] * s, { sy: mature ? 1.55 : 1.1, seg: 8 });
          mkCone(g, greenDark, 0.1, 0.08, p[0] * s, (p[1] + (mature ? 0.25 : 0.1)) * s, p[2] * s, { seg: 5 });
        }
      }
      break;
    }
    default:
      break;
  }
  return g;
}

// ─────────────────────────────────────────────────────────────
// Ground cover & forage props
// ─────────────────────────────────────────────────────────────
export function createGrassTuftGeometry(): THREE.BufferGeometry {
  // Three blades merged into one tiny geometry for InstancedMesh.
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.ConeGeometry(0.1, 0.48 + i * 0.08, 3, 1, true);
    g.translate((i - 1) * 0.13, 0.24 + i * 0.03, ((i + 1) % 2) * 0.06 - 0.03);
    g.rotateZ((i - 1) * 0.22);
    g.rotateY(i * 0.8);
    blades.push(g);
  }
  // Manual merge (positions + normals only, non-indexed).
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  for (const b of blades) {
    const nb = b.toNonIndexed();
    const p = nb.getAttribute('position');
    const n = nb.getAttribute('normal');
    const u = nb.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(u.getX(i), u.getY(i));
    }
    nb.dispose();
    b.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

export function createReedCluster(): THREE.Group {
  const g = group('reeds');
  const stem = MAT('#7d9b58');
  const head = MAT('#6b4a34');
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.16, h = 1.2 + (i % 3) * 0.25, rz = (i - 2) * 0.07;
    mkCyl(g, stem, 0.035, h, x, h / 2, (i % 2) * 0.12, { ratio: 0.7, seg: 5, rz });
    mkCyl(g, head, 0.075, 0.32, x + Math.sin(rz) * -h * 0.5, h - 0.05, (i % 2) * 0.12, { ratio: 0.85, seg: 6 });
  }
  return g;
}

export function createLilyPad(withFlower = true): THREE.Group {
  const g = group('lily');
  mkCyl(g, MAT('#5f9c5a', { rough: 0.5 }), 0.42, 0.035, 0, 0.03, 0, { seg: 10 });
  if (withFlower) {
    mkSphere(g, MAT('#f6d7df'), 0.14, 0.08, 0.11, 0, { sy: 0.7, seg: 7 });
    mkSphere(g, MAT('#f3ca55'), 0.06, 0.08, 0.18, 0, { seg: 6 });
  }
  return g;
}

export function createMushroomCluster(kind: 'forage' | 'decor' = 'decor'): THREE.Group {
  const g = group('mushrooms');
  const count = kind === 'forage' ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.26, z = (i % 2) * 0.18 - 0.06;
    const s = 0.8 + i * 0.18;
    mkCyl(g, MAT('#efe2c8'), 0.065 * s, 0.34 * s, x, 0.17 * s, z, { ratio: 0.8, seg: 6 });
    mkSphere(g, MAT(kind === 'forage' ? '#c9795d' : '#b66b56', { rough: 0.65 }), 0.22 * s, x, 0.35 * s, z, { sy: 0.55, seg: 8 });
    mkSphere(g, MAT('#f5e9d5'), 0.045, x + 0.08 * s, 0.45 * s, z + 0.1 * s, { seg: 5, cast: false });
  }
  return g;
}

export function createForageModel(kind: 'mushroom' | 'berry' | 'shell' | 'coconut'): THREE.Group {
  const g = group('forage');
  if (kind === 'mushroom') return createMushroomCluster('forage');
  if (kind === 'berry') {
    mkCyl(g, MAT('#7b9c5d'), 0.04, 0.3, 0, 0.15, 0, { seg: 5 });
    const bm = MAT('#5d59a6', { rough: 0.5 });
    const pts: [number, number, number][] = [[0.12, 0.26, 0.05], [-0.12, 0.22, 0.08], [0.0, 0.34, -0.08], [0.02, 0.18, 0.14], [-0.03, 0.3, 0.16]];
    pts.forEach(([x, y, z]) => mkSphere(g, bm, 0.095, x, y, z, { seg: 6 }));
    mkSphere(g, MAT('#82a868'), 0.15, 0.05, 0.4, 0, { sx: 1.5, sy: 0.35, sz: 0.8, seg: 6 });
    return g;
  }
  if (kind === 'shell') {
    mkSphere(g, MAT('#f3c5b7', { rough: 0.45 }), 0.24, 0, 0.15, 0, { sx: 1.1, sy: 0.55, sz: 0.95, seg: 9 });
    for (let i = -1; i <= 1; i++) mkBox(g, MAT('#e3a99a'), 0.035, 0.12, 0.34, i * 0.1, 0.245, 0.02, { rx: 0.1 });
    return g;
  }
  mkSphere(g, MAT('#8e6c4a'), 0.28, 0, 0.26, 0, { seg: 8 });
  mkCyl(g, MAT('#6e5137'), 0.2, 0.05, 0, 0.52, 0, { seg: 8 });
  return g;
}

export interface DebrisRig {
  group: THREE.Group;
  type: 'weed' | 'rock' | 'branch';
}

export function createDebrisModel(type: 'weed' | 'rock' | 'branch'): DebrisRig {
  const g = group(`debris_${type}`);
  if (type === 'weed') {
    mkIco(g, MAT('#6f9454'), 0.34, 0, 0.26, 0, { sy: 0.85 });
    mkIco(g, MAT('#86a965'), 0.26, 0.26, 0.22, 0.12, { sy: 0.9 });
    mkIco(g, MAT('#5b7f4a'), 0.24, -0.24, 0.2, -0.1, { sy: 0.9 });
    for (let i = 0; i < 3; i++) {
      mkCyl(g, MAT('#7d9b58'), 0.03, 0.55 + i * 0.12, (i - 1) * 0.16, 0.45, 0.05 * i, { ratio: 0.6, seg: 4, rz: (i - 1) * 0.22 });
      mkSphere(g, MAT('#f1dd76'), 0.075, (i - 1) * 0.25, 0.76 + i * 0.11, 0.05 * i, { seg: 5 });
    }
  } else if (type === 'rock') {
    mkDodeca(g, MAT('#97978f'), 0.46, 0, 0.32, 0, { sy: 0.75, ry: 0.4 });
    mkDodeca(g, MAT('#82837d'), 0.24, 0.34, 0.18, 0.16, { sy: 0.75, ry: 1.3 });
  } else {
    const a = mkCyl(g, MAT('#7a5639'), 0.11, 1.0, 0, 0.15, 0, { seg: 6 });
    a.rotation.z = Math.PI / 2 - 0.08;
    a.rotation.y = 0.5;
    const b = mkCyl(g, MAT('#6c4a33'), 0.09, 0.7, 0.18, 0.26, 0.2, { seg: 6 });
    b.rotation.z = Math.PI / 2;
    b.rotation.y = -0.7;
    mkSphere(g, MAT('#6f9955'), 0.2, -0.35, 0.34, -0.08, { sx: 1.3, sy: 0.35, sz: 0.8, seg: 6 });
  }
  g.rotation.y = Math.random() * Math.PI;
  return { group: g, type };
}

// ─────────────────────────────────────────────────────────────
// Farm / town decorative plants (season-aware)
// ─────────────────────────────────────────────────────────────
export function createTreeLollipop(scale = 1): THREE.Group {
  const g = group('lollipopTree');
  mkCyl(g, MAT('#8b6a4d'), 0.12, 1.1, 0, 0.55, 0, { ratio: 0.75, seg: 6 });
  mkIco(g, SEASON_MATS.oakLight, 0.75, 0, 1.55, 0, { sy: 0.9 });
  mkIco(g, SEASON_MATS.oak, 0.55, 0.35, 1.3, 0.2, { sy: 0.85 });
  g.scale.setScalar(scale);
  return g;
}

export function applySeasonToFoliage(season: number): void {
  const cols = [
    { oak: '#6ea055', oakLight: '#8fbd62', pine: '#3f7350', pineLight: '#548a60', bush: '#5f9356', snowfall: '#f4f8fb' },
    { oak: '#4f8f4c', oakLight: '#76ab54', pine: '#396a4a', pineLight: '#4c8058', bush: '#4d854c', snowfall: '#f4f8fb' },
    { oak: '#bd823d', oakLight: '#dba84f', pine: '#42694e', pineLight: '#587d59', bush: '#a6743f', snowfall: '#f4f8fb' },
    { oak: '#8fa29b', oakLight: '#b9c4bd', pine: '#4a6a60', pineLight: '#5d7c70', bush: '#93a7a0', snowfall: '#ffffff' },
  ][season] ?? [];
  if (cols.oak) {
    SEASON_MATS.oak.color.set(cols.oak);
    SEASON_MATS.oakLight.color.set(cols.oakLight);
    SEASON_MATS.pine.color.set(cols.pine);
    SEASON_MATS.pineLight.color.set(cols.pineLight);
    SEASON_MATS.bush.color.set(cols.bush);
    SEASON_MATS.snowfall.color.set(cols.snowfall);
  }
}

export function setTreeSnow(root: THREE.Object3D, snowing: boolean): void {
  root.traverse((o) => {
    if (o.name === 'snow') o.visible = snowing;
  });
}

void SPECIAL_MATS;
void GCone;
void GCyl;
