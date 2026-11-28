import * as THREE from 'three';
import { RIVER_HW, ST_ALL as ST, WATER_Y, WORLD, riverZ, trackLine, DECK } from './layout';
import { smooth, clamp } from '../engine/kit';
import type { QualityCfg } from '../core/config';

/** Altura del terreno (función analítica compartida por terreno, vegetación, cámara y pilotes). */
export function terrainHeight(x: number, z: number): number {
  let h = 0.9 + 0.7 * Math.sin(x / 41 + 1) * Math.cos(z / 33) + 0.4 * Math.sin(x / 13 + z / 17) + 0.25 * Math.sin(z / 7 - x / 11);
  // sabana ondulada al sur (lejos del río)
  const far = clamp((z - 50) / 60, 0, 1);
  h += smooth(far) * (5 + 4 * Math.sin(x / 70) * Math.cos(z / 55 + 1));
  // cauce
  const d = Math.abs(z - riverZ(x));
  const bank = 1 - smooth(clamp((d - RIVER_HW) / 11, 0, 1));
  const bed = 1 - smooth(clamp((d - RIVER_HW * 0.55) / (RIVER_HW * 0.5), 0, 1));
  h = h * (1 - bank) + (0.5 + 0.2 * bank) * bank;
  h = h * (1 - bed) + -1.7 * bed;
  if (d > RIVER_HW + 11) h = Math.max(h, 0.35);
  // explanadas de estaciones
  for (const s of ST) {
    const dx = Math.max(0, Math.abs(x - s.cx) - 28);
    const dz = Math.max(0, Math.abs(z - (s.cz + 14)) - 20);
    const dd = Math.hypot(dx, dz);
    const w = 1 - smooth(clamp(dd / 55, 0, 1));
    h = h * (1 - w) + (s.y - 0.9) * w;
  }
  // corte para la vía
  const tl = trackLine(x);
  const dz = Math.abs(z - tl.z);
  const cut = 1 - smooth(clamp((dz - 4) / 9, 0, 1));
  const limit = tl.y - 1.1;
  if (h > limit) h = h * (1 - cut) + limit * cut;
  return h;
}

export interface TerrainBuild {
  mesh: THREE.Mesh;
  dispose(): void;
}

export function buildTerrain(q: QualityCfg): TerrainBuild {
  const w = WORLD.maxX - WORLD.minX;
  const d = WORLD.maxZ - WORLD.minZ;
  const step = 5 / q.terrainDensity;
  const nx = Math.round(w / step);
  const nz = Math.round(d / step);
  const g = new THREE.PlaneGeometry(w, d, nx, nz);
  g.rotateX(-Math.PI / 2);
  g.translate((WORLD.minX + WORLD.maxX) / 2, 0, (WORLD.minZ + WORLD.maxZ) / 2);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const grass = new THREE.Color(0x537b46);
  const dry = new THREE.Color(0x8a9a52);
  const dark = new THREE.Color(0x2f5a3a);
  const sand = new THREE.Color(0xd8c690);
  const mud = new THREE.Color(0x6b5a3e);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    const dr = Math.abs(z - riverZ(x));
    const n = 0.5 + 0.5 * Math.sin(x / 9 + Math.cos(z / 7) * 2);
    c.copy(grass).lerp(dry, clamp(n * 0.6 + (h > 4 ? 0.3 : 0) - 0.15, 0, 1)).lerp(dark, clamp(0.35 - n * 0.3, 0, 0.35));
    if (dr < RIVER_HW + 5) c.lerp(sand, 1 - smooth(clamp((dr - RIVER_HW + 1) / 6, 0, 1)));
    if (dr < RIVER_HW - 3) c.lerp(mud, 0.8);
    // cubierta de plataforma: tierra compactada
    for (const s of ST) {
      if (Math.abs(x - s.cx) < 30 && z > s.cz - 3 && z < s.cz + DECK.z1 + 4) c.lerp(mud, 0.35);
    }
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: q.id === 'light' }));
  m.receiveShadow = q.shadows;
  return {
    mesh: m,
    dispose() {
      g.dispose();
      (m.material as THREE.Material).dispose();
      m.removeFromParent();
    },
  };
}

/* --------------------------------- Río --------------------------------- */
export interface RiverBuild {
  mesh: THREE.Mesh;
  update(t: number): void;
  dispose(): void;
}
export function buildRiver(q: QualityCfg): RiverBuild {
  const xs: number[] = [];
  for (let x = WORLD.minX; x <= WORLD.maxX; x += q.id === 'high' ? 4 : 10) xs.push(x);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let acc = 0;
  xs.forEach((x, i) => {
    const z = riverZ(x);
    const dz = riverZ(x + 1) - riverZ(x - 1);
    const len = Math.hypot(2, dz);
    const nxv = -dz / len; // normal en XZ
    const nzv = 2 / len;
    const wid = RIVER_HW + 1.5;
    pos.push(x - nxv * wid, WATER_Y, z - nzv * wid, x + nxv * wid, WATER_Y, z + nzv * wid);
    if (i > 0) acc += Math.hypot(x - xs[i - 1], z - riverZ(xs[i - 1]));
    uv.push(acc / 12, 0, acc / 12, 1);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 }, uDetail: { value: q.waterDetail }, uDeep: { value: new THREE.Color(0x14595c) }, uShallow: { value: new THREE.Color(0x50c8c3) }, uSun: { value: new THREE.Color(0xffe2a8) } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform float uDetail;
      void main(){ vUv=uv; vec3 p=position; p.y += uDetail*0.07*sin(p.x*0.6+uTime*1.6)*cos(p.z*0.5+uTime*1.2); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform float uDetail; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSun;
      void main(){
        float edge = abs(vUv.y-0.5)*2.0;
        float s1 = sin(vUv.x*6.0 - uTime*0.9 + sin(vUv.y*9.0+uTime*0.5)*1.5);
        float s2 = sin(vUv.x*13.0 - uTime*1.4 + vUv.y*17.0);
        float streak = smoothstep(0.82,1.0,s1*0.5+0.5) * 0.35 + uDetail*smoothstep(0.88,1.0,s2*0.5+0.5)*0.3;
        vec3 col = mix(uDeep, uShallow, smoothstep(0.0,1.0,edge*0.8) * 0.55 + 0.1);
        col += uSun*streak;
        float a = mix(0.9, 0.55, smoothstep(0.7,1.0,edge));
        gl_FragColor = vec4(col, a);
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 1;
  return {
    mesh: m,
    update(t) {
      mat.uniforms.uTime.value = t;
    },
    dispose() {
      g.dispose();
      mat.dispose();
      m.removeFromParent();
    },
  };
}

/* --------------------------------- Cielo --------------------------------- */
export function buildSky(): THREE.Mesh {
  const g = new THREE.SphereGeometry(1, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {},
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = normalize(vP).y;
        vec3 horizon = vec3(0.96,0.84,0.62);
        vec3 mid = vec3(0.55,0.80,0.84);
        vec3 top = vec3(0.16,0.45,0.58);
        vec3 c = mix(horizon, mid, smoothstep(0.0,0.25,h));
        c = mix(c, top, smoothstep(0.2,0.9,h));
        c = mix(vec3(0.62,0.72,0.62), c, smoothstep(-0.25,0.02,h));
        vec3 sunDir = normalize(vec3(-0.5,0.38,0.35));
        float s = max(0.,dot(normalize(vP),sunDir));
        c += vec3(1.0,0.78,0.45)*pow(s,24.)*0.55 + vec3(1.0,0.9,0.7)*pow(s,400.)*1.4;
        gl_FragColor = vec4(c,1.);
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}
