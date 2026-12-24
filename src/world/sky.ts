import * as THREE from 'three';
import { clamp, lerp, sstep } from '../core/utils';

export interface SkyState {
  hour: number;
  weather: string;
  season: number;
  inMine: boolean;
  target: THREE.Vector3; // player position
  flash: number;
}

type Key = { h: number; top: string; hor: string; fog: string; sun: string; sunI: number; hemi: number; amb: number; night: number };

const KEYS: Key[] = [
  { h: 0, top: '#081226', hor: '#15233f', fog: '#101b31', sun: '#9fb6e0', sunI: 0.1, hemi: 0.34, amb: 0.3, night: 1 },
  { h: 4.6, top: '#0c1930', hor: '#22314f', fog: '#17243c', sun: '#a7b7d6', sunI: 0.1, hemi: 0.34, amb: 0.3, night: 1 },
  { h: 5.8, top: '#31497a', hor: '#e59a72', fog: '#c58f84', sun: '#ffb37e', sunI: 0.85, hemi: 0.52, amb: 0.36, night: 0.45 },
  { h: 7.4, top: '#5b9bd4', hor: '#f5d9b4', fog: '#e6d6bf', sun: '#ffe1b0', sunI: 2.0, hemi: 0.74, amb: 0.42, night: 0.05 },
  { h: 12, top: '#4f95d8', hor: '#c8e7f3', fog: '#cfe4ee', sun: '#fff6e2', sunI: 2.55, hemi: 0.86, amb: 0.44, night: 0 },
  { h: 16.6, top: '#5a98d0', hor: '#f1e1c2', fog: '#e7ddca', sun: '#ffe7bd', sunI: 2.15, hemi: 0.78, amb: 0.42, night: 0.04 },
  { h: 18.3, top: '#3f4f86', hor: '#f09a62', fog: '#c98f7c', sun: '#ffab70', sunI: 1.0, hemi: 0.55, amb: 0.36, night: 0.45 },
  { h: 19.8, top: '#18264a', hor: '#544a6e', fog: '#3b3958', sun: '#c8a6c8', sunI: 0.22, hemi: 0.4, amb: 0.32, night: 0.9 },
  { h: 21.2, top: '#0a142a', hor: '#1a2844', fog: '#121d33', sun: '#9fb6e0', sunI: 0.1, hemi: 0.34, amb: 0.3, night: 1 },
  { h: 24, top: '#081226', hor: '#15233f', fog: '#101b31', sun: '#9fb6e0', sunI: 0.1, hemi: 0.34, amb: 0.3, night: 1 },
];

const WEATHER_SKY: Record<string, { top: string; hor: string; sunMul: number; hemiMul: number; fogAdd: number }> = {
  sunny: { top: '#4f95d8', hor: '#c8e7f3', sunMul: 1, hemiMul: 1, fogAdd: 0 },
  cloudy: { top: '#8ea6bd', hor: '#d3dde3', sunMul: 0.62, hemiMul: 0.9, fogAdd: 0.018 },
  rain: { top: '#677d92', hor: '#a9b9c4', sunMul: 0.36, hemiMul: 0.78, fogAdd: 0.035 },
  storm: { top: '#3d4b5e', hor: '#76858f', sunMul: 0.26, hemiMul: 0.68, fogAdd: 0.055 },
  snow: { top: '#9fb3c6', hor: '#e3ebee', sunMul: 0.58, hemiMul: 0.94, fogAdd: 0.045 },
};

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();
const cTop = new THREE.Color();
const cHor = new THREE.Color();
const cFog = new THREE.Color();
const cSun = new THREE.Color();

