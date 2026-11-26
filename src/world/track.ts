import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo } from '../engine/kit';
import { CIRCUIT, ST, WAYPOINTS_A, WAYPOINTS_B, circuitY } from './layout';
import { terrainHeight } from './terrain';
import { OFFICIAL_CM } from '../data/riverData';

/** Trayectoria calculada como polilínea densa con longitud de arco acumulada. */
export class Track {
  pts: THREE.Vector3[];
  cum: number[] = [0];
  length: number;
  constructor(pts: THREE.Vector3[]) {
    this.pts = pts;
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    this.length = this.cum[this.cum.length - 1];
  }
  private idx(s: number): number {
    let lo = 0;
    let hi = this.cum.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (this.cum[m] <= s) lo = m;
      else hi = m;
    }
    return lo;
  }
  at(s: number, out = new THREE.Vector3()): THREE.Vector3 {
    s = Math.min(this.length, Math.max(0, s));
    const i = this.idx(s);
    const a = this.pts[i];
    const b = this.pts[Math.min(i + 1, this.pts.length - 1)];
    const seg = this.cum[i + 1] - this.cum[i] || 1;
    return out.lerpVectors(a, b, (s - this.cum[i]) / seg);
  }
  private _a = new THREE.Vector3();
  private _b = new THREE.Vector3();
  /** Dirección suavizada (evita saltos bruscos de inclinación en los vértices de datos). */
  dirAt(s: number, out = new THREE.Vector3(), win = 1.6): THREE.Vector3 {
    this.at(s - win, this._a);
    this.at(s + win, this._b);
    return out.subVectors(this._b, this._a).normalize();
  }
  closestS(x: number, z: number): number {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < this.pts.length; i++) {
      const d = (this.pts[i].x - x) ** 2 + (this.pts[i].z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return this.cum[best];
  }
}

function sampleCR(wps: [number, number, number][]): THREE.Vector3[] {
  const c = new THREE.CatmullRomCurve3(wps.map((p) => new THREE.Vector3(p[0], p[2], p[1])), false, 'centripetal');
  return c.getSpacedPoints(Math.ceil(c.getLength()));
}

export interface MainTrack {
  track: Track;
  stops: number[]; // s de cada estación (parada)
  dayS: number[]; // s de cada día del circuito
  dataRange: [number, number];
  dataIdx: [number, number]; // índices en pts
}

/** Construye la vía principal. El tramo de datos es lineal por tramos (sin interpolaciones que inventen extremos). */
export function buildMainTrack(): MainTrack {
  const A = sampleCR(WAYPOINTS_A);
  const data: THREE.Vector3[] = [];
  const nSub = CIRCUIT.spacing;
  for (let i = 0; i < 7; i++) {
    const p = new THREE.Vector3(CIRCUIT.x0 + i * CIRCUIT.spacing, circuitY(OFFICIAL_CM[i]), CIRCUIT.z);
    if (i === 0) data.push(p);
    else {
      const q = data[data.length - 1];
      for (let k = 1; k <= nSub; k++) data.push(new THREE.Vector3().lerpVectors(q, p, k / nSub));
    }
  }
  const B = sampleCR(WAYPOINTS_B);
  const pts = [...A, ...data, ...B];
  const track = new Track(pts);
  const dataStart = A.length;
  const dataEnd = A.length + data.length - 1;
  const stops = ST.map((s) => track.closestS(s.cx, s.cz));
  const dayS = Array.from({ length: 7 }, (_, i) => track.cum[dataStart + i * nSub]);
  return { track, stops, dayS, dataRange: [track.cum[dataStart], track.cum[dataEnd]], dataIdx: [dataStart, dataEnd] };
}

