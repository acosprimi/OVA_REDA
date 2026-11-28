import * as THREE from 'three';
import { labelSprite, shareGeo, shareMat, disposeTree } from '../engine/kit';
import { RAIL, evalQ, polylineHeight, railXY, slopeAt, type Pt, type Quad } from '../data/functions';
import { Track } from './track';
import type { RideBuild, RideSource } from './circuit';

/**
 * V4 · Riel de función (Estación 7). Se dibuja a partir de puntos (día, altura en m) ya EVALUADOS directamente de la función
 * (o de los registros, en el riel de datos por tramos). Misma escala horizontal (9 u/día) y vertical (6 u/m) que el circuito de datos.
 *
 *  · railKind 'model' → violeta, curva continua, marcas de día finas (riel de MODELO).
 *  · railKind 'data'  → ámbar, segmentos rectos y nodos esféricos (riel de DATOS).
 *
 * La geometría solo se reescribe con `setCurve`, que la estación NO llama mientras la vagoneta está sobre el riel.
 */
const CAP = 160;
let shared: { box: THREE.BufferGeometry; tie: THREE.BufferGeometry; sph: THREE.BufferGeometry; dataMat: THREE.MeshStandardMaterial; modelMat: THREE.MeshStandardMaterial; tieMat: THREE.MeshStandardMaterial; errUp: THREE.MeshBasicMaterial; errDn: THREE.MeshBasicMaterial; secant: THREE.MeshBasicMaterial; tangent: THREE.MeshBasicMaterial; dataNode: THREE.MeshStandardMaterial; modelNode: THREE.MeshStandardMaterial } | null = null;
function init() {
  if (shared) return;
  shared = {
    box: shareGeo(new THREE.BoxGeometry(1, 1, 1)),
    tie: shareGeo(new THREE.BoxGeometry(0.1, 0.1, 1.9)),
    sph: shareGeo(new THREE.SphereGeometry(0.5, 14, 10)),
    dataMat: shareMat(new THREE.MeshStandardMaterial({ color: 0xe8b763, emissive: 0xe8b763, emissiveIntensity: 0.45, metalness: 0.15, roughness: 0.4 })),
    modelMat: shareMat(new THREE.MeshStandardMaterial({ color: 0xb48cff, emissive: 0x8a5cff, emissiveIntensity: 0.6, metalness: 0.2, roughness: 0.35 })),
    tieMat: shareMat(new THREE.MeshStandardMaterial({ color: 0x3b2f4a, roughness: 0.7 })),
    errUp: shareMat(new THREE.MeshBasicMaterial({ color: 0xff9a6a, transparent: true, opacity: 0.85 })),
    errDn: shareMat(new THREE.MeshBasicMaterial({ color: 0x50c8c3, transparent: true, opacity: 0.85 })),
    secant: shareMat(new THREE.MeshBasicMaterial({ color: 0xff7a4a })),
    tangent: shareMat(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    dataNode: shareMat(new THREE.MeshStandardMaterial({ color: 0xe8b763, emissive: 0xe8b763, emissiveIntensity: 0.7 })),
    modelNode: shareMat(new THREE.MeshStandardMaterial({ color: 0xd9c4ff, emissive: 0x8a5cff, emissiveIntensity: 0.8 })),
  };
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _z = new THREE.Vector3(0, 0, 1);
function place(im: THREE.InstancedMesh, i: number, ax: number, ay: number, bx: number, by: number, z: number, thick: number) {
  const len = Math.hypot(bx - ax, by - ay);
  _q.setFromAxisAngle(_z, Math.atan2(by - ay, bx - ax));
  _s.set(Math.max(1e-4, len), thick, thick);
  _p.set((ax + bx) / 2, (ay + by) / 2, z);
  im.setMatrixAt(i, _m.compose(_p, _q, _s));
}

export class FnRail implements RideSource {
  group = new THREE.Group();
  railKind: 'data' | 'model' = 'model';
  private pts: Pt[] = [];
  private railL: THREE.InstancedMesh;
  private railR: THREE.InstancedMesh;
  private ties: THREE.InstancedMesh;
  private ticks: THREE.Mesh[] = [];
  private labels: THREE.Sprite[] = [];
  private dataNodes: THREE.Mesh[] = [];
  private errBars: THREE.Mesh[] = [];
  private overlay: THREE.InstancedMesh;
  private markA: THREE.Mesh;
  private markB: THREE.Mesh;
  private dataCm: readonly number[] | null = null;
  private model: Quad | null = null;
  private tanX: number | null = null;
  private a: number | null = null;
  private b: number | null = null;
  private dirty = true;

  constructor() {
    init();
    const S = shared!;
    this.railL = new THREE.InstancedMesh(S.box, S.modelMat, CAP);
    this.railR = new THREE.InstancedMesh(S.box, S.modelMat, CAP);
    this.ties = new THREE.InstancedMesh(S.tie, S.tieMat, CAP);
    this.overlay = new THREE.InstancedMesh(S.box, S.secant, 2);
    this.overlay.count = 0;
    for (const im of [this.railL, this.railR, this.ties, this.overlay]) { im.frustumCulled = false; im.count = 0; }
    this.group.add(this.railL, this.railR, this.ties, this.overlay);
    for (let i = 0; i < 7; i++) {
      const t = new THREE.Mesh(S.sph, S.modelNode);
      t.scale.setScalar(0.45);
      const l = labelSprite(`${i}`, 2.4, undefined, 128, 64);
      this.ticks.push(t); this.labels.push(l);
      this.group.add(t, l);
      const d = new THREE.Mesh(S.sph, S.dataNode);
      d.scale.setScalar(0.75);
      d.visible = false;
      this.dataNodes.push(d);
      this.group.add(d);
      const e = new THREE.Mesh(S.box, S.errUp);
      e.visible = false;
      this.errBars.push(e);
      this.group.add(e);
    }
    this.markA = new THREE.Mesh(S.sph, shareMat(new THREE.MeshBasicMaterial({ color: 0xe8b763 })));
    this.markB = new THREE.Mesh(S.sph, shareMat(new THREE.MeshBasicMaterial({ color: 0x9fe8e4 })));
    for (const m of [this.markA, this.markB]) { m.scale.setScalar(0.9); m.visible = false; this.group.add(m); }
  }

  /** Fija la curva (puntos ya evaluados). NO llamar mientras la vagoneta circula por este riel. */
  setCurve(pts: readonly Pt[], kind: 'data' | 'model', q: Quad | null = null) {
    const S = shared!;
    this.pts = pts.slice(0, CAP + 1).map((p) => ({ ...p }));
    this.railKind = kind;
    this.model = q;
    const mat = kind === 'data' ? S.dataMat : S.modelMat;
    this.railL.material = mat;
    this.railR.material = mat;
    const n = this.pts.length - 1;
    this.railL.count = this.railR.count = Math.max(0, n);
    this.ties.count = 0;
    const stepTie = n > 40 ? 2 : 1;
    let tc = 0;
    for (let i = 0; i < n; i++) {
      const A = railXY(this.pts[i].x, this.pts[i].y);
      const B = railXY(this.pts[i + 1].x, this.pts[i + 1].y);
      place(this.railL, i, A.x, A.y, B.x, B.y, 0.62, 0.16);
      place(this.railR, i, A.x, A.y, B.x, B.y, -0.62, 0.16);
      if (i % stepTie === 0) {
        _q.setFromAxisAngle(_z, Math.atan2(B.y - A.y, B.x - A.x));
        _p.set(A.x, A.y - 0.24, 0);
        this.ties.setMatrixAt(tc++, _m.compose(_p, _q, _s.set(1, 1, 1)));
      }
    }
    this.ties.count = tc;
    for (const im of [this.railL, this.railR, this.ties]) im.instanceMatrix.needsUpdate = true;
    this.dirty = true;
    this.layoutMarks();
  }
  setData(cm: readonly number[] | null) { this.dataCm = cm; this.dirty = true; this.layoutMarks(); }
  setMarks(a: number | null, b: number | null) { this.a = a; this.b = b; this.layoutMarks(); }
  setTangent(x: number | null) { this.tanX = x; this.layoutMarks(); }

  private hOf(x: number): number {
    if (this.model) return evalQ(this.model, x);
    return polylineHeight(this.pts, x);
  }
  private layoutMarks() {
    const S = shared!;
    for (let i = 0; i < 7; i++) {
      const h = this.pts.length ? this.hOf(i) : 2.4;
      const P = railXY(i, h);
      this.ticks[i].position.set(P.x, P.y, 0);
      this.ticks[i].visible = this.pts.length > 0;
      this.labels[i].position.set(P.x, P.y + 1.7, 0);
      const cm = this.dataCm?.[i];
      const d = this.dataNodes[i];
      const e = this.errBars[i];
      if (cm !== undefined && this.dataCm) {
        const D = railXY(i, cm / 100);
        d.position.set(D.x, D.y, 0);
        d.visible = true;
        const dy = P.y - D.y;
        e.visible = this.railKind === 'model' && Math.abs(dy) > 1e-3;
        e.material = dy > 0 ? S.errUp : S.errDn;
        e.scale.set(0.18, Math.max(1e-3, Math.abs(dy)), 0.18);
        e.position.set(P.x, (P.y + D.y) / 2, 0.3);
      } else { d.visible = false; e.visible = false; }
    }
    const mk = (m: THREE.Mesh, x: number | null) => {
      if (x === null || !this.pts.length) { m.visible = false; return; }
      const P = railXY(x, this.hOf(x)); m.position.set(P.x, P.y + 0.9, 0); m.visible = true;
    };
    mk(this.markA, this.a); mk(this.markB, this.b);
    // secante (tasa media A→B) y tangente (pendiente instantánea) sobre el riel de modelo
    let n = 0;
    if (this.a !== null && this.b !== null && this.a !== this.b && this.pts.length) {
      const A = railXY(this.a, this.hOf(this.a)); const B = railXY(this.b, this.hOf(this.b));
      place(this.overlay, n++, A.x, A.y + 0.9, B.x, B.y + 0.9, 1.1, 0.12);
    }
    this.overlay.count = n;
    this.overlay.instanceMatrix.needsUpdate = true;
    void slopeAt; void RAIL;
  }

  /** Posición mundial de un punto (día, altura). */
  world(day: number, h: number, out = new THREE.Vector3()): THREE.Vector3 {
    const P = railXY(day, h);
    this.group.updateWorldMatrix(true, false);
    return this.group.localToWorld(out.set(P.x, P.y, 0));
  }

  toRide(lead = 7): RideBuild {
    this.group.updateWorldMatrix(true, true);
    const loc = this.pts.map((p) => railXY(p.x, p.y));
    const first = loc[0] ?? { x: 0, y: 0 };
    const last = loc[loc.length - 1] ?? { x: 0, y: 0 };
    const pts: THREE.Vector3[] = [];
    for (let x = -lead; x < 0; x += 0.5) pts.push(this.group.localToWorld(new THREE.Vector3(first.x + x, first.y, 0)));
    const nLead = pts.length;
    for (const p of loc) pts.push(this.group.localToWorld(new THREE.Vector3(p.x, p.y, 0)));
    for (let x = 0.5; x <= lead; x += 0.5) pts.push(this.group.localToWorld(new THREE.Vector3(last.x + x, last.y, 0)));
    const track = new Track(pts);
    const dayS = Array.from({ length: 7 }, (_, i) => {
      let best = 0;
      let bd = Infinity;
      this.pts.forEach((p, k) => { const d = Math.abs(p.x - i); if (d < bd) { bd = d; best = k; } });
      return track.cum[nLead + best];
    });
    return { track, dayS };
  }

  update(_dt: number, t: number) {
    const k = 0.9 + 0.1 * Math.sin(t * 4);
    this.markA.scale.setScalar(0.9 * k);
    this.markB.scale.setScalar(0.9 * k);
  }
  dispose() { disposeTree(this.group); }
}
