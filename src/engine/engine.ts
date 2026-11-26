import * as THREE from 'three';
import type { QualityCfg } from '../core/config';

export const rendererFactory = {
  create: (canvas: HTMLCanvasElement, q: QualityCfg): THREE.WebGLRenderer => new THREE.WebGLRenderer({ canvas, antialias: q.id === 'high', powerPreference: 'high-performance' }),
};

/** Motor gráfico: renderer, escena, luces, bucle, resolución adaptable y pausa por visibilidad. */
export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
  sun = new THREE.DirectionalLight(0xffe0b0, 2.6);
  hemi = new THREE.HemisphereLight(0xdcefee, 0x6a7a50, 1.7);
  updaters: ((dt: number, t: number) => void)[] = [];
  q!: QualityCfg;
  time = 0;
  running = false;
  private raf = 0;
  private last = 0;
  private scale = 1;
  private acc = 0;
  private frames = 0;
  private warm = 0;
  private good = 0;
  private lowStreak = 0;
  fps = 60;
  onLowPerf: (() => void) | null = null;
  paused = false; // pausa lógica (se sigue renderizando, el juego decide)
  private resizeObs: ResizeObserver | null = null;

  constructor(public canvas: HTMLCanvasElement, q: QualityCfg) {
    this.renderer = rendererFactory.create(canvas, q);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.fog = new THREE.Fog(0xd8d9b8, 60, 400);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 10; sc.far = 220;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.applyQuality(q);
    document.addEventListener('visibilitychange', this.vis);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(canvas.parentElement ?? canvas);
    this.resize();
  }

  applyQuality(q: QualityCfg) {
    const shadowsChanged = !this.q || this.q.shadows !== q.shadows;
    this.q = q;
    this.scale = 1;
    this.renderer.shadowMap.enabled = q.shadows;
    this.sun.castShadow = q.shadows;
    this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      (this.sun.shadow as unknown as { map: null }).map = null;
    }
    this.camera.far = q.far;
    this.camera.updateProjectionMatrix();
    const fog = this.scene.fog as THREE.Fog;
    fog.near = q.fogFar * 0.2;
    fog.far = q.fogFar;
    if (shadowsChanged) this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
    });
    this.warm = 0;
    this.resize();
  }

  resize() {
    const p = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, p.clientWidth);
    const h = Math.max(1, p.clientHeight);
    const pr = Math.min(window.devicePixelRatio || 1, this.q?.pixelRatio ?? 1) * this.scale;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private vis = () => {
    if (document.hidden) this.stop();
    else this.start();
  };

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private loop = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    for (const u of this.updaters) u(dt, this.time);
    this.renderer.render(this.scene, this.camera);
    this.monitor(dt);
  };

  /** Detecta rendimiento insuficiente y ajusta la resolución dinámicamente. */
  private monitor(dt: number) {
    this.warm += dt;
    if (this.warm < 3) return;
    this.acc += dt;
    this.frames++;
    if (this.acc < 2) return;
    this.fps = this.frames / this.acc;
    this.acc = 0;
    this.frames = 0;
    if (this.fps < 27) {
      this.good = 0;
      this.lowStreak++;
      if (this.scale > 0.56) {
        this.scale = Math.max(0.55, this.scale - 0.15);
        this.resize();
      } else if (this.lowStreak >= 2) {
        this.lowStreak = 0;
        this.onLowPerf?.();
      }
    } else if (this.fps > 56) {
      this.lowStreak = 0;
      if (++this.good >= 3 && this.scale < 1) {
        this.scale = Math.min(1, this.scale + 0.1);
        this.good = 0;
        this.resize();
      }
    }
  }

  setSunTarget(p: THREE.Vector3) {
    this.sun.target.position.copy(p);
    this.sun.position.set(p.x - 55, p.y + 75, p.z + 40);
    this.sun.target.updateMatrixWorld();
  }

  dispose() {
    this.stop();
    document.removeEventListener('visibilitychange', this.vis);
    this.resizeObs?.disconnect();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
