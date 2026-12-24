import * as THREE from 'three';
import type { AnimalType } from '../../core/types';
import {
  GCone, GCyl, GIco, MAT, SPECIAL_MATS, group, mkBox, mkCone, mkCyl, mkDodeca, mkIco, mkSphere,
} from './core';

export interface AnimalRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  legs: THREE.Group[];
  tail?: THREE.Group;
  type: AnimalType;
  baby: boolean;
  height: number;
}

function makeLeg(parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, color: string, hoofColor: string): THREE.Group {
  const leg = group('leg');
  leg.position.set(x, y, z);
  mkBox(leg, MAT(color), w, h, w * 1.05, 0, -h / 2, 0);
  mkBox(leg, MAT(hoofColor), w * 1.1, h * 0.2, w * 1.2, 0, -h + h * 0.08, 0.02);
  parent.add(leg);
  return leg;
}

export function createAnimalModel(type: AnimalType, baby = false, variant = 0): AnimalRig {
  const root = group(`animal_${type}`);
  const body = group('body');
  root.add(body);
  const legs: THREE.Group[] = [];
  let head: THREE.Group;
  let tail: THREE.Group | undefined;
  let height = 1;

  if (type === 'chicken') {
    const bodyMat = variant % 3 === 0 ? '#b98058' : variant % 3 === 1 ? '#f2e7d2' : '#e4c896';
    const wingMat = variant % 3 === 0 ? '#996744' : '#d9cbb1';
    const bm = MAT(bodyMat);
    mkIco(body, bm, 0.42, 0, 0.56, 0, { sx: 0.95, sy: 0.92, sz: 1.18, ry: 0.2 });
    mkSphere(body, MAT(wingMat), 0.24, -0.34, 0.56, -0.02, { sx: 0.42, sy: 0.82, sz: 1.1 });
    mkSphere(body, MAT(wingMat), 0.24, 0.34, 0.56, -0.02, { sx: 0.42, sy: 0.82, sz: 1.1 });
    for (let i = 0; i < 3; i++) {
      const t = mkCone(body, bm, 0.11, 0.42, (i - 1) * 0.1, 0.8, -0.42, { seg: 5 });
      t.rotation.x = -0.9 - i * 0.1;
      t.rotation.z = (i - 1) * 0.25;
    }
    head = group('head');
    head.position.set(0, 0.82, 0.28);
    body.add(head);
    mkSphere(head, bm, 0.23, 0, 0.15, 0.08, { sx: 0.95, sy: 1, sz: 1, seg: 8 });
    const beak = mkCone(head, MAT('#eda23e'), 0.09, 0.2, 0, 0.1, 0.3, { seg: 5 });
    beak.rotation.x = Math.PI / 2;
    mkSphere(head, MAT('#d94b3d'), 0.065, 0, 0.03, 0.23, { sy: 1.3, seg: 6 });
    for (let i = 0; i < 3; i++) mkSphere(head, MAT('#d94b3d'), 0.07, (i - 1) * 0.07, 0.36 - Math.abs(i - 1) * 0.03, 0.05, { sy: 1.15, seg: 6 });
    for (const sx of [-1, 1]) mkSphere(head, MAT('#2b2421'), 0.035, sx * 0.165, 0.19, 0.17, { seg: 5 });
    legs.push(makeLeg(body, -0.13, 0.3, 0.03, 0.055, 0.3, '#e59b3e', '#c87c28'));
    legs.push(makeLeg(body, 0.13, 0.3, 0.03, 0.055, 0.3, '#e59b3e', '#c87c28'));
    height = 1.05;
  } else if (type === 'duck') {
    const bodyMat = variant % 2 === 0 ? '#f4f0e4' : '#e8ddc2';
    const bm = MAT(bodyMat);
    mkIco(body, bm, 0.42, 0, 0.54, 0, { sx: 0.92, sy: 0.84, sz: 1.3, ry: 0.2 });
    mkSphere(body, MAT(variant % 2 === 0 ? '#dfd8c6' : '#d2c5a5'), 0.25, -0.35, 0.55, -0.04, { sx: 0.4, sy: 0.75, sz: 1.15 });
    mkSphere(body, MAT(variant % 2 === 0 ? '#dfd8c6' : '#d2c5a5'), 0.25, 0.35, 0.55, -0.04, { sx: 0.4, sy: 0.75, sz: 1.15 });
    const t = mkCone(body, bm, 0.15, 0.38, 0, 0.72, -0.5, { seg: 5 });
    t.rotation.x = -1.05;
    head = group('head');
    head.position.set(0, 0.82, 0.36);
    body.add(head);
    mkCyl(head, bm, 0.14, 0.3, 0, 0.13, 0, { ratio: 0.85, seg: 7 });
    mkSphere(head, bm, 0.24, 0, 0.34, 0.04, { sy: 0.95, seg: 8 });
    mkBox(head, MAT('#eea13e'), 0.24, 0.075, 0.3, 0, 0.27, 0.28, { rx: 0.06 });
    mkBox(head, MAT('#d8882d'), 0.2, 0.02, 0.27, 0, 0.24, 0.29);
    for (const sx of [-1, 1]) mkSphere(head, MAT('#2b2421'), 0.036, sx * 0.17, 0.39, 0.18, { seg: 5 });
    legs.push(makeLeg(body, -0.14, 0.25, 0.02, 0.06, 0.25, '#ee9d38', '#d17f26'));
    legs.push(makeLeg(body, 0.14, 0.25, 0.02, 0.06, 0.25, '#ee9d38', '#d17f26'));
    for (const l of legs) mkBox(l, MAT('#e28f2f'), 0.18, 0.04, 0.22, 0, -0.25, 0.07);
    height = 1.2;
  } else if (type === 'cow') {
    const bodyMat = variant % 2 === 0 ? '#f2ebdc' : '#d9c4a4';
    const spot = MAT(variant % 2 === 0 ? '#5a463b' : '#6f5848');
    mkIco(body, MAT(bodyMat), 0.62, 0, 1.08, 0, { sx: 0.86, sy: 0.84, sz: 1.35, ry: 0.1 });
    // Patches
    mkSphere(body, spot, 0.3, -0.42, 1.2, 0.18, { sx: 0.38, sy: 0.75, sz: 1.0, ry: 0.3 });
    mkSphere(body, spot, 0.26, 0.46, 1.02, -0.32, { sx: 0.36, sy: 0.7, sz: 0.9 });
    mkSphere(body, spot, 0.24, -0.28, 1.34, -0.42, { sx: 0.65, sy: 0.32, sz: 0.7 });
    mkSphere(body, MAT('#e8b0a8'), 0.2, 0, 0.62, -0.22, { sy: 0.72, seg: 7 });
    for (const [lx, lz] of [[-0.34, 0.5], [0.34, 0.5], [-0.34, -0.5], [0.34, -0.5]]) {
      legs.push(makeLeg(body, lx, 0.62, lz, 0.23, 0.62, bodyMat, '#4a3b34'));
    }
    head = group('head');
    head.position.set(0, 1.36, 0.78);
    body.add(head);
    mkBox(head, MAT(bodyMat), 0.56, 0.5, 0.46, 0, 0.08, 0.12);
    mkBox(head, MAT('#e7b1a6'), 0.46, 0.27, 0.2, 0, -0.05, 0.38);
    mkSphere(head, MAT('#b77c78'), 0.055, -0.11, -0.02, 0.49, { sz: 0.4, seg: 5 });
    mkSphere(head, MAT('#b77c78'), 0.055, 0.11, -0.02, 0.49, { sz: 0.4, seg: 5 });
    for (const sx of [-1, 1]) {
      mkSphere(head, MAT('#2b2421'), 0.06, sx * 0.2, 0.19, 0.35, { seg: 5 });
      mkSphere(head, MAT(bodyMat), 0.14, sx * 0.38, 0.22, 0.06, { sx: 1.25, sy: 0.6, sz: 0.8, seg: 6 });
      const horn = mkCone(head, MAT('#e3d6b8'), 0.07, 0.26, sx * 0.24, 0.42, 0.04, { seg: 5 });
      horn.rotation.z = -sx * 0.45;
    }
    mkSphere(head, spot, 0.17, -0.17, 0.27, 0.0, { sx: 0.8, sy: 0.9, sz: 0.6 });
    tail = group('tail');
    tail.position.set(0, 1.25, -0.78);
    mkCyl(tail, MAT(bodyMat), 0.045, 0.75, 0, -0.32, -0.05, { seg: 5, rx: -0.2 });
    mkSphere(tail, spot, 0.11, 0, -0.74, -0.14, { sy: 1.3, seg: 6 });
    body.add(tail);
    height = 1.75;
  } else if (type === 'sheep') {
    const wool = MAT('#f1ead9', { rough: 0.95 });
    const wool2 = MAT('#e4dac6', { rough: 0.95 });
    const face = MAT('#4a403a');
    mkIco(body, wool, 0.62, 0, 0.85, 0, { sx: 0.92, sy: 0.86, sz: 1.22 });
    const fluffs: [number, number, number, number][] = [
      [-0.38, 0.98, 0.28, 0.4], [0.36, 1.05, 0.22, 0.42], [0.0, 1.2, -0.1, 0.42], [-0.42, 0.78, -0.3, 0.4],
      [0.44, 0.8, -0.28, 0.4], [0.1, 0.74, 0.44, 0.38], [0, 0.68, -0.5, 0.4], [0.0, 1.1, 0.36, 0.36],
    ];
    fluffs.forEach(([x, y, z, r], i) => mkIco(body, i % 2 ? wool : wool2, r, x, y, z));
    legs.push(makeLeg(body, -0.26, 0.42, 0.38, 0.14, 0.42, '#4a403a', '#332c28'));
    legs.push(makeLeg(body, 0.26, 0.42, 0.38, 0.14, 0.42, '#4a403a', '#332c28'));
    legs.push(makeLeg(body, -0.26, 0.42, -0.36, 0.14, 0.42, '#4a403a', '#332c28'));
    legs.push(makeLeg(body, 0.26, 0.42, -0.36, 0.14, 0.42, '#4a403a', '#332c28'));
    head = group('head');
    head.position.set(0, 0.95, 0.58);
    body.add(head);
    mkSphere(head, face, 0.3, 0, 0.1, 0.1, { sx: 0.9, sy: 0.95, sz: 1.05, seg: 8 });
    mkIco(head, wool, 0.24, 0, 0.35, 0.02, { sy: 0.7, sz: 1 });
    mkSphere(head, face, 0.13, 0, 0.03, 0.32, { sx: 1.1, sy: 0.75, sz: 0.7, seg: 6 });
    for (const sx of [-1, 1]) {
      mkSphere(head, MAT('#2b2421'), 0.04, sx * 0.15, 0.15, 0.3, { seg: 5 });
      mkSphere(head, face, 0.13, sx * 0.3, 0.12, 0.02, { sx: 1.4, sy: 0.5, sz: 0.7, seg: 6 });
    }
    tail = group('tail');
    tail.position.set(0, 0.85, -0.68);
    mkIco(tail, wool, 0.22, 0, 0, 0);
    body.add(tail);
    height = 1.45;
  } else {
    // Goat
    const bodyMat = variant % 2 === 0 ? '#efe5d0' : '#cbb9a0';
    const dark = '#857366';
    mkIco(body, MAT(bodyMat), 0.5, 0, 0.92, 0, { sx: 0.82, sy: 0.86, sz: 1.3, ry: 0.1 });
    mkSphere(body, MAT('#f4eddd'), 0.34, 0, 0.98, 0.22, { sx: 0.45, sy: 0.85, sz: 0.94 });
    mkSphere(body, MAT(dark), 0.22, 0.35, 1.04, -0.25, { sx: 0.35, sy: 0.8, sz: 0.9 });
    for (const [lx, lz] of [[-0.27, 0.4], [0.27, 0.4], [-0.27, -0.4], [0.27, -0.4]]) {
      legs.push(makeLeg(body, lx, 0.66, lz, 0.15, 0.66, bodyMat, '#4a4038'));
    }
    head = group('head');
    head.position.set(0, 1.25, 0.66);
    body.add(head);
    mkSphere(head, MAT(bodyMat), 0.27, 0, 0.1, 0.1, { sx: 0.88, sy: 0.9, sz: 1.15, seg: 8 });
    mkSphere(head, MAT('#e6d3bc'), 0.16, 0, -0.01, 0.35, { sx: 1.0, sy: 0.78, sz: 0.8, seg: 7 });
    mkSphere(head, MAT('#a8846c'), 0.07, 0, 0.0, 0.47, { sz: 0.45, seg: 5 });
    const beard = mkCone(head, MAT(bodyMat), 0.09, 0.28, 0, -0.19, 0.3, { seg: 5 });
    beard.rotation.x = Math.PI + 0.25;
    for (const sx of [-1, 1]) {
      mkSphere(head, MAT('#2b2421'), 0.045, sx * 0.16, 0.16, 0.31, { seg: 5 });
      mkSphere(head, MAT(bodyMat), 0.14, sx * 0.3, 0.17, 0.0, { sx: 1.4, sy: 0.55, sz: 0.8, seg: 6 });
      const horn = mkCyl(head, MAT('#b5a48d'), 0.065, 0.46, sx * 0.15, 0.36, -0.02, { ratio: 0.25, seg: 6 });
      horn.rotation.x = -0.5;
      horn.rotation.z = sx * 0.24;
    }
    tail = group('tail');
    tail.position.set(0, 1.08, -0.65);
    const ht = mkCone(tail, MAT(bodyMat), 0.12, 0.34, 0, 0.12, -0.08, { seg: 5 });
    ht.rotation.x = -0.9;
    body.add(tail);
    height = 1.6;
  }

  if (baby) {
    root.scale.setScalar(type === 'cow' ? 0.58 : 0.64);
  }
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { root, body, head, legs, tail, type, baby, height };
}