export class SkyWeather {
  group = new THREE.Group();
  totalTime = 0;
  sunDir = new THREE.Vector3(0.4, 0.8, 0.3);
  fogColor = new THREE.Color('#cfe4ee');
  flash = 0;
  skyTop = new THREE.Color('#4f95d8');
  skyHor = new THREE.Color('#c8e7f3');
  night = 0;
  sunIntensity = 2.5;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private amb: THREE.AmbientLight;
  private moon: THREE.Mesh;
  private sunMesh: THREE.Mesh;
  private dome: THREE.Mesh;
  private domeMat: THREE.ShaderMaterial;
  private stars: THREE.Points;
  private starMat: THREE.PointsMaterial;
  private clouds: THREE.Group;
  private cloudMats: THREE.MeshStandardMaterial[] = [];
  private cloudMeta: { x: number; z: number; y: number; sp: number; mesh: THREE.Group }[] = [];
  private rain: THREE.LineSegments;
  private rainDrops: Float32Array;
  private rainGeo: THREE.BufferGeometry;
  private snow: THREE.Points;
  private snowPos: Float32Array;
  private snowGeo: THREE.BufferGeometry;
  private weather = 'sunny';
  private flashTimer = 5;
  private scene: THREE.Scene;
  quality: 'low' | 'medium' | 'high';
  private far = 170;

  constructor(scene: THREE.Scene, quality: 'low' | 'medium' | 'high') {
    this.scene = scene;
    this.quality = quality;
    this.group.name = 'Sky';
    scene.add(this.group);

    // Sky dome
    this.domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color('#4f95d8') },
        uHor: { value: new THREE.Color('#c8e7f3') },
        uFlash: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop;
        uniform vec3 uHor;
        uniform float uFlash;
        varying vec3 vDir;
        void main() {
          float t = clamp(vDir.y * 1.35 + 0.08, 0.0, 1.0);
          vec3 col = mix(uHor, uTop, pow(t, 0.62));
          // soft sun-side warm band near the horizon
          col += vec3(0.08, 0.05, 0.02) * (1.0 - t) * smoothstep(0.0, 0.3, vDir.y + 0.2);
          col += vec3(0.65, 0.72, 0.9) * uFlash * 0.5;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 14), this.domeMat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.group.add(this.dome);

    // Lights
    this.hemi = new THREE.HemisphereLight('#cfe6ff', '#6b7d54', 0.8);
    scene.add(this.hemi);
    this.amb = new THREE.AmbientLight('#ffe9cf', 0.4);
    scene.add(this.amb);
    this.sun = new THREE.DirectionalLight('#fff4dc', 2.4);
    this.sun.castShadow = true;
    this.configureShadow(quality);
    scene.add(this.sun);
    scene.add(this.sun.target);

