import * as THREE from 'three';
import {
  FARM, FIELD_EXPANDED, TILE, WATER_Y, WORLD, fieldBounds, landDistance, pathDistance,
  terrainHeight, withinPlaza, zoneAt,
} from './map';
import { clamp, hash2, sstep } from '../core/utils';

const STEP = 2;

interface Pending {
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  time: { value: number };
  uniforms: Record<string, { value: unknown }>;
}

const SEASON_GRASS: [string, string, string][] = [
  ['#84b164', '#77a65b', '#94bd6c'], // spring
  ['#6ea358', '#639750', '#7eae60'], // summer
  ['#a5934f', '#968344', '#b3a05c'], // autumn
  ['#dfe7e7', '#d2dcdd', '#e9efef'], // winter
];

/**
 * Low-poly faceted terrain with per-vertex colours (re-tinted by season),
 * and a single animated water plane covering pond, lake, river and ocean.
 */
export class Terrain {
  group = new THREE.Group();
  private land!: THREE.Mesh;
  private water!: THREE.Mesh;
  private pending!: Pending;
  private vx: Float32Array = new Float32Array(0);
  private vz: Float32Array = new Float32Array(0);
  private vh: Float32Array = new Float32Array(0);
  private vd: Float32Array = new Float32Array(0);
  private vpath: Float32Array = new Float32Array(0);
  private vkind: Uint8Array = new Uint8Array(0);
  private vplaza: Float32Array = new Float32Array(0);
  private vfield: Uint8Array = new Uint8Array(0);
  private vzone: Uint8Array = new Uint8Array(0);
  private triToVert: number[] = [];
  private season = 0;

  constructor() {
    this.group.name = 'Terrain';
    this.buildLand();
    this.buildWater();
  }

