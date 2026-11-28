/**
 * V4 · Estación 7 · Cámara de modelación matemática (escena 3D propia del panel).
 *
 * Estética científica futurista inspirada en Córdoba: plataforma circular con cenefas ámbar
 * (referencia a la tejeduría zenú), anillos de luz cian y niebla verde profunda.
 *
 * Convención visual de rieles:
 *  - GRIS: riel decorativo de referencia (nivel 2,00 m),
 *  - CIAN: rieles/puntos de DATOS (los siete registros simulados),
 *  - ÁMBAR: riel del MODELO matemático (función evaluada directamente, sin interpolaciones arbitrarias).
 *
 * La geometría del riel del modelo se regenera SOLO con parámetros nuevos y nunca mientras la
 * vagoneta se desplaza sobre él (la interfaz bloquea los reguladores durante el recorrido).
 */
import * as THREE from 'three';
import type { FnParams } from '../data/functions';
import { evalFn } from '../data/functions';

const X0 = -6; // día 0
const DX = 2; // metros por día
const YREF = 2.2; // altura de referencia (m) para centrar la escena
const KY = 1.6; // escala vertical (unidades de escena por metro)
const dayX = (d: number) => X0 + d * DX;
const hY = (h: number) => 0.55 + (h - YREF) * KY;

