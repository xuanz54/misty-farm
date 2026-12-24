import * as THREE from 'three';
import { createHouse, createCoop, createBarn, createWell } from './models/buildings';
import {
  applySeasonToFoliage, createBush, createCropModel, createFlowerBush, createFruitTree, createGrassTuftGeometry,
  createLilyPad, createPalmTree, createReedCluster, createRock, createTree,
} from './models/flora';
import { createFenceModel, createLampPost, createMailbox, createChestBox, createBenchDecor, createScarecrow } from './models/props';
import { SPECIAL_MATS } from './models/core';

/**
 * Gently orbiting low-poly farm diorama shown behind the main menu.
 * Uses its own lightweight renderer on #menu-canvas.
 */
export class MenuBackdrop {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private canvas: HTMLCanvasElement;
  private raf = 0;
  private clock = new THREE.Clock();
  private t = 0;
  private root = new THREE.Group();
  private fireflies: THREE.Points;
  private fireflyData: { a: number; r: number; y: number; sp: number; ph: number }[] = [];
  private sun: THREE.DirectionalLight;
  private running = false;
  private onResize = () => this.resize();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 400);
    this.camera.position.set(24, 16, 24);

    this.scene.fog = new THREE.Fog('#e9d8bd', 46, 110);
    const hemi = new THREE.HemisphereLight('#fff1dc', '#586f5a', 1.05);
    this.scene.add(hemi);
    const amb = new THREE.AmbientLight('#ffe6c4', 0.32);
    this.scene.add(amb);
    this.sun = new THREE.DirectionalLight('#ffd9a3', 2.6);
    this.sun.position.set(18, 26, 14);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -24;
    this.sun.shadow.camera.right = 24;
    this.sun.shadow.camera.top = 24;
    this.sun.shadow.camera.bottom = -24;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 80;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun);
    const rim = new THREE.DirectionalLight('#9fc2dd', 0.55);
    rim.position.set(-16, 10, -18);
    this.scene.add(rim);

    applySeasonToFoliage(0);
    this.buildIsland();
    this.scene.add(this.root);

    // Fireflies
    const n = 70;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 11;
      const y = 1.4 + Math.random() * 5;
      const d = { a, r, y, sp: 0.25 + Math.random() * 0.5, ph: Math.random() * 6.28 };
      this.fireflyData.push(d);
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.fireflies = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#fff0a8', size: 0.28, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(this.fireflies);

    window.addEventListener('resize', this.onResize);
  }

  private add(obj: THREE.Object3D, x: number, y: number, z: number, ry = 0, s = 1): THREE.Object3D {
    obj.position.set(x, y, z);
    obj.rotation.y = ry;
    obj.scale.setScalar(s);
    this.root.add(obj);
    return obj;
  }

  private buildIsland(): void {
    // Sea disc
    const sea = new THREE.Mesh(
      new THREE.CircleGeometry(90, 48),
      new THREE.MeshStandardMaterial({ color: '#4f97ab', roughness: 0.25, metalness: 0.1 }),
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -2.55;
    sea.receiveShadow = true;
    this.root.add(sea);
    // Foam ring around the island
    const foam = new THREE.Mesh(
      new THREE.RingGeometry(14.6, 15.6, 48),
      new THREE.MeshBasicMaterial({ color: '#e8f5f4', transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.y = -2.48;
    this.root.add(foam);

    // Island top & earth sides
    const top = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 15.2, 1.2, 32), new THREE.MeshStandardMaterial({ color: '#84b266', roughness: 0.95, flatShading: true }));
    top.position.y = -0.6;
    top.receiveShadow = true;
    this.root.add(top);
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 14.2, 1.8, 32), new THREE.MeshStandardMaterial({ color: '#a57d52', roughness: 0.95, flatShading: true }));
    mid.position.y = -2.1;
    mid.castShadow = true;
    this.root.add(mid);
    const low = new THREE.Mesh(new THREE.CylinderGeometry(14.2, 8.5, 2.4, 32), new THREE.MeshStandardMaterial({ color: '#7e7264', roughness: 0.95, flatShading: true }));
    low.position.y = -4.2;
    this.root.add(low);

    // Dirt yard + path patch
    const yard = new THREE.Mesh(new THREE.CircleGeometry(6.8, 26), new THREE.MeshStandardMaterial({ color: '#cdb183', roughness: 0.98, flatShading: true }));
    yard.rotation.x = -Math.PI / 2;
    yard.position.set(-1.5, 0.02, 0.6);
    yard.receiveShadow = true;
    this.root.add(yard);

    // Pond
    const pond = new THREE.Mesh(new THREE.CircleGeometry(2.9, 26), new THREE.MeshStandardMaterial({ color: '#6bb6c9', roughness: 0.15, metalness: 0.2 }));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(-3.6, 0.06, 7.6);
    this.root.add(pond);
    const pondRim = new THREE.Mesh(new THREE.RingGeometry(2.85, 3.35, 26), new THREE.MeshStandardMaterial({ color: '#b9a67c', roughness: 1 }));
    pondRim.rotation.x = -Math.PI / 2;
    pondRim.position.set(-3.6, 0.04, 7.6);
    this.root.add(pondRim);
    this.add(createLilyPad(true), -3.2, 0.08, 7.2, 0.3);
    this.add(createLilyPad(true), -4.3, 0.08, 8.1, 1.4);
    this.add(createLilyPad(false), -2.9, 0.08, 8.4, 2.2);
    this.add(createReedCluster(), -6.0, 0.05, 6.5, 0.6);
    this.add(createReedCluster(), -0.9, 0.05, 8.7, 2.1);

    // Buildings
    this.add(createHouse(2), -4.2, 0, -3.2, 0.42, 0.82);
    this.add(createCoop(), -8.4, 0, 2.6, 0.85, 0.72);
    this.add(createBarn(), 4.6, 0, 1.2, -0.42, 0.62);
    this.add(createWell(), -0.6, 0, 3.2, 0.3, 0.72);
    this.add(createMailbox(), -1.0, 0, 1.7, 0.3, 0.9);
    this.add(createScarecrow(), 3.6, 0, -3.6, -0.4, 0.85);
    this.add(createBenchDecor(), 1.6, 0, 5.2, 0.5, 0.85);
    this.add(createChestBox(false), -5.5, 0, 0.2, 0.3, 0.78);
    this.add(createLampPost(), -1.9, 0, 4.7, 0, 0.85);
    this.add(createLampPost(), 5.6, 0, -1.3, 0, 0.85);

    // Crop rows
    const soilMat = new THREE.MeshStandardMaterial({ color: '#8b6241', roughness: 1, flatShading: true });
    const cropIds = ['carrot', 'turnip', 'tomato', 'corn', 'strawberry', 'pumpkin', 'sunflower', 'wheat', 'eggplant', 'potato'];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 7; col++) {
        const x = 0.4 + col * 1.05;
        const z = -5.4 + row * 1.25 + col * 0.1;
        const soil = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.86), soilMat);
        soil.position.set(x, 0.05, z);
        soil.rotation.y = 0.1;
        soil.receiveShadow = true;
        this.root.add(soil);
        const id = cropIds[(row * 7 + col) % cropIds.length];
        const stage = row === 0 ? 4 : (col % 4 === 0 ? 3 : col % 4 === 1 ? 2 : 4);
        this.add(createCropModel(id, stage, col), x, 0.08, z, col * 0.9, 0.92);
      }
    }
    // Fence arc near crops & coop
    for (let i = 0; i < 14; i++) {
      const a = -0.5 + i * 0.09;
      const x = -1.2 + Math.cos(a) * 8.2;
      const z = -0.4 + Math.sin(a) * 6.4;
      this.add(createFenceModel(), x, 0, z, -a, 0.9);
    }
    for (let i = 0; i < 12; i++) {
      const x = 0.2 + i * 0.9;
      const f = createFenceModel();
      this.add(f, x, 0, -6.5 - i * 0.12, 0.08, 0.9);
    }

    // Trees around the rim
    const treeDefs: [number, number, 'oak' | 'pine', number, number][] = [
      [-10.5, -4.6, 'pine', 0, 1.05], [-11.4, -1.2, 'oak', 1, 1.0], [-11.6, 5.6, 'pine', 2, 1.1],
      [-8.8, -7.2, 'oak', 2, 1.05], [-4.2, -9.2, 'pine', 1, 1.15], [0.8, -9.4, 'oak', 0, 1.05],
      [7.2, -6.6, 'pine', 0, 1.1], [10.2, -3.6, 'oak', 1, 1.1], [11.0, 1.8, 'pine', 2, 1.0],
      [10.0, 6.6, 'oak', 0, 1.15], [6.2, 8.6, 'pine', 1, 1.05], [0.8, 10.4, 'oak', 2, 1.1],
      [-8.4, 8.6, 'pine', 0, 1.1], [-10.8, 6.4, 'oak', 1, 0.95],
    ];
    for (const [x, z, kind, variant, sc] of treeDefs) {
      const rig = createTree(kind, variant, true);
      const r = this.add(rig.group, x, 0, z, variant * 1.3 + x, sc);
      r.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; }
      });
    }
    this.add(createFruitTree('apple').group, -7.4, 0, 6.4, 0.4, 0.7);
    this.add(createFruitTree('peach').group, 8.2, 0, 4.0, 2.0, 0.65);
    this.add(createPalmTree(0), 6.0, 0, 10.4, 0.3, 0.7);
    this.add(createPalmTree(1), 9.2, 0, 8.8, 1.6, 0.62);

    // Bushes, flowers, rocks, grass
    const bushes: [number, number, number][] = [
      [8.0, -1.0, 0], [-7.0, -5.6, 1], [-10.0, 0.8, 2], [2.8, 9.2, 3], [11.6, 4.6, 0], [-2.4, -8.6, 1],
    ];
    for (const [x, z, v] of bushes) this.add(createBush(v === 0, v), x, 0, z, v, 0.85);
    const flowers: [number, number, string][] = [
      [-9.6, 4.4, '#f3c84b'], [-8.6, 5.4, '#ef8e7c'], [-1.2, 6.2, '#f3b6cf'], [2.2, 6.6, '#f4eddc'],
      [7.4, 0.2, '#f0a35a'], [8.6, -2.4, '#b994e6'], [-6.4, -6.6, '#f3c84b'], [3.4, -7.6, '#ef8e7c'],
    ];
    flowers.forEach(([x, z, c], i) => this.add(createFlowerBush(c, i), x, 0, z, i * 0.8, 0.85));
    const rocks: [number, number, number][] = [[9.6, -0.6, 0.8], [-9.8, 2.0, 0.65], [1.4, 8.8, 0.7], [11.8, 2.6, 0.9], [-13.4, 3.2, 1.1]];
    rocks.forEach(([x, z, s], i) => this.add(createRock(s, i % 2 ? '#9c9a92' : '#868a90'), x, 0, z, i, 1));

    // Grass tufts (instanced)
    const gg = createGrassTuftGeometry();
    const gm = new THREE.MeshStandardMaterial({ color: '#7cae5a', roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
    const inst = new THREE.InstancedMesh(gg, gm, 260);
    const dummy = new THREE.Object3D();
    let seed = 77;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let n = 0;
    for (let i = 0; i < 620 && n < 260; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 3 + Math.sqrt(rnd()) * 10.4;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.hypot(x + 1.5, z - 0.6) < 5.4) continue;
      if (Math.hypot(x + 3.6, z - 7.6) < 3.5) continue;
      dummy.position.set(x, 0, z);
      dummy.rotation.y = rnd() * 6.28;
      const s = 0.7 + rnd() * 0.7;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      inst.setMatrixAt(n++, dummy.matrix);
    }
    inst.count = n;
    inst.instanceMatrix.needsUpdate = true;
    this.root.add(inst);

    // Little clouds
    const cMat = new THREE.MeshStandardMaterial({ color: '#fff7ea', roughness: 1, flatShading: true, transparent: true, opacity: 0.9 });
    const cGeo = new THREE.IcosahedronGeometry(1, 1);
    for (let c = 0; c < 5; c++) {
      const cg = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const m = new THREE.Mesh(cGeo, cMat);
        const s = 1.5 + rnd() * 1.6;
        m.scale.set(s * 1.6, s * 0.6, s);
        m.position.set((rnd() - 0.5) * 6, (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 3);
        cg.add(m);
      }
      cg.position.set(-22 + c * 11 + rnd() * 4, 13 + rnd() * 5, -18 + rnd() * 26);
      this.scene.add(cg);
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.clock.start();
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.frame();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
  }

  resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame(): void {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.t += dt;
    const ang = 0.65 + Math.sin(this.t * 0.085) * 0.42;
    const radius = 26.5 + Math.sin(this.t * 0.12) * 1.8;
    this.camera.position.set(Math.cos(ang) * radius, 15.2 + Math.sin(this.t * 0.16) * 0.9, Math.sin(ang) * radius);
    this.camera.lookAt(0, 2.4, 0.8);
    this.root.position.y = Math.sin(this.t * 0.5) * 0.18;
    // Fireflies drift
    const arr = this.fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.fireflyData.length; i++) {
      const d = this.fireflyData[i];
      const a = d.a + this.t * 0.045 * d.sp;
      const y = d.y + Math.sin(this.t * 0.8 * d.sp + d.ph) * 0.7;
      arr.setXYZ(i, Math.cos(a) * d.r, y, Math.sin(a) * d.r);
    }
    arr.needsUpdate = true;
    (this.fireflies.material as THREE.PointsMaterial).opacity = 0.55 + Math.sin(this.t * 1.6) * 0.25;
    SPECIAL_MATS.window.emissiveIntensity = 0.55 + Math.sin(this.t * 0.8) * 0.12;
    SPECIAL_MATS.lamp.emissiveIntensity = 0.9;
    this.sun.position.set(Math.cos(ang * 0.6 + 0.6) * 22, 24, 14);
    this.renderer.render(this.scene, this.camera);
  }
}