  private buildLand(): void {
    const cols = Math.round((WORLD.terrainMaxX - WORLD.terrainMinX) / STEP);
    const rows = Math.round((WORLD.terrainMaxZ - WORLD.terrainMinZ) / STEP);
    const nx = cols + 1;
    const nz = rows + 1;
    const positions = new Float32Array(nx * nz * 3);
    const colors = new Float32Array(nx * nz * 3);
    this.vx = new Float32Array(nx * nz);
    this.vz = new Float32Array(nx * nz);
    this.vh = new Float32Array(nx * nz);
    this.vd = new Float32Array(nx * nz);
    this.vpath = new Float32Array(nx * nz);
    this.vkind = new Uint8Array(nx * nz);
    this.vplaza = new Float32Array(nx * nz);
    this.vfield = new Uint8Array(nx * nz);
    this.vzone = new Uint8Array(nx * nz);
    const fb = fieldBounds(true);
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const i = iz * nx + ix;
        const x = WORLD.terrainMinX + ix * STEP;
        const z = WORLD.terrainMinZ + iz * STEP;
        const h = terrainHeight(x, z);
        const d = landDistance(x, z);
        const p = pathDistance(x, z);
        this.vx[i] = x;
        this.vz[i] = z;
        this.vh[i] = h;
        this.vd[i] = d;
        this.vpath[i] = p.d - p.width;
        this.vkind[i] = p.kind === 'stone' ? 1 : p.kind === 'sand' ? 2 : 0;
        this.vplaza[i] = withinPlaza(x, z, 0.6) ? 1 : 0;
        this.vfield[i] = x >= fb.minX - 1 && x <= fb.maxX + 1 && z >= fb.minZ - 1 && z <= fb.maxZ + 1 ? 1 : 0;
        const zone = zoneAt(x, z);
        this.vzone[i] = zone === 'forest' ? 1 : zone === 'mountain' ? 2 : zone === 'beach' ? 3 : zone === 'farm' ? 4 : 0;
        positions[i * 3] = x;
        positions[i * 3 + 1] = h;
        positions[i * 3 + 2] = z;
      }
    }
    // Build non-indexed triangles so flat shading gives crisp low-poly facets.
    const triIndices: number[] = [];
    const triVerts: number[] = [];
    for (let iz = 0; iz < rows; iz++) {
      for (let ix = 0; ix < cols; ix++) {
        const a = iz * nx + ix;
        const b = a + 1;
        const c = a + nx;
        const d = c + 1;
        // alternate diagonal for an organic patchwork
        if ((ix + iz) % 2 === 0) {
          triIndices.push(a, c, b, b, c, d);
        } else {
          triIndices.push(a, c, d, a, d, b);
        }
      }
    }
    for (const vi of triIndices) {
      triVerts.push(vi);
    }
    this.triToVert = triVerts;
    const pos = new Float32Array(triVerts.length * 3);
    for (let k = 0; k < triVerts.length; k++) {
      const v = triVerts[k];
      pos[k * 3] = positions[v * 3];
      pos[k * 3 + 1] = positions[v * 3 + 1];
      pos[k * 3 + 2] = positions[v * 3 + 2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(triVerts.length * 3), 3));
    geo.computeVertexNormals();
    this.colors = geo.getAttribute('color') as THREE.BufferAttribute;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, flatShading: true });
    this.land = new THREE.Mesh(geo, mat);
    this.land.receiveShadow = true;
    this.land.name = 'land';
    this.group.add(this.land);
    this.updateSeason(0);
  }

  private colors!: THREE.BufferAttribute;

  /** Re-tint every triangle according to the current season. */
  updateSeason(season: number): void {
    this.season = clamp(season, 0, 3);
    const attr = this.colors;
    const arr = attr.array as Float32Array;
    const grassCols = SEASON_GRASS[this.season].map((c) => new THREE.Color(c));
    const dirt = new THREE.Color(this.season === 3 ? '#d7cfc1' : '#c9a878');
    const dirtDark = new THREE.Color(this.season === 3 ? '#c8c0b2' : '#b6905f');
    const stone = new THREE.Color(this.season === 3 ? '#cdcecb' : '#bdb3a1');
    const stone2 = new THREE.Color(this.season === 3 ? '#c2c5c3' : '#afa592');
    const sand = new THREE.Color(this.season === 3 ? '#e3e4e0' : '#ecd9a6');
    const sandWet = new THREE.Color(this.season === 3 ? '#c0c9c8' : '#c3ae7f');
    const bed = new THREE.Color('#5e7a78');
    const rock = new THREE.Color(this.season === 3 ? '#a9b0b4' : '#8d8e8a');
    const rockDark = new THREE.Color(this.season === 3 ? '#8e989d' : '#70736f');
    const field = new THREE.Color(this.season === 3 ? '#d9d3c4' : '#c4a974');
    const field2 = new THREE.Color(this.season === 3 ? '#cfc9ba' : '#b89c67');
    const forest = new THREE.Color(this.season === 3 ? '#c3d0cc' : '#5f8c52');
    const c = new THREE.Color();
    const tmp = new THREE.Color();
    const n = this.triToVert.length;
    for (let k = 0; k < n; k++) {
      const v = this.triToVert[k];
      const x = this.vx[v];
      const z = this.vz[v];
      const h = this.vh[v];
      const d = this.vd[v];
      const noise = hash2(Math.floor((x + 400) / 3), Math.floor((z + 400) / 3));
      if (d < -0.2) {
        // Underwater bed, darker the deeper it goes.
        c.copy(bed).multiplyScalar(0.82 + noise * 0.2);
      } else {
        const zone = this.vzone[v];
        c.copy(grassCols[Math.floor(noise * 2.999)]);
        if (zone === 1) c.lerp(forest, 0.45);
        // Farm field patch (bare baked earth ready to be tilled).
        if (this.vfield[v]) {
          tmp.copy(noise > 0.5 ? field : field2);
          c.lerp(tmp, 0.88);
        }
        // Farmhouse yard dirt blend.
        const yd = Math.hypot(x - FARM.house.x + 1, z - FARM.house.z - 2.4);
        if (yd < 7.5) c.lerp(dirt, sstep(7.5, 4.2, yd) * 0.75);
        // Farm → town worn dirt patch around start
        if (Math.hypot(x - FARM.start.x, z - (FARM.start.z + 1.4)) < 4.5) c.lerp(dirt, 0.6);
        // Paths
        const pd = this.vpath[v];
        if (pd < 1.0) {
          const kind = this.vkind[v];
          if (kind === 2) tmp.copy(sand);
          else if (kind === 1) tmp.copy(noise > 0.5 ? stone : stone2);
          else tmp.copy(noise > 0.55 ? dirt : dirtDark);
          c.lerp(tmp, sstep(1.0, -0.25, pd) * 0.95);
        }
        // Plaza cobbles
        if (this.vplaza[v] > 0.5) {
          tmp.copy((Math.floor(x / 2) + Math.floor(z / 2)) % 2 === 0 ? stone : stone2);
          c.lerp(tmp, 0.92);
        }
        // Beach and shore
        if (zone === 3 || (x > 80 && landDistance(x, z) < 6 && d < 7)) {
          tmp.copy(d < 1.0 ? sandWet : sand);
          c.lerp(tmp, sstep(9, 1.5, d) * 0.95);
          if (zone === 3 && d >= 7) c.lerp(tmp, 0.55);
        }
        // Mountain rock at height
        if (h > 1.6) {
          tmp.copy(noise > 0.5 ? rock : rockDark);
          c.lerp(tmp, sstep(1.6, 4.2, h) * 0.88);
        }
        // Shallow shoreline under water tint
        if (d < 0) {
          c.lerp(sandWet, sstep(0, -1.2, d) * 0.85);
        }
      }
      // Slight per-vertex light variation for texture richness
      const lum = 0.93 + hash2(Math.floor(x * 3.1), Math.floor(z * 2.7)) * 0.14;
      c.multiplyScalar(lum);
      arr[k * 3] = c.r;
      arr[k * 3 + 1] = c.g;
      arr[k * 3 + 2] = c.b;
    }
    attr.needsUpdate = true;
  }

  private buildWater(): void {
    const w = WORLD.terrainMaxX - WORLD.terrainMinX + 20;
    const h = WORLD.terrainMaxZ - WORLD.terrainMinZ + 20;
    const geo = new THREE.PlaneGeometry(w, h, 110, 92);
    geo.rotateX(-Math.PI / 2);
    const time = { value: 0 };
    const uniforms = {
      uTime: time,
      uDeep: { value: new THREE.Color('#2e6d84') },
      uShallow: { value: new THREE.Color('#63b3c2') },
      uSky: { value: new THREE.Color('#bfe2f2') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
      uSunColor: { value: new THREE.Color('#fff2cf') },
      uSunI: { value: 1 },
      uFog: { value: new THREE.Color('#cfe4ee') },
      uFogNear: { value: 55 },
      uFogFar: { value: 185 },
      uFlash: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorld;
        varying vec3 vNormal;
        void main() {
          vec3 p = position;
          float w1 = sin((p.x + p.z) * 0.32 + uTime * 1.1) * 0.045;
          float w2 = sin(p.x * 0.21 - p.z * 0.19 + uTime * 0.8) * 0.035;
          float w3 = sin(p.z * 0.55 + uTime * 1.7) * 0.02;
          p.y += w1 + w2 + w3;
          float dx = cos((p.x + p.z) * 0.32 + uTime * 1.1) * 0.32 * 0.045 + cos(p.x * 0.21 - p.z * 0.19 + uTime * 0.8) * 0.21 * 0.035;
          float dz = cos((p.x + p.z) * 0.32 + uTime * 1.1) * 0.32 * 0.045 - cos(p.x * 0.21 - p.z * 0.19 + uTime * 0.8) * 0.19 * 0.035 + cos(p.z * 0.55 + uTime * 1.7) * 0.55 * 0.02;
          vNormal = normalize(vec3(-dx, 1.0, -dz));
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform vec3 uSky;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunI;
        uniform vec3 uFog;
        uniform float uFogNear;
        uniform float uFogFar;
        uniform float uFlash;
        varying vec3 vWorld;
        varying vec3 vNormal;
        void main() {
          vec3 n = normalize(vNormal);
          // fine ripple perturbation in the fragment shader
          float rx = sin(vWorld.x * 1.9 + vWorld.z * 0.6 + uTime * 2.1) * 0.035;
          float rz = cos(vWorld.z * 1.7 - vWorld.x * 0.4 + uTime * 1.6) * 0.035;
          n = normalize(n + vec3(rx, 0.0, rz));
          vec3 v = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
          float depthMix = 0.45 + 0.28 * sin(vWorld.x * 0.17 + vWorld.z * 0.11 + uTime * 0.25);
          vec3 col = mix(uDeep, uShallow, clamp(depthMix, 0.0, 1.0));
          col = mix(col, uSky, clamp(fres * 0.78, 0.0, 0.85));
          vec3 h = normalize(uSunDir + v);
          float spec = pow(max(dot(n, h), 0.0), 90.0) * uSunI;
          float sheen = pow(max(dot(n, h), 0.0), 12.0) * 0.12 * uSunI;
          col += uSunColor * (spec * 1.5 + sheen);
          float spark = smoothstep(0.965, 1.0, sin(vWorld.x * 2.7 + uTime * 1.9) * sin(vWorld.z * 2.3 - uTime * 1.4));
          col += vec3(1.0, 0.97, 0.86) * spark * 0.22 * uSunI;
          col += vec3(0.75, 0.85, 1.0) * uFlash * 0.45;
          float d = length(cameraPosition - vWorld);
          float f = clamp((d - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
          col = mix(col, uFog + vec3(0.2) * uFlash, f);
          gl_FragColor = vec4(col, 0.93);
        }
      `,
    });
    this.water = new THREE.Mesh(geo, mat);
    this.water.position.set((WORLD.terrainMinX + WORLD.terrainMaxX) / 2, WATER_Y, (WORLD.terrainMinZ + WORLD.terrainMaxZ) / 2);
    this.water.renderOrder = 2;
    this.water.name = 'water';
    this.group.add(this.water);
    this.pending = { geo, mat, time, uniforms: uniforms as unknown as Record<string, { value: unknown }> };
  }

  setQuality(quality: 'low' | 'medium' | 'high'): void {
    if (quality === 'low') {
      this.land.receiveShadow = false;
    } else {
      this.land.receiveShadow = true;
    }
  }

  update(dt: number, time: number, opts: {
    deep: THREE.Color; shallow: THREE.Color; sky: THREE.Color; fog: THREE.Color;
    sunDir: THREE.Vector3; sunColor: THREE.Color; sunI: number; fogNear: number; fogFar: number; flash: number;
  }): void {
    const t = this.pending.time;
    t.value = time;
    const u = this.pending.uniforms;
    (u.uDeep.value as THREE.Color).copy(opts.deep);
    (u.uShallow.value as THREE.Color).copy(opts.shallow);
    (u.uSky.value as THREE.Color).copy(opts.sky);
    (u.uFog.value as THREE.Color).copy(opts.fog);
    (u.uSunDir.value as THREE.Vector3).copy(opts.sunDir);
    (u.uSunColor.value as THREE.Color).copy(opts.sunColor);
    u.uSunI.value = opts.sunI;
    u.uFogNear.value = opts.fogNear;
    u.uFogFar.value = opts.fogFar;
    u.uFlash.value = opts.flash;
    void dt;
  }

  dispose(): void {
    this.pending.geo.dispose();
    this.pending.mat.dispose();
    this.land.geometry.dispose();
    (this.land.material as THREE.Material).dispose();
  }
}

// Re-export for convenience when debugging terrain tile alignment.
export const TERRAIN_STEP = STEP;
void TILE;