    // Sun & moon meshes
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(9, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#fff2c4', fog: false, transparent: true, opacity: 0.95 }),
    );
    this.sunMesh.frustumCulled = false;
    this.group.add(this.sunMesh);
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#e8eefc', fog: false, transparent: true, opacity: 0.9 }),
    );
    this.moon.frustumCulled = false;
    this.group.add(this.moon);

    // Stars
    const starCount = 520;
    const sp = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const y = 0.08 + Math.random() * 0.92;
      const r = Math.sqrt(1 - y * y);
      sp[i * 3] = Math.cos(a) * r * 285;
      sp[i * 3 + 1] = y * 285;
      sp[i * 3 + 2] = Math.sin(a) * r * 285;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({ color: '#fdf6df', size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.stars.frustumCulled = false;
    this.group.add(this.stars);

    // Clouds
    this.clouds = new THREE.Group();
    this.clouds.name = 'Clouds';
    this.group.add(this.clouds);
    this.buildClouds();

    // Rain
    const dropCount = quality === 'low' ? 420 : quality === 'medium' ? 800 : 1200;
    this.rainDrops = new Float32Array(dropCount * 6);
    for (let i = 0; i < dropCount; i++) this.resetDrop(i, true);
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainDrops, 3));
    this.rain = new THREE.LineSegments(
      this.rainGeo,
      new THREE.LineBasicMaterial({ color: '#cfe4f2', transparent: true, opacity: 0.55, depthWrite: false, fog: false }),
    );
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.group.add(this.rain);

    // Snow
    const snowCount = quality === 'low' ? 300 : quality === 'medium' ? 600 : 900;
    this.snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) this.resetSnowFlake(i, true);
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    this.snow = new THREE.Points(
      this.snowGeo,
      new THREE.PointsMaterial({ color: '#ffffff', size: 0.22, transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
    );
    this.snow.frustumCulled = false;
    this.snow.visible = false;
    this.group.add(this.snow);
  }

  private configureShadow(q: 'low' | 'medium' | 'high'): void {
    const map = q === 'high' ? 2048 : q === 'medium' ? 1024 : 512;
    this.sun.shadow.mapSize.set(map, map);
    const d = q === 'high' ? 34 : 26;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 140;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.needsUpdate = true;
  }

  setQuality(q: 'low' | 'medium' | 'high'): void {
    this.quality = q;
    this.sun.castShadow = q !== 'low';
    this.configureShadow(q);
  }

  private buildClouds(): void {
    const count = this.quality === 'low' ? 7 : 12;
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const seedRng = (() => { let s = 9127; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, transparent: true, opacity: 0.92, fog: false });
      this.cloudMats.push(mat);
      const g = new THREE.Group();
      const puffs = 4 + Math.floor(seedRng() * 4);
      for (let k = 0; k < puffs; k++) {
        const m = new THREE.Mesh(geo, mat);
        const s = 3.4 + seedRng() * 4.2;
        m.scale.set(s * 1.4, s * 0.62, s);
        m.position.set((seedRng() - 0.5) * 15, (seedRng() - 0.5) * 1.6, (seedRng() - 0.5) * 7);
        g.add(m);
      }
      const x = -130 + seedRng() * 260;
      const z = -130 + seedRng() * 240;
      const y = 46 + seedRng() * 20;
      g.position.set(x, y, z);
      this.clouds.add(g);
      this.cloudMeta.push({ x, z, y, sp: 0.6 + seedRng() * 1.0, mesh: g });
    }
  }

  private resetDrop(i: number, randomY = false): void {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 20;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = randomY ? Math.random() * 18 : 14 + Math.random() * 5;
    const o = i * 6;
    this.rainDrops[o] = x;
    this.rainDrops[o + 1] = y;
    this.rainDrops[o + 2] = z;
    this.rainDrops[o + 3] = x + 0.06;
    this.rainDrops[o + 4] = y - 0.62;
    this.rainDrops[o + 5] = z + 0.04;
  }

  private resetSnowFlake(i: number, randomY = false): void {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 19;
    this.snowPos[i * 3] = Math.cos(a) * r;
    this.snowPos[i * 3 + 1] = randomY ? Math.random() * 14 : 12 + Math.random() * 2;
    this.snowPos[i * 3 + 2] = Math.sin(a) * r;
  }

  update(dt: number, st: SkyState): void {
    this.totalTime += dt;
    const hour = ((st.hour % 24) + 24) % 24;
    this.weather = st.weather;

    // Find surrounding keyframes
    let k0 = KEYS[0];
    let k1 = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) {
      if (hour >= KEYS[i].h && hour <= KEYS[i + 1].h) {
        k0 = KEYS[i];
        k1 = KEYS[i + 1];
        break;
      }
    }
    const f = sstep(k0.h, k1.h, hour);
    const mix = (a: string, b: string, out: THREE.Color) => {
      tmpA.set(a);
      tmpB.set(b);
      out.copy(tmpA).lerp(tmpB, f);
      return out;
    };
    mix(k0.top, k1.top, cTop);
    mix(k0.hor, k1.hor, cHor);
    mix(k0.fog, k1.fog, cFog);
    mix(k0.sun, k1.sun, cSun);
    let sunI = lerp(k0.sunI, k1.sunI, f);
    let hemiI = lerp(k0.hemi, k1.hemi, f);
    let ambI = lerp(k0.amb, k1.amb, f);
    let night = lerp(k0.night, k1.night, f);

    // Weather modifiers
    const ws = WEATHER_SKY[st.weather] ?? WEATHER_SKY.sunny;
    const wTop = tmpA.set(ws.top);
    const wHor = tmpB.set(ws.hor);
    // Blend weather colours during the day; at night keep them dark.
    const dayF = 1 - night * 0.82;
    cTop.lerp(wTop, 0.72 * dayF);
    cHor.lerp(wHor, 0.7 * dayF);
    const wsLum = (wTop.r + wTop.g + wTop.b) / 3;
    const nightMul = clamp(0.22 + dayF * 0.9, 0.2, 1);
    cFog.set(ws.sunMul < 0.7 ? ws.hor : ws.hor).multiplyScalar(nightMul);
    cFog.lerp(cHor, 0.35);
    sunI *= ws.sunMul;
    hemiI *= ws.hemiMul;
    if (st.season === 3) {
      cTop.lerp(tmpA.set('#9db4c8'), 0.18 * dayF);
      cHor.lerp(tmpB.set('#e4ecef'), 0.2 * dayF);
    }

    // Sun direction & shadow anchor
    const dayT = clamp((hour - 5.6) / (19.6 - 5.6), 0, 1);
    const elev = Math.sin(dayT * Math.PI) * 1.02 + 0.08;
    const az = (dayT - 0.5) * Math.PI * 1.2 - 0.4;
    this.sunDir.set(Math.cos(az) * Math.cos(elev * 0.72), Math.sin(elev * 0.72) * 0.95 + 0.15, Math.sin(az) * 0.55 + 0.32).normalize();
    // Moon at night
    const moonDir = new THREE.Vector3(-this.sunDir.x, Math.abs(this.sunDir.y) * 0.8 + 0.25, -this.sunDir.z * 0.7 - 0.2).normalize();

    // Lightning
    let flash = 0;
    if (!st.inMine && (st.weather === 'storm' || st.weather === 'rain')) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.flashTimer = st.weather === 'storm' ? 4 + Math.random() * 7 : 14 + Math.random() * 14;
        this.flash = 1;
      }
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * (st.weather === 'storm' ? 3.2 : 5));
      flash = Math.sin(this.flash * Math.PI) * (st.weather === 'storm' ? 1 : 0.45);
    }

    if (st.inMine) {
      // Interior: dark cave ambience
      this.dome.visible = false;
      this.stars.visible = false;
      this.sunMesh.visible = false;
      this.moon.visible = false;
      this.clouds.visible = false;
      this.rain.visible = false;
      this.snow.visible = false;
      this.scene.background = tmpA.set('#0b1318').clone();
      this.fogColor.set('#0a1216');
      (this.scene.fog as THREE.Fog).color.copy(this.fogColor);
      (this.scene.fog as THREE.Fog).near = 20;
      (this.scene.fog as THREE.Fog).far = 54;
      this.sun.intensity = 0.0;
      this.hemi.intensity = 0.28;
      this.hemi.color.set('#8fb3c8');
      this.hemi.groundColor.set('#1c1a17');
      this.amb.intensity = 0.22;
      this.amb.color.set('#9fb4c4');
      this.night = 1;
      this.sunIntensity = 0;
      this.flash = 0;
      this.skyTop.copy(cTop.set('#0b1318'));
      this.skyHor.copy(cTop);
      return;
    }

    this.dome.visible = true;
    this.stars.visible = true;
    this.clouds.visible = true;

    // Apply to dome
    (this.domeMat.uniforms.uTop.value as THREE.Color).copy(cTop);
    (this.domeMat.uniforms.uHor.value as THREE.Color).copy(cHor);
    this.domeMat.uniforms.uFlash.value = flash;
    this.skyTop.copy(cTop);
    this.skyHor.copy(cHor);
    this.night = night;
    this.fogColor.copy(cFog);
    this.flash = flash;
    this.sunIntensity = sunI;

    // Scene fog and background
    const fogNear = 42;
    const fogFar = this.quality === 'low' ? 150 : 190;
    this.scene.background = cTop.clone();
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(cFog);
    fog.near = lerp(fogNear, 24, clamp(ws.fogAdd * 12, 0, 0.7));
    fog.far = lerp(fogFar, 115, clamp(ws.fogAdd * 12, 0, 0.7));

    const t = st.target;
    this.dome.position.copy(t);
    this.stars.position.copy(t);
    this.stars.rotation.y = this.totalTime * 0.004;
    this.starMat.opacity = clamp(night * 1.15 - 0.15, 0, 0.95) * (st.weather === 'sunny' || st.weather === 'cloudy' ? 1 : 0.25);

    // Sun / moon sprites
    const showSun = this.sunDir.y > 0.02;
    this.sunMesh.visible = showSun && st.weather !== 'storm' && st.weather !== 'rain';
    this.sunMesh.position.copy(t).addScaledVector(this.sunDir, 240);
    (this.sunMesh.material as THREE.MeshBasicMaterial).opacity = clamp(0.4 + (1 - night) * 0.55, 0, 0.95);
    this.moon.visible = !showSun || night > 0.55;
    this.moon.position.copy(t).addScaledVector(moonDir, 235);
    (this.moon.material as THREE.MeshBasicMaterial).opacity = clamp(night * 0.95, 0, 0.92) * (st.weather === 'rain' || st.weather === 'storm' ? 0.3 : 1);

    // Directional light: sun by day, moon by night
    const useSun = this.sunDir.y > 0.03;
    const lightDir = useSun ? this.sunDir : moonDir;
    if (useSun) {
      this.sun.color.copy(cSun);
      this.sun.intensity = Math.max(0.04, sunI);
    } else {
      this.sun.color.set('#8ea9d8');
      this.sun.intensity = 0.34 * clamp(night, 0.3, 1) * ws.sunMul;
    }
    this.sun.position.set(t.x + lightDir.x * 62, t.y + Math.max(18, lightDir.y * 62), t.z + lightDir.z * 62);
    this.sun.target.position.set(t.x, 0, t.z);
    this.sun.target.updateMatrixWorld();

    this.hemi.intensity = Math.max(0.2, hemiI) + flash * 1.6;
    this.hemi.color.copy(cHor).lerp(tmpA.set('#ffffff'), 0.35);
    this.hemi.groundColor.set(st.season === 3 ? '#b9c4c8' : '#66774f').multiplyScalar(0.55 + (1 - night) * 0.4);
    this.amb.intensity = ambI + flash * 1.2;
    this.amb.color.set('#ffe9cf').lerp(tmpA.set('#8ea3cf'), night * 0.7);
    this.sun.intensity += flash * 1.8;

    // Clouds
    const cloudColor = tmpB.set('#ffffff').lerp(tmpA.set('#7c8a99'), clamp(ws.fogAdd * 16, 0, 1));
    cloudColor.lerp(tmpA.set('#2d3a55'), night * 0.82);
    for (const cm of this.cloudMats) {
      cm.color.copy(cloudColor);
      cm.opacity = st.weather === 'cloudy' || st.weather === 'rain' || st.weather === 'storm' ? 0.97 : 0.86;
    }
    for (const c of this.cloudMeta) {
      c.x += c.sp * dt;
      if (c.x > 150) c.x = -150;
      c.mesh.position.set(c.x, c.y + Math.sin(this.totalTime * 0.12 + c.z) * 0.8, c.z);
    }

    // Precipitation
    const raining = st.weather === 'rain' || st.weather === 'storm';
    const snowing = st.weather === 'snow';
    this.rain.visible = raining;
    this.snow.visible = snowing;
    if (raining) {
      const wind = st.weather === 'storm' ? 4.2 : 1.6;
      const arr = this.rainDrops;
      const n = arr.length / 6;
      for (let i = 0; i < n; i++) {
        const o = i * 6;
        const fall = (st.weather === 'storm' ? 26 : 19) * dt;
        arr[o + 1] -= fall;
        arr[o + 4] -= fall;
        arr[o] += wind * dt;
        arr[o + 3] += wind * dt;
        if (arr[o + 1] < 0) this.resetDrop(i, false);
      }
      this.rain.position.set(t.x, 0, t.z);
      (this.rainGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (this.rain.material as THREE.LineBasicMaterial).opacity = st.weather === 'storm' ? 0.66 : 0.48;
    }
    if (snowing) {
      const arr = this.snowPos;
      const n = arr.length / 3;
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        arr[o + 1] -= (1.5 + (i % 5) * 0.16) * dt;
        arr[o] += Math.sin(this.totalTime * 0.9 + i * 1.7) * 0.5 * dt;
        if (arr[o + 1] < 0) this.resetSnowFlake(i, false);
      }
      this.snow.position.set(t.x, 0, t.z);
      (this.snowGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}

export function hourOfDay(minutes: number): number {
  return ((minutes / 60) % 24 + 24) % 24;
}