export class Station7Scene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private rail: THREE.Mesh | null = null;
  private dataGroup = new THREE.Group();
  private cart = new THREE.Group();
  private pen = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe0a3 }));
  private knobs: THREE.Group[] = [];
  private knobTgt: number[] = [0, 0, 0];
  private wallTex: THREE.CanvasTexture;
  private wallCtx: CanvasRenderingContext2D;
  private raf = 0;
  private run: { from: number; to: number; t: number; dur: number; onDay: (d: number) => void; onDone: () => void } | null = null;
  private reduced: boolean;
  private disposed = false;
  private params: FnParams | null = null;
  private mouse = { x: 0, y: 0 };
  private canvas: HTMLCanvasElement;
  running = false;

  constructor(canvas: HTMLCanvasElement, reduced: boolean) {
    this.canvas = canvas;
    this.reduced = reduced;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene.background = new THREE.Color(0x071b1d);
    this.scene.fog = new THREE.Fog(0x071b1d, 14, 34);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
    this.camera.position.set(0, 3.4, 11.5);
    this.camera.lookAt(0, 1.6, 0);
    this.buildChamber();
    this.scene.add(this.dataGroup);
    this.cart.add(this.pen);
    this.pen.position.y = 0.42;
    this.scene.add(this.cart);
    const wall = document.createElement('canvas');
    wall.width = 1024;
    wall.height = 512;
    this.wallCtx = wall.getContext('2d')!;
    this.wallTex = new THREE.CanvasTexture(wall);
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 6.8), new THREE.MeshBasicMaterial({ map: this.wallTex, transparent: true, opacity: 0.96 }));
    wm.position.set(0, 3.7, -4.6);
    this.scene.add(wm);
    canvas.addEventListener('pointermove', this.onMove);
    this.loop();
  }

  private onMove = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect();
    this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
  };

  private buildChamber() {
    const sc = this.scene;
    sc.add(new THREE.AmbientLight(0x8fd8d4, 0.55));
    const dir = new THREE.DirectionalLight(0xfff2d8, 1.1);
    dir.position.set(5, 9, 6);
    sc.add(dir);
    const p1 = new THREE.PointLight(0x50c8c3, 26, 24);
    p1.position.set(0, 5.4, 3);
    sc.add(p1);
    // plataforma circular
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 11, 0.5, 40), new THREE.MeshStandardMaterial({ color: 0x0d2225, roughness: 0.85, metalness: 0.1 }));
    floor.position.y = -0.25;
    sc.add(floor);
    // cenefa zenú: anillos trenzados ámbar (patrón generado por código)
    for (const [r, w] of [[8.6, 0.22], [9.6, 0.12]] as const) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, w, 8, 72).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8b763, emissive: 0xe8b763, emissiveIntensity: 0.5, roughness: 0.4 }));
      ring.position.y = 0.02;
      sc.add(ring);
    }
    const weave = new THREE.Group();
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.15), new THREE.MeshStandardMaterial({ color: 0xe8b763, emissive: 0x9a7433, emissiveIntensity: 0.35 }));
      b.position.set(Math.cos(a) * 9.1, 0.03, Math.sin(a) * 9.1);
      b.rotation.y = -a + Math.PI / 2 + (i % 2 ? 0.5 : -0.5);
      weave.add(b);
    }
    sc.add(weave);
    // columnas y aros de luz
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.4, 10), new THREE.MeshStandardMaterial({ color: 0x2a4f52, roughness: 0.5, metalness: 0.3 }));
      col.position.set(Math.cos(a) * 9.9, 3.2, Math.sin(a) * 9.9);
      sc.add(col);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.34), new THREE.MeshBasicMaterial({ color: 0x50c8c3 }));
      band.position.set(Math.cos(a) * 9.9, 5.6, Math.sin(a) * 9.9);
      sc.add(band);
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.07, 8, 60).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x50c8c3, transparent: true, opacity: 0.5 }));
    halo.position.y = 6.2;
    sc.add(halo);
    // riel decorativo de referencia (gris, nivel 2,00 m)
    const base = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.1, 0.5), new THREE.MeshStandardMaterial({ color: 0x6f7d80, roughness: 0.55, metalness: 0.4 }));
    base.position.set(0, hY(2.0) - 0.12, 0);
    sc.add(base);
    for (let x = -6; x <= 6; x += 1.5) {
      const sup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, Math.max(0.1, hY(2.0) - 0.17), 8), new THREE.MeshStandardMaterial({ color: 0x3a5558 }));
      sup.position.set(x, (hY(2.0) - 0.17) / 2, 0);
      sc.add(sup);
    }
    // pedestal de reguladores (a, b, c)
    for (let i = 0; i < 3; i++) {
      const x = 3.2 + i * 1.15;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 1.05, 12), new THREE.MeshStandardMaterial({ color: 0x1b2a2e, roughness: 0.6 }));
      ped.position.set(x, 0.52, 3.4);
      sc.add(ped);
      const knob = new THREE.Group();
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0xe8b763, roughness: 0.35, metalness: 0.35, emissive: 0xe8b763, emissiveIntensity: 0.15 }));
      wheel.position.y = 1.12;
      const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.24), new THREE.MeshBasicMaterial({ color: 0x122d30 }));
      ptr.position.set(0, 1.2, 0.1);
      knob.add(wheel, ptr);
      knob.position.set(x, 0, 3.4);
      sc.add(knob);
      this.knobs.push(knob);
    }
  }

  /** (Re)construye el riel del modelo por evaluación directa de la función. No llamar mientras la vagoneta corre. */
  setModel(p: FnParams | null, data: readonly number[] | null) {
    this.params = p;
    if (this.rail) {
      this.scene.remove(this.rail);
      this.rail.geometry.dispose();
      this.rail = null;
    }
    if (p) {
      const pts: THREE.Vector3[] = [];
      const N = 96;
      for (let i = 0; i <= N; i++) {
        const d = (i / N) * 6;
        pts.push(new THREE.Vector3(dayX(d), hY(evalFn(p, d)), 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      const geo = new THREE.TubeGeometry(curve, 128, 0.09, 8, false);
      this.rail = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe8b763, emissive: 0xe8b763, emissiveIntensity: 0.55, roughness: 0.35 }));
      this.scene.add(this.rail);
    }
    // nodos de datos (riel de datos, cian)
    this.dataGroup.clear();
    if (data) {
      const nodeGeo = new THREE.SphereGeometry(0.16, 12, 10);
      const nodeMat = new THREE.MeshStandardMaterial({ color: 0x50c8c3, emissive: 0x50c8c3, emissiveIntensity: 0.6 });
      data.forEach((h, i) => {
        const n = new THREE.Mesh(nodeGeo, nodeMat);
        n.position.set(dayX(i), hY(h), 0);
        this.dataGroup.add(n);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, Math.max(0.05, hY(h) - 0.05), 8), new THREE.MeshStandardMaterial({ color: 0x2f8f94 }));
        post.position.set(dayX(i), (hY(h) - 0.05) / 2, 0);
        this.dataGroup.add(post);
      });
    }
    this.drawWall();
  }

  /** Pared holográfica: ejes + curva del modelo + puntos de datos (se dibuja, no se interpola). */
  private drawWall() {
    const c = this.wallCtx;
    const W = 1024, H = 512;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(7, 27, 29, 0.92)';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(80,200,195,0.4)';
    c.strokeRect(6, 6, W - 12, H - 12);
    const ml = 70, mr = 24, mt = 30, mb = 46;
    const lo = 1.2, hi2 = 4.6;
    const sx = (d: number) => ml + (d * (W - ml - mr)) / 6;
    const sy = (m: number) => mt + ((hi2 - m) * (H - mt - mb)) / (hi2 - lo);
    c.strokeStyle = 'rgba(255,255,255,0.12)';
    c.fillStyle = '#F3EEE0';
    c.font = '20px system-ui';
    c.textAlign = 'right';
    for (let v = 1.5; v <= 4.5; v += 0.5) {
      c.beginPath(); c.moveTo(ml, sy(v)); c.lineTo(W - mr, sy(v)); c.stroke();
      c.fillText(v.toFixed(1).replace('.', ','), ml - 8, sy(v) + 6);
    }
    c.textAlign = 'center';
    for (let d = 0; d <= 6; d++) c.fillText(String(d), sx(d), H - mb + 26);
    c.strokeStyle = '#E8B763';
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(ml, mt - 6); c.lineTo(ml, H - mb); c.lineTo(W - mr, H - mb); c.stroke();
    c.fillStyle = '#E8B763';
    c.font = 'bold 22px system-ui';
    c.fillText('Tiempo (días)', (ml + W - mr) / 2, H - 8);
    c.save(); c.translate(20, (H - mb + mt) / 2); c.rotate(-Math.PI / 2); c.fillText('Altura (m)', 0, 0); c.restore();
    if (this.params) {
      c.strokeStyle = '#E8B763';
      c.lineWidth = 4;
      c.beginPath();
      for (let i = 0; i <= 120; i++) {
        const d = (i / 120) * 6;
        const y = sy(evalFn(this.params, d));
        if (i === 0) c.moveTo(sx(d), y);
        else c.lineTo(sx(d), y);
      }
      c.stroke();
    }
  }

  /** Posiciona la vagoneta en un día (0..6). */
  setCartDay(d: number) {
    const p = this.params;
    if (!p) return;
    const x = dayX(d);
    const y = hY(evalFn(p, d));
    const d2 = Math.min(6, d + 0.05);
    const y2 = hY(evalFn(p, d2));
    this.cart.position.set(x, y, 0);
    this.cart.rotation.z = Math.atan2(y2 - y, dayX(d2) - x);
  }

  /** Recorrido animado de la vagoneta sobre el riel del modelo (los reguladores se bloquean mientras corre). */
  runCart(from: number, to: number, secs: number, onDay: (d: number) => void, onDone: () => void) {
    if (this.running) return;
    if (this.reduced) {
      this.setCartDay(to);
      onDay(to);
      onDone();
      return;
    }
    this.running = true;
    this.run = { from, to, t: 0, dur: Math.max(0.5, secs), onDay, onDone };
  }

  /** Los reguladores 3D siguen a los parámetros (respuesta física de la máquina a las decisiones). */
  setKnobs(vals: (number | null)[]) {
    this.knobTgt = vals.map((v, i) => (v === null ? 0 : v * 4.4 + i));
  }

  resize(w: number, h: number) {
    if (w < 10 || h < 10) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = 1 / 60;
    if (this.run) {
      const r = this.run;
      r.t += dt;
      const u = Math.min(1, r.t / r.dur);
      const e = u * u * (3 - 2 * u);
      const d = r.from + (r.to - r.from) * e;
      this.setCartDay(d);
      r.onDay(d);
      if (u >= 1) {
        this.run = null;
        this.running = false;
        r.onDone();
      }
    }
    this.knobs.forEach((k, i) => {
      k.rotation.y += (this.knobTgt[i] - k.rotation.y) * 0.12;
    });
    if (!this.reduced) {
      this.camera.position.x += (this.mouse.x * 1.4 - this.camera.position.x) * 0.03;
      this.camera.position.y += (3.4 - this.mouse.y * 0.7 - this.camera.position.y) * 0.03;
      this.camera.lookAt(0, 1.6, 0);
    }
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.wallTex.dispose();
    this.renderer.dispose();
  }
}
