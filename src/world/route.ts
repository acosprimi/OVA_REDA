import * as THREE from 'three';
import { labelSprite, setSpriteText, shareGeo, shareMat, disposeTree } from '../engine/kit';

/**
 * Ruta luminosa: cinta holográfica cian sobre el suelo con flechas animadas (textura desplazable),
 * línea central, y marcador de destino (anillo, haz vertical, cono flotante y rótulo).
 * Una sola malla de cinta se reconstruye cuando cambia la ruta; los materiales y la textura son compartidos.
 */
let arrowTex: THREE.CanvasTexture | null = null;
function arrows() {
  if (arrowTex) return arrowTex;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 128;
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, 64, 128);
  c.fillStyle = 'rgba(80,200,195,0.12)';
  c.fillRect(0, 0, 64, 128);
  c.strokeStyle = '#7ff3ee';
  c.lineWidth = 9;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(12, 100); // el vértice apunta hacia +v (sentido de la ruta)
  c.lineTo(32, 66);
  c.lineTo(52, 100);
  c.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.shared = true;
  arrowTex = t;
  return t;
}

let mats: { ribbon: THREE.Material; line: THREE.Material; ring: THREE.Material; beam: THREE.Material; cone: THREE.Material } | null = null;
let geos: { ring: THREE.BufferGeometry; beam: THREE.BufferGeometry; cone: THREE.BufferGeometry } | null = null;
function init() {
  if (mats) return;
  mats = {
    ribbon: shareMat(new THREE.MeshBasicMaterial({ map: arrows(), color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
    line: shareMat(new THREE.MeshBasicMaterial({ color: 0x50c8c3, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })),
    ring: shareMat(new THREE.MeshBasicMaterial({ color: 0x50c8c3, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })),
    beam: shareMat(new THREE.MeshBasicMaterial({ color: 0x50c8c3, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })),
    cone: shareMat(new THREE.MeshBasicMaterial({ color: 0xe8b763 })),
  };
  geos = {
    ring: shareGeo(new THREE.TorusGeometry(1, 0.06, 6, 40).rotateX(Math.PI / 2)),
    beam: shareGeo(new THREE.CylinderGeometry(0.7, 0.9, 1, 16, 1, true).translate(0, 0.5, 0)),
    cone: shareGeo(new THREE.ConeGeometry(0.4, 0.8, 4).rotateX(Math.PI)),
  };
}

function ribbonGeo(pts: THREE.Vector3[], width: number, tile: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l;
    const nz = dx / l;
    if (i) s += pts[i].distanceTo(pts[i - 1]);
    const p = pts[i];
    pos.push(p.x + nx * width * 0.5, p.y, p.z + nz * width * 0.5, p.x - nx * width * 0.5, p.y, p.z - nz * width * 0.5);
    uv.push(0, s / tile, 1, s / tile);
    if (i) {
      const k = i * 2;
      idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Refina una polilínea (cada ~0,8 m) para que el cinta siga el suelo/riel con suavidad. */
export function resample(pts: THREE.Vector3[], step = 0.8): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const n = Math.max(1, Math.ceil(a.distanceTo(b) / step));
    for (let k = 0; k < n; k++) out.push(a.clone().lerp(b, k / n));
  }
  if (pts.length) out.push(pts[pts.length - 1].clone());
  return out;
}

export class RouteVisual {
  group = new THREE.Group();
  private ribbon: THREE.Mesh | null = null;
  private line: THREE.Mesh | null = null;
  private marker = new THREE.Group();
  private ring: THREE.Mesh;
  private beam: THREE.Mesh;
  private cone: THREE.Mesh;
  private label: THREE.Sprite;
  private labelText = '';
  private pulse = 0;
  animate = true;
  width = 0.9;
  constructor() {
    init();
    this.ring = new THREE.Mesh(geos!.ring, mats!.ring);
    this.beam = new THREE.Mesh(geos!.beam, mats!.beam);
    this.cone = new THREE.Mesh(geos!.cone, mats!.cone);
    this.label = labelSprite('Destino', 4.2, undefined, 512, 96);
    this.marker.add(this.ring, this.beam, this.cone, this.label);
    this.marker.visible = false;
    this.group.add(this.marker);
    this.group.visible = false;
    this.group.renderOrder = 5;
  }
  setPath(pts: THREE.Vector3[] | null, tile = 1.6) {
    this.clearRibbon();
    if (!pts || pts.length < 2) return;
    const r = resample(pts);
    this.ribbon = new THREE.Mesh(ribbonGeo(r, this.width, tile), mats!.ribbon);
    this.line = new THREE.Mesh(ribbonGeo(r, 0.1, 1), mats!.line);
    this.ribbon.frustumCulled = this.line.frustumCulled = false;
    this.ribbon.renderOrder = 4;
    this.line.renderOrder = 5;
    this.group.add(this.ribbon, this.line);
  }
  private clearRibbon() {
    for (const m of [this.ribbon, this.line]) {
      if (m) {
        m.geometry.dispose();
        m.removeFromParent();
      }
    }
    this.ribbon = this.line = null;
  }
  setMarker(pos: THREE.Vector3 | null, label = '', height = 5) {
    this.marker.visible = !!pos;
    if (!pos) return;
    this.marker.position.copy(pos);
    this.beam.scale.set(1, height, 1);
    this.cone.position.y = height + 0.9;
    this.label.position.y = height + 2.0;
    if (label !== this.labelText) {
      this.labelText = label;
      setSpriteText(this.label, label.length > 26 ? label.slice(0, 25) + '…' : label, undefined, 512, 96);
    }
  }
  /** destello al pedir de nuevo el camino */
  flash() {
    this.pulse = 1.2;
  }
  setVisible(v: boolean) {
    this.group.visible = v;
  }
  get hasPath() {
    return !!this.ribbon;
  }
  update(dt: number, t: number) {
    if (!this.group.visible) return;
    const tex = arrows();
    if (this.animate) tex.offset.y -= dt * 0.9;
    this.pulse = Math.max(0, this.pulse - dt);
    const k = 1 + (this.animate ? Math.sin(t * 3) * 0.08 : 0) + this.pulse * 0.5;
    this.ring.scale.set(1.3 * k, 1, 1.3 * k);
    this.cone.rotation.y = t * 1.6;
    this.cone.position.y += this.animate ? Math.sin(t * 3) * 0.003 : 0;
    (mats!.line as THREE.MeshBasicMaterial).opacity = 0.65 + this.pulse * 0.3 + (this.animate ? Math.sin(t * 4) * 0.1 : 0);
  }
  dispose() {
    this.clearRibbon();
    disposeTree(this.group);
  }
}
