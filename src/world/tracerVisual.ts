/**
 * V4 · Visualización 3D del trazador: la vagoneta dibuja la gráfica mientras recorre el riel.
 *
 * Recibe del núcleo (core/tracer.ts, sin three.js) las muestras {día, altura} y una función
 * geométrica geo(día) → posición mundial del riel. Dibuja:
 *  - el trazo progresivo (línea con colores por tipo de intervalo: cian crece, naranja decrece, ámbar constante),
 *  - un «lápiz» luminoso sobre la vagoneta,
 *  - postes de día (Lun..Dom) con marcas,
 *  - anillos de puntos de control (predicciones) y banderines A/B.
 * Se usa tanto en el tramo de datos del circuito oficial como en el circuito experimental (Est. 4).
 */
import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, labelSprite } from '../engine/kit';
import { DAYS_SHORT } from '../data/riverData';
import type { TracerState } from '../core/tracer';

const MAX_SAMPLES = 800;
const COL_UP = new THREE.Color(0x50c8c3);
const COL_DOWN = new THREE.Color(0xff9a6a);
const COL_FLAT = new THREE.Color(0xe8b763);
const COL_FAINT = new THREE.Color(0x2a4f52);

export type GeoFn = (day: number, out: THREE.Vector3) => THREE.Vector3;

export class TracerVisual {
  group = new THREE.Group();
  private line: THREE.Line;
  private pos: Float32Array;
  private col: Float32Array;
  private pen: THREE.Mesh;
  private beam: THREE.Mesh;
  private posts = new THREE.Group();
  private marks = new THREE.Group();
  private rings: THREE.Mesh[] = [];
  private flagA: THREE.Group;
  private flagB: THREE.Group;
  private geo: GeoFn | null = null;
  private n = 0;
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();

  constructor() {
    this.pos = new Float32Array(MAX_SAMPLES * 3);
    this.col = new Float32Array(MAX_SAMPLES * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.line = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 }));
    this.line.frustumCulled = false;
    this.pen = new THREE.Mesh(shareGeo(new THREE.SphereGeometry(0.24, 12, 8)), mats.glow(0xe8b763));
    this.pen.visible = false;
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6).translate(0, -0.8, 0), mats.glowSoft(0xe8b763, 0.5));
    this.beam.visible = false;
    const mkFlag = (color: number, label: string) => {
      const f = new THREE.Group();
      const pole = mesh(shareGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6).translate(0, 1.3, 0)), mats.metal());
      const ball = new THREE.Mesh(shareGeo(new THREE.SphereGeometry(0.22, 10, 8)), mats.glow(color));
      ball.position.y = 2.6;
      const lab = labelSprite(label, 1.4, undefined, 96, 96);
      lab.position.y = 3.4;
      f.add(pole, ball, lab);
      f.visible = false;
      return f;
    };
    this.flagA = mkFlag(0xe8b763, 'A');
    this.flagB = mkFlag(0x9fe8e4, 'B');
    this.marks.add(this.flagA, this.flagB);
    this.group.add(this.line, this.pen, this.beam, this.posts, this.marks);
    this.group.visible = false;
  }

  /** Configura la geometría del circuito (nodos de día + anillos de predicción) al entrar en un trazado. */
  configure(geo: GeoFn, checkpoints: { target: number }[], offsetPosts = 0.5, postScale = 1) {
    this.geo = geo;
    this.posts.clear();
    for (const r of this.rings) this.posts.remove(r);
    this.rings = [];
    const postGeo = shareGeo(new Kit().box(0.09, 3.4, 0.09, 0x2a4f52, 0, 1.7, 0).box(0.5, 0.1, 0.1, 0xe8b763, 0, 3.4, 0).build());
    for (let d = 0; d < 7; d++) {
      const p = new THREE.Group();
      const m = mesh(postGeo, mats.metal());
      const lab = labelSprite(`${DAYS_SHORT[d]}`, 1.7, undefined, 128, 64);
      lab.position.y = 4.1;
      p.add(m, lab);
      p.scale.setScalar(postScale);
      geo(d, this.tmp);
      p.position.set(this.tmp.x, this.tmp.y, this.tmp.z + offsetPosts);
      this.posts.add(p);
    }
    const ringGeo = shareGeo(new THREE.TorusGeometry(1.15, 0.07, 6, 22).rotateY(0));
    for (const cp of checkpoints) {
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xe8b763, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
      geo(cp.target, this.tmp);
      ring.position.copy(this.tmp);
      ring.position.y += 0.5;
      this.posts.add(ring);
      this.rings.push(ring);
    }
    this.clearTrace();
    this.group.visible = true;
  }

  clearTrace() {
    this.n = 0;
    this.line.geometry.setDrawRange(0, 0);
    this.pen.visible = false;
    this.beam.visible = false;
    this.flagA.visible = false;
    this.flagB.visible = false;
  }

  /** Sincroniza el trazo con el estado del trazador (una vez por fotograma). */
  sync(st: TracerState, cartPos: THREE.Vector3 | null, t: number) {
    if (!this.geo) {
      this.group.visible = false;
      return;
    }
    this.group.visible = st.active;
    if (!st.active) return;
    const geo = this.geo;
    const samples = st.samples;
    const n = Math.min(samples.length, MAX_SAMPLES);
    if (n !== this.n) {
      for (let i = this.n > n ? 0 : Math.max(0, this.n - 1); i < n; i++) {
        const s0 = samples[Math.max(0, i - 1)];
        const s1 = samples[i];
        const rate = s1.day - s0.day > 1e-6 ? (s1.h - s0.h) / (s1.day - s0.day) : 0;
        const c = Math.abs(rate) < 1e-9 ? COL_FLAT : rate > 0 ? COL_UP : COL_DOWN;
        geo(s1.day, this.tmp);
        this.pos[i * 3] = this.tmp.x;
        this.pos[i * 3 + 1] = this.tmp.y + 0.55;
        this.pos[i * 3 + 2] = this.tmp.z;
        this.col[i * 3] = c.r;
        this.col[i * 3 + 1] = c.g;
        this.col[i * 3 + 2] = c.b;
      }
      this.n = n;
      (this.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.line.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      this.line.geometry.setDrawRange(0, n);
    }
    if (st.day !== null && cartPos) {
      geo(st.day, this.tmp);
      this.pen.visible = true;
      this.pen.position.set(this.tmp.x, this.tmp.y + 0.55, this.tmp.z);
      this.beam.visible = true;
      this.beam.position.set(cartPos.x, cartPos.y + 1.7, cartPos.z);
    }
    const place = (f: THREE.Group, mk: { day: number } | null) => {
      f.visible = mk !== null;
      if (!mk) return;
      geo(mk.day, this.tmp2);
      f.position.set(this.tmp2.x, this.tmp2.y, this.tmp2.z);
    };
    place(this.flagA, st.a);
    place(this.flagB, st.b);
    this.rings.forEach((r, i) => {
      const cp = st.checkpoints[i];
      const mat = r.material as THREE.MeshBasicMaterial;
      mat.color.setHex(cp?.status === 'resuelta' ? (cp.ok ? 0x7ee08a : 0xff9a6a) : 0xe8b763);
      const s = 1 + Math.sin(t * 4 + i) * 0.08;
      r.scale.setScalar(s);
      void COL_FAINT;
    });
  }

  dispose() {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    this.group.clear();
  }
}
