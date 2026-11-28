import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, shareMat, labelSprite, setSpriteText, disposeTree, damp, smooth } from '../engine/kit';
import { CIRCUIT } from './layout';
import { DAYS_SHORT, fmtM } from '../data/riverData';
import { Track } from './track';

/**
 * Circuito de datos: riel matemático. Separación horizontal CONSTANTE entre días
 * y escala vertical UNIFORME. Cada tramo es un segmento recto entre dos datos consecutivos
 * (sin curvas que inventen máximos o mínimos).
 * Se reutiliza a escala real (circuito oficial), en maqueta de taller, en el laboratorio y en calibración.
 */
let geos: { rails: THREE.BufferGeometry; ties: THREE.BufferGeometry; post: THREE.BufferGeometry; node: THREE.BufferGeometry; hl: THREE.BufferGeometry; ring: THREE.BufferGeometry } | null = null;
let railMat: THREE.MeshStandardMaterial;
let hlMat: THREE.MeshBasicMaterial;
let ringMat: THREE.MeshBasicMaterial;

function init() {
  if (geos) return;
  const k = new Kit();
  k.box(1, 0.16, 0.16, 0xe8b763, 0.5, -0.08, 0.62).box(1, 0.16, 0.16, 0xe8b763, 0.5, -0.08, -0.62);
  const ties = new Kit();
  for (let i = 0; i < 16; i++) ties.box(0.012, 0.1, 1.9, 0x3b2f24, (i + 0.5) / 16, -0.24, 0);
  ties.box(1, 0.1, 0.3, 0x2a4f52, 0.5, -0.34, 0);
  geos = {
    rails: shareGeo(k.build()),
    ties: shareGeo(ties.build()),
    post: shareGeo(new THREE.CylinderGeometry(0.22, 0.3, 1, 8).translate(0, 0.5, 0)),
    node: shareGeo(new THREE.SphereGeometry(0.5, 14, 10)),
    hl: shareGeo(new THREE.BoxGeometry(1, 1.1, 2.6).translate(0.5, -0.2, 0)),
    ring: shareGeo(new THREE.TorusGeometry(1.6, 0.09, 6, 24).rotateY(Math.PI / 2)),
  };
  railMat = shareMat(new THREE.MeshStandardMaterial({ color: 0xe8b763, emissive: 0xe8b763, emissiveIntensity: 0.45, metalness: 0.15, roughness: 0.4 }));
  hlMat = shareMat(new THREE.MeshBasicMaterial({ color: 0x50c8c3, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
  ringMat = shareMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
}

/** V4 · fuente de una conducción «de pruebas»: Estación 4 (rieles de datos experimentales) o Estación 7 (rieles de datos y de modelos). */
export interface RideBuild { track: Track; dayS: number[] }
export interface RideSource {
  group: THREE.Group;
  /** tipo de riel: datos (ámbar, con nodos) o modelo matemático (violeta, curva continua) */
  railKind: 'data' | 'model';
  toRide(lead?: number): RideBuild;
}

export interface CircuitOpts {
  levels: number[];
  postDepth?: number; // longitud local de los postes bajo el nodo de menor valor
  labels?: 'day' | 'value' | 'none';
  nodeColor?: number;
}

export class DataCircuit implements RideSource {
  readonly railKind = 'data' as const;
  group = new THREE.Group();
  cm: number[];
  vis: number[];
  postRev = Array(7).fill(1);
  postTgt = Array(7).fill(1);
  segRev = Array(6).fill(1);
  segTgt = Array(6).fill(1);
  private posts: THREE.Mesh[] = [];
  private nodes: THREE.Mesh[] = [];
  private segs: THREE.Group[] = [];
  private sprites: THREE.Sprite[] = [];
  private hl: THREE.Mesh;
  private ring: THREE.Mesh;
  private hlIdx: number | null = null;
  private depth: number;
  private labels: 'day' | 'value' | 'none';
  private lastLabel: string[] = [];
  extras = new THREE.Group(); // balizas, sensores, etc. (hijos en coordenadas locales)
  /** índice de tramos ocultos (p. ej. puente en reparación) */
  hiddenSeg: boolean[] = Array(6).fill(false);

  constructor(o: CircuitOpts) {
    init();
    this.cm = [...o.levels];
    this.vis = [...o.levels];
    this.depth = o.postDepth ?? 6;
    this.labels = o.labels ?? 'day';
    const nodeMat = mats.glow(o.nodeColor ?? 0x50c8c3);
    for (let i = 0; i < 7; i++) {
      const p = mesh(geos!.post, mats.metal(), true, true);
      // los postes usan material metálico con color de vértices ausente: se asigna un color uniforme
      p.material = postMat();
      this.posts.push(p);
      const n = new THREE.Mesh(geos!.node, nodeMat);
      this.nodes.push(n);
      this.group.add(p, n);
      if (this.labels !== 'none') {
        const s = labelSprite(DAYS_SHORT[i], 3.6, undefined, 160, 64);
        this.sprites.push(s);
        this.group.add(s);
      }
    }
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      g.add(mesh(geos!.rails, railMat), mesh(geos!.ties, mats.solid()));
      this.segs.push(g);
      this.group.add(g);
    }
    this.hl = new THREE.Mesh(geos!.hl, hlMat);
    this.hl.visible = false;
    this.ring = new THREE.Mesh(geos!.ring, ringMat);
    this.ring.visible = false;
    this.group.add(this.hl, this.ring, this.extras);
    this.layout(true);
  }

  /** Posición local del nodo i (usa el nivel visible actual). */
  local(i: number, out = new THREE.Vector3(), useTarget = false): THREE.Vector3 {
    const cm = useTarget ? this.cm[i] : this.vis[i];
    return out.set(i * CIRCUIT.spacing, ((cm - 240) / 100) * CIRCUIT.yScale, 0);
  }
  world(i: number, out = new THREE.Vector3(), useTarget = true): THREE.Vector3 {
    this.local(i, out, useTarget);
    this.group.updateWorldMatrix(true, false);
    return this.group.localToWorld(out);
  }

  setLevels(cm: number[]) {
    this.cm = [...cm];
  }
  setReveal(posts: boolean[], segs: boolean[]) {
    this.postTgt = posts.map((b) => (b ? 1 : 0));
    this.segTgt = segs.map((b) => (b ? 1 : 0));
  }
  setAllRevealed(v: boolean, instant = false) {
    this.postTgt = Array(7).fill(v ? 1 : 0);
    this.segTgt = Array(6).fill(v ? 1 : 0);
    if (instant) {
      this.postRev = [...this.postTgt];
      this.segRev = [...this.segTgt];
      this.layout(true);
    }
  }
  highlight(i: number | null, color = 0x50c8c3) {
    this.hlIdx = i;
    hlMat.color.setHex(color);
  }

  private layout(force: boolean) {
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let i = 0; i < 7; i++) {
      this.local(i, a);
      const r = smooth(this.postRev[i]);
      const h = a.y + this.depth;
      this.posts[i].position.set(a.x, -this.depth, 0);
      this.posts[i].scale.set(r, Math.max(0.001, h * r), r);
      this.nodes[i].position.copy(a);
      this.nodes[i].scale.setScalar(Math.max(0.001, r));
      if (this.sprites[i]) {
        this.sprites[i].position.set(a.x, a.y + 1.9, 0);
        this.sprites[i].visible = r > 0.5;
        if (this.labels === 'value') {
          const txt = `${DAYS_SHORT[i]} ${fmtM(this.cm[i], { unit: false })}`;
          if (this.lastLabel[i] !== txt) {
            setSpriteText(this.sprites[i], txt, undefined, 160, 64);
            this.lastLabel[i] = txt;
          }
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      this.local(i, a);
      this.local(i + 1, b);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const r = this.hiddenSeg[i] ? 0 : smooth(this.segRev[i]);
      const g = this.segs[i];
      g.position.copy(a);
      g.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
      g.scale.set(Math.max(0.001, len * r), 1, 1);
      g.visible = r > 0.01;
    }
    if (force) this.group.updateMatrixWorld(true);
  }

  update(dt: number, t: number) {
    let changed = false;
    for (let i = 0; i < 7; i++) {
      const d = this.cm[i] - this.vis[i];
      if (Math.abs(d) > 0.05) {
        this.vis[i] = damp(this.vis[i], this.cm[i], 7, dt);
        changed = true;
      } else if (d !== 0) {
        this.vis[i] = this.cm[i];
        changed = true;
      }
      const dp = this.postTgt[i] - this.postRev[i];
      if (dp !== 0) {
        this.postRev[i] = Math.abs(dp) < 0.01 ? this.postTgt[i] : this.postRev[i] + Math.sign(dp) * Math.min(Math.abs(dp), dt * 1.6);
        changed = true;
      }
    }
    for (let i = 0; i < 6; i++) {
      const dp = this.segTgt[i] - this.segRev[i];
      if (dp !== 0) {
        this.segRev[i] = Math.abs(dp) < 0.01 ? this.segTgt[i] : this.segRev[i] + Math.sign(dp) * Math.min(Math.abs(dp), dt * 1.2);
        changed = true;
      }
    }
    if (changed) this.layout(false);
    const i = this.hlIdx;
    this.hl.visible = this.ring.visible = i !== null;
    if (i !== null) {
      const g = this.segs[i];
      this.hl.position.copy(g.position);
      this.hl.rotation.copy(g.rotation);
      this.hl.scale.copy(g.scale);
      const p = (t * 0.6) % 1;
      const len = g.scale.x;
      this.ring.position.set(g.position.x + Math.cos(g.rotation.z) * len * p, g.position.y + Math.sin(g.rotation.z) * len * p, 0);
      this.ring.rotation.z = g.rotation.z;
      this.ring.scale.setScalar(0.8 + 0.2 * Math.sin(t * 6));
      hlMat.opacity = 0.16 + 0.1 * Math.sin(t * 5);
    }
  }

  /** Genera una vía transitable a partir de los datos actuales (para recorrer el circuito modificado). */
  toTrack(lead = 7): Track {
    return this.toRide(lead).track;
  }
  /** V4 · vía + posición s (longitud de arco) de cada día entero, para sincronizar al trazador con la vagoneta. Es una INSTANTÁNEA: no cambia mientras se conduce. */
  toRide(lead = 7): RideBuild {
    this.group.updateWorldMatrix(true, true);
    const pts: THREE.Vector3[] = [];
    const v = new THREE.Vector3();
    const a = this.local(0, new THREE.Vector3(), true);
    for (let x = -lead; x < 0; x += 0.5) pts.push(this.group.localToWorld(v.set(x, a.y, 0).clone()));
    const nLead = pts.length;
    for (let i = 0; i < 6; i++) {
      const p = this.local(i, new THREE.Vector3(), true);
      const q = this.local(i + 1, new THREE.Vector3(), true);
      for (let k = 0; k < 18; k++) pts.push(this.group.localToWorld(new THREE.Vector3().lerpVectors(p, q, k / 18)));
    }
    const l = this.local(6, new THREE.Vector3(), true);
    for (let x = 0; x <= lead; x += 0.5) pts.push(this.group.localToWorld(new THREE.Vector3(l.x + x, l.y, 0)));
    const track = new Track(pts);
    return { track, dayS: Array.from({ length: 7 }, (_, i) => track.cum[nLead + i * 18]) };
  }

  dispose() {
    disposeTree(this.group);
  }
}

let pm: THREE.MeshStandardMaterial | null = null;
function postMat() {
  if (!pm) pm = shareMat(new THREE.MeshStandardMaterial({ color: 0x3a5558, metalness: 0.15, roughness: 0.5 }));
  return pm;
}