// ─────────────────────────────────────────────────────────────
// Mine ore nodes
// ─────────────────────────────────────────────────────────────
export type OreNodeType = 'stone' | 'copper' | 'iron' | 'gold' | 'crystal' | 'gem';

export interface OreNodeRig {
  group: THREE.Group;
  type: OreNodeType;
  radius: number;
  height: number;
}

const ROCK_COLORS = ['#7d838a', '#6f767e', '#858a8e', '#666d75'];

export function createOreNode(type: OreNodeType, layer = 1, variant = 0): OreNodeRig {
  const g = group(`ore_${type}`);
  const baseColor = ROCK_COLORS[(variant + layer) % ROCK_COLORS.length];
  const rock = MAT(baseColor);
  const dark = MAT('#5d646c');
  mkDodeca(g, rock, 0.78, 0, 0.62, 0, { sx: 1.05, sy: 0.95, sz: 0.95, ry: variant * 0.7 });
  mkDodeca(g, dark, 0.5, 0.42, 0.38, 0.34, { sy: 0.85, ry: variant + 1 });
  mkDodeca(g, rock, 0.42, -0.46, 0.34, 0.22, { sy: 0.8, ry: variant + 2 });

  const addNuggets = (mat: THREE.Material, color2: THREE.Material, pts: [number, number, number, number][]) => {
    pts.forEach(([x, y, z, r], i) => {
      mkDodeca(g, i % 2 ? mat : color2, r, x, y, z, { ry: i * 1.3, sx: 1, sy: 0.85, sz: 0.55 });
    });
  };

  if (type === 'copper') {
    const a = MAT('#d27b47', { metal: 0.55, rough: 0.42 });
    const b = MAT('#e89a61', { metal: 0.6, rough: 0.36 });
    addNuggets(a, b, [[-0.32, 0.92, 0.45, 0.24], [0.34, 0.8, 0.52, 0.2], [0.06, 1.22, 0.18, 0.22], [0.58, 0.48, 0.25, 0.18], [-0.56, 0.5, 0.3, 0.16], [0.18, 0.58, 0.68, 0.19], [-0.1, 0.8, -0.4, 0.2]]);
  } else if (type === 'iron') {
    const a = MAT('#b9b2a4', { metal: 0.5, rough: 0.45 });
    const b = MAT('#d8c7ab', { metal: 0.55, rough: 0.4 });
    addNuggets(a, b, [[-0.3, 0.95, 0.45, 0.25], [0.32, 0.82, 0.5, 0.22], [0.05, 1.2, 0.2, 0.23], [0.56, 0.52, 0.26, 0.2], [-0.58, 0.48, 0.26, 0.18], [0.2, 0.56, 0.68, 0.2], [-0.24, 0.72, 0.64, 0.18]]);
  } else if (type === 'gold') {
    const a = MAT('#eebc3d', { metal: 0.75, rough: 0.3, emissive: '#7a5500', emissiveIntensity: 0.25 });
    const b = MAT('#ffdc6a', { metal: 0.75, rough: 0.25, emissive: '#8a6200', emissiveIntensity: 0.3 });
    addNuggets(a, b, [[-0.32, 0.95, 0.45, 0.22], [0.35, 0.82, 0.5, 0.21], [0.04, 1.22, 0.2, 0.22], [0.58, 0.5, 0.26, 0.18], [-0.56, 0.5, 0.28, 0.18], [0.22, 0.58, 0.68, 0.19]]);
  } else if (type === 'crystal') {
    addNuggets(MAT('#7d838a', { metal: 0.2 }), MAT('#929aa2', { metal: 0.25 }), [[-0.3, 0.5, 0.3, 0.25], [0.4, 0.45, 0.22, 0.22]]);
    const cm = SPECIAL_MATS.crystal;
    const cm2 = MAT('#b6a5ee', { rough: 0.15, metal: 0.1, emissive: '#6a58c9', emissiveIntensity: 0.5 });
    const shards: [number, number, number, number, number, number][] = [
      [0, 0.92, 0.1, 0.26, 1.45, 0.1], [-0.36, 0.72, 0.22, 0.19, 1.0, -0.42], [0.36, 0.76, 0.18, 0.2, 1.08, 0.38], [-0.1, 0.58, 0.52, 0.16, 0.72, 0.62], [0.22, 0.6, -0.28, 0.17, 0.82, -0.2],
    ];
    shards.forEach(([x, y, z, r, h, tilt], i) => {
      const s = mkCone(g, i % 2 ? cm2 : cm, r, h, x, y, z, { seg: 5, rz: tilt, rx: (i - 2) * 0.12 });
      s.castShadow = true;
    });
    const light = new THREE.PointLight('#7fd7f2', 0.75, 5, 2);
    light.position.set(0, 1.1, 0.2);
    g.add(light);
  } else if (type === 'gem') {
    const gm = SPECIAL_MATS.gem;
    const gm2 = MAT('#f2a6ea', { rough: 0.12, metal: 0.15, emissive: '#c15fba', emissiveIntensity: 0.7 });
    const pts: [number, number, number, number, number, number][] = [
      [0, 1.08, 0.2, 0.24, 0.62, 0.0], [-0.38, 0.86, 0.3, 0.18, 0.48, -0.4], [0.4, 0.88, 0.2, 0.19, 0.5, 0.42], [0.06, 0.72, 0.6, 0.16, 0.4, 0.2], [-0.12, 0.74, -0.36, 0.16, 0.4, -0.2],
    ];
    pts.forEach(([x, y, z, r, h, tilt], i) => {
      mkDodeca(g, i % 2 ? gm : gm2, r, x, y, z, { sy: h / r, sz: 0.8, rz: tilt, ry: i });
    });
    const light = new THREE.PointLight('#e388dd', 0.9, 5, 2);
    light.position.set(0, 1.2, 0.2);
    g.add(light);
  } else {
    // Plain stone gets a couple of lighter chips for definition.
    mkDodeca(g, MAT('#92979a'), 0.25, 0.34, 0.96, 0.28, { sy: 0.75, ry: 0.6 });
    mkDodeca(g, MAT('#8b9094'), 0.2, -0.42, 0.45, 0.46, { sy: 0.8, ry: 1.2 });
  }
  g.userData.oreType = type;
  return { group: g, type, radius: 0.82, height: 1.5 };
}