/* ------------------------------ Geometrías de vía ------------------------------ */
function sweep(points: THREE.Vector3[], side: number, w: number, h: number, color: number, yOff = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color(color);
  const t = new THREE.Vector3();
  const n = new THREE.Vector3();
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    t.subVectors(b, a).normalize();
    n.set(-t.z, 0, t.x).normalize();
    const cx = p.x + n.x * side;
    const cz = p.z + n.z * side;
    const top = p.y + yOff;
    const corners: [number, number][] = [[-w, 0], [w, 0], [w, -h], [-w, -h]];
    for (const [dx, dy] of corners) {
      pos.push(cx + n.x * dx, top + dy, cz + n.z * dx);
      col.push(c.r, c.g, c.b);
    }
    if (i > 0) {
      const o = (i - 1) * 4;
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4;
        idx.push(o + k, o + 4 + k, o + k2, o + k2, o + 4 + k, o + 4 + k2);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function beam(k: Kit, a: THREE.Vector3, b: THREE.Vector3, th: number, color: number) {
  const len = a.distanceTo(b);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  k.add(new THREE.BoxGeometry(th, th, len), color, mid.x, mid.y, mid.z, e.x, e.y, e.z);
}

export interface TrackVisual {
  group: THREE.Group;
  dispose(): void;
}

/** Rieles decorativos (acero + cian) con traviesas y soportes instanciados. No incluye el tramo de datos. */
export function buildTrackVisual(mt: MainTrack, shadows: boolean): THREE.Group {
  const group = new THREE.Group();
  const pts = mt.track.pts;
  const [d0, d1] = mt.dataIdx;
  const segs = [pts.slice(0, d0 + 1), pts.slice(d1)];
  const railK: THREE.BufferGeometry[] = [];
  for (const s of segs) {
    const step = s.filter((_, i) => i % 2 === 0);
    railK.push(sweep(step, 0.6, 0.06, 0.14, 0x9aa5a8), sweep(step, -0.6, 0.06, 0.14, 0x9aa5a8), sweep(step, 0, 0.24, 0.1, 0x1b2a2e, -0.14));
  }
  const rails = mesh(shareGeo(mergeSimple(railK)), mats.metal(), shadows, true);
  group.add(rails);

  // Traviesas (instanciadas)
  const sleeperGeo = shareGeo(new Kit().box(2.0, 0.1, 0.3, 0x5a4330).box(0.18, 0.04, 0.34, 0x50c8c3, 0.9, 0.07, 0).box(0.18, 0.04, 0.34, 0x50c8c3, -0.9, 0.07, 0).build());
  const sl: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4();
  const t = new THREE.Vector3();
  const sc = new THREE.Vector3(1, 1, 1);
  for (let s = 0; s < mt.track.length; s += 1.3) {
    if (s > mt.dataRange[0] - 0.5 && s < mt.dataRange[1] + 0.5) continue;
    const p = mt.track.at(s);
    mt.track.dirAt(s, t, 0.8);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), t, new THREE.Vector3(0, 1, 0)));
    m.compose(new THREE.Vector3(p.x, p.y - 0.22, p.z), q, sc);
    sl.push(m.clone());
  }
  const sleepers = new THREE.InstancedMesh(sleeperGeo, mats.solid(), sl.length);
  sl.forEach((mm, i) => sleepers.setMatrixAt(i, mm));
  sleepers.receiveShadow = true;
  group.add(sleepers);

  // Soportes (pilotes) donde la vía está elevada
  const pylonGeo = shareGeo(new Kit().cyl(0.28, 0.4, 1, 0x4a5a5c, 0, 0.5, 0, 0, 0, 0, 8).build());
  const capGeo = shareGeo(new Kit().box(2.3, 0.28, 0.6, 0x2a4f52, 0, 0, 0).box(2.3, 0.05, 0.62, 0x50c8c3, 0, 0.14, 0).build());
  const pyl: { x: number; z: number; y: number; g: number; yaw: number }[] = [];
  for (let s = 6; s < mt.track.length; s += 9) {
    const p = mt.track.at(s);
    const g = terrainHeight(p.x, p.z);
    if (p.y - g > 1.7) {
      mt.track.dirAt(s, t, 0.8);
      pyl.push({ x: p.x, z: p.z, y: p.y - 0.32, g: g - 0.6, yaw: Math.atan2(t.x, t.z) });
    }
  }
  const pylons = new THREE.InstancedMesh(pylonGeo, mats.solid(), pyl.length);
  const caps = new THREE.InstancedMesh(capGeo, mats.metal(), pyl.length);
  pyl.forEach((p, i) => {
    m.compose(new THREE.Vector3(p.x, p.g, p.z), new THREE.Quaternion(), new THREE.Vector3(1, p.y - p.g, 1));
    pylons.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw), sc);
    caps.setMatrixAt(i, m);
  });
  pylons.castShadow = shadows;
  caps.castShadow = shadows;
  group.add(pylons, caps);

  // Puente ferroviario sobre el río (cerchas)
  const bk = new Kit();
  const bp: THREE.Vector3[] = [];
  for (let s = 0; s < mt.track.length; s += 4) {
    const p = mt.track.at(s);
    if (p.x > 498 && p.x < 550) bp.push(p);
  }
  bp.forEach((p, i) => {
    for (const side of [1.15, -1.15]) {
      bk.box(0.14, 1.9, 0.14, 0x2a4f52, p.x, p.y + 0.7, p.z + side);
      if (i > 0) {
        const q = bp[i - 1];
        const a = new THREE.Vector3(q.x, q.y + 1.65, q.z + side);
        const b = new THREE.Vector3(p.x, p.y + 1.65, p.z + side);
        beam(bk, a, b, 0.14, 0xe8b763);
        beam(bk, new THREE.Vector3(q.x, q.y - 0.1, q.z + side), new THREE.Vector3(p.x, p.y - 0.1, p.z + side), 0.16, 0x2a4f52);
        beam(bk, new THREE.Vector3(q.x, q.y - 0.1, q.z + side), new THREE.Vector3(p.x, p.y + 1.65, p.z + side), 0.08, 0x9aa5a8);
      }
    }
    if (i % 2 === 0) bk.box(0.12, 0.12, 2.5, 0x2a4f52, p.x, p.y + 1.65, p.z);
  });
  if (bp.length) group.add(mesh(bk.build(), mats.metal(), shadows, true));
  return group;
}

function mergeSimple(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let nv = 0;
  let ni = 0;
  gs.forEach((g) => {
    nv += g.attributes.position.count;
    ni += g.index!.count;
  });
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const col = new Float32Array(nv * 3);
  const idx = new Uint32Array(ni);
  let ov = 0;
  let oi = 0;
  gs.forEach((g) => {
    pos.set(g.attributes.position.array as Float32Array, ov * 3);
    nor.set(g.attributes.normal.array as Float32Array, ov * 3);
    col.set(g.attributes.color.array as Float32Array, ov * 3);
    const ix = g.index!.array;
    for (let i = 0; i < ix.length; i++) idx[oi + i] = ix[i] + ov;
    ov += g.attributes.position.count;
    oi += ix.length;
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}
