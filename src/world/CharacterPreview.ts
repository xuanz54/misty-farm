import * as THREE from 'three';
import type { CharacterLook } from '../core/types';
import { createFigure, toFigureLook, type FigureRig } from './models/core';

/** Rotating 3D character preview used by the character-creation screen. */
export class CharacterPreview {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private figure: FigureRig | null = null;
  private raf = 0;
  private t = 0;
  private running = false;
  private last = 0;
  private canvas: HTMLCanvasElement;
  private resizeObs: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, look: CharacterLook) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    this.camera.position.set(0, 1.75, 4.6);
    this.camera.lookAt(0, 1.22, 0);
    this.scene.add(new THREE.HemisphereLight('#fff5e4', '#5e7059', 1.25));
    const dir = new THREE.DirectionalLight('#ffe1b5', 2.6);
    dir.position.set(3, 6, 4);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -3;
    dir.shadow.camera.right = 3;
    dir.shadow.camera.top = 4;
    dir.shadow.camera.bottom = -1;
    dir.shadow.camera.far = 20;
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight('#8fc1df', 0.8);
    rim.position.set(-4, 3, -3);
    this.scene.add(rim);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.45, 0.22, 28), new THREE.MeshStandardMaterial({ color: '#e8d8b8', roughness: 0.9 }));
    pedestal.position.y = -0.11;
    pedestal.receiveShadow = true;
    this.scene.add(pedestal);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.06, 8, 32), new THREE.MeshStandardMaterial({ color: '#c98a58', roughness: 0.7 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    this.scene.add(ring);

    this.setLook(look);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(canvas);
    this.resize();
  }

  setLook(look: CharacterLook): void {
    if (this.figure) {
      this.scene.remove(this.figure.root);
      this.figure.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) { /* geometries & materials are shared caches */ }
      });
    }
    const rig = createFigure(toFigureLook(look));
    rig.root.scale.setScalar(0.92);
    rig.root.position.y = 0.12;
    rig.head.rotation.x = -0.04;
    rig.armL.rotation.z = 0.1;
    rig.armR.rotation.z = -0.1;
    this.scene.add(rig.root);
    this.figure = rig;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.t += dt;
      if (this.figure) {
        this.figure.root.rotation.y = Math.sin(this.t * 0.65) * 0.75 + 0.25;
        this.figure.body.position.y = Math.sin(this.t * 1.6) * 0.025;
        this.figure.armL.rotation.x = Math.sin(this.t * 1.6) * 0.08;
        this.figure.armR.rotation.x = -Math.sin(this.t * 1.6) * 0.08;
        this.figure.head.rotation.y = Math.sin(this.t * 0.5) * 0.18;
      }
      this.renderer.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private resize(): void {
    const w = this.canvas.clientWidth || 300;
    const h = this.canvas.clientHeight || 360;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.resizeObs?.disconnect();
    this.renderer.dispose();
  }
}