// ─────────────────────────────────────────────────────────────
// Simple farm props that belong with nature / animals
// ─────────────────────────────────────────────────────────────
export function createHayBale(): THREE.Group {
  const g = group('hayBale');
  mkCyl(g, MAT('#d9b65f', { rough: 0.95 }), 0.62, 1.15, 0, 0.62, 0, { seg: 10, rz: Math.PI / 2 });
  mkCyl(g, MAT('#b98f43'), 0.635, 0.06, -0.32, 0.62, 0, { seg: 10, rz: Math.PI / 2 });
  mkCyl(g, MAT('#b98f43'), 0.635, 0.06, 0.32, 0.62, 0, { seg: 10, rz: Math.PI / 2 });
  return g;
}

export function createTrough(): THREE.Group {
  const g = group('trough');
  mkBox(g, MAT('#8a603f'), 1.3, 0.16, 0.44, 0, 0.24, 0);
  mkBox(g, MAT('#7a5437'), 1.3, 0.36, 0.1, 0, 0.36, -0.19);
  mkBox(g, MAT('#7a5437'), 1.3, 0.36, 0.1, 0, 0.36, 0.19);
  mkBox(g, MAT('#8f6845'), 0.1, 0.36, 0.46, -0.62, 0.36, 0);
  mkBox(g, MAT('#8f6845'), 0.1, 0.36, 0.46, 0.62, 0.36, 0);
  mkBox(g, MAT('#d9bc6e', { rough: 0.95 }), 1.1, 0.1, 0.3, 0, 0.41, 0);
  mkBox(g, MAT('#7a5437'), 0.14, 0.26, 0.38, -0.5, 0.1, 0);
  mkBox(g, MAT('#7a5437'), 0.14, 0.26, 0.38, 0.5, 0.1, 0);
  return g;
}

void GIco;
void GCone;
void GCyl;
