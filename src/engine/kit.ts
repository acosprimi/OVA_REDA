import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Kit: constructor de geometrías procedurales con color por vértice.
 * Combina primitivas en una sola BufferGeometry (menos draw calls).
 */
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _c = new THREE.Color();

export type Col = number | string;

export class Kit {
  parts: THREE.BufferGeometry[] = [];

  add(g: THREE.BufferGeometry, color: Col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, jit = 0.04) {
    if (g.index === null) g = g; // noop; todas las primitivas usadas son indexadas
    g.deleteAttribute('uv');
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(_m);
    _c.set(color as THREE.ColorRepresentation);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    const k = 1 + (Math.random() * 2 - 1) * jit;
    for (let i = 0; i < n; i++) {
      arr[i * 3] = Math.min(1, _c.r * k);
      arr[i * 3 + 1] = Math.min(1, _c.g * k);
      arr[i * 3 + 2] = Math.min(1, _c.b * k);
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.parts.push(g);
    return this;
  }
  box(w: number, h: number, d: number, color: Col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  }
  cyl(rt: number, rb: number, h: number, color: Col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 8) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, rx, ry, rz);
  }
  cone(r: number, h: number, color: Col, x = 0, y = 0, z = 0, seg = 8, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.ConeGeometry(r, h, seg), color, x, y, z, rx, ry, rz);
  }
  sphere(r: number, color: Col, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 8) {
    return this.add(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), color, x, y, z, 0, 0, 0, sx, sy, sz);
  }
  torus(r: number, t: number, color: Col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 12) {
    return this.add(new THREE.TorusGeometry(r, t, 6, seg), color, x, y, z, rx, ry, rz);
  }
  build(): THREE.BufferGeometry {
    if (!this.parts.length) return new THREE.BufferGeometry();
    const g = mergeGeometries(this.parts, false)!;
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/* ------------------------------ Materiales compartidos ------------------------------ */
const cache = new Map<string, THREE.Material>();
const sharedMats = new Set<THREE.Material>();
const sharedGeos = new Set<THREE.BufferGeometry>();

function reg<T extends THREE.Material>(key: string, make: () => T): T {
  let m = cache.get(key);
  if (!m) {
    m = make();
    cache.set(key, m);
    sharedMats.add(m);
  }
  return m as T;
}
export const mats = {
  solid: () => reg('solid', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05, flatShading: true })),
  metal: () => reg('metal', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.12, flatShading: true })),
  glass: () => reg('glass', () => new THREE.MeshPhysicalMaterial({ color: 0x9fe8e4, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false })),
  glow: (color: number) => reg('glow' + color, () => new THREE.MeshBasicMaterial({ color })),
  glowSoft: (color: number, op = 0.6) => reg('glowSoft' + color + op, () => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })),
  water: (color: number) => reg('water' + color, () => new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.78, roughness: 0.15, metalness: 0.2 })),
  leaf: () => reg('leaf', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, side: THREE.DoubleSide })),
};

export function shareGeo(g: THREE.BufferGeometry) {
  sharedGeos.add(g);
  return g;
}
export function shareMat<T extends THREE.Material>(m: T) {
  sharedMats.add(m);
  return m;
}

/** Libera geometrías y materiales NO compartidos de un grupo. */
export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry && !sharedGeos.has(mesh.geometry)) mesh.geometry.dispose();
    const mm = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (mm) {
      (Array.isArray(mm) ? mm : [mm]).forEach((m) => {
        if (!sharedMats.has(m)) {
          const mapped = (m as THREE.MeshBasicMaterial).map;
          if (mapped && !(mapped.userData as { shared?: boolean }).shared) mapped.dispose();
          m.dispose();
        }
      });
    }
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  });
  root.removeFromParent();
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** Textura de texto reutilizable (etiquetas 3D). */
const labelCache = new Map<string, THREE.CanvasTexture>();
export function labelTexture(text: string, color = '#F3EEE0', w = 256, h = 96, bg = 'rgba(18,45,48,0.72)'): THREE.CanvasTexture {
  const key = text + color + w + bg;
  let t = labelCache.get(key);
  if (t) return t;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(4, 4, w - 8, h - 8, 14);
  ctx.fill();
  ctx.strokeStyle = '#50C8C3';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = `bold ${Math.floor(h * 0.5)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 2);
  t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.shared = true;
  labelCache.set(key, t);
  return t;
}
export function labelSprite(text: string, scale = 2, color?: string, w = 256, h = 96) {
  const m = new THREE.SpriteMaterial({ map: labelTexture(text, color, w, h), transparent: true, depthWrite: false });
  const s = new THREE.Sprite(m);
  s.scale.set(scale, (scale * h) / w, 1);
  return s;
}
export function setSpriteText(s: THREE.Sprite, text: string, color?: string, w = 256, h = 96) {
  (s.material as THREE.SpriteMaterial).map = labelTexture(text, color, w, h);
  s.material.needsUpdate = true;
}

export const smooth = (t: number) => t * t * (3 - 2 * t);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
export const angleDiff = (a: number, b: number) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
