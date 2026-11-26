import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, shareMat, labelSprite, damp } from '../engine/kit';

const cache = new Map<string, THREE.BufferGeometry>();
function G(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) {
    g = shareGeo(make());
    cache.set(key, g);
  }
  return g;
}
const solid = () => mats.solid();
const metal = () => mats.metal();

export function solarPanel(tilt = 0.45) {
  const g = G('solar', () =>
    new Kit()
      .box(2.4, 0.07, 1.4, 0x2a2f33)
      .box(2.28, 0.03, 1.28, 0x1a3b5c, 0, 0.04, 0)
      .box(0.03, 0.035, 1.28, 0x50c8c3, 0, 0.05, 0).box(0.03, 0.035, 1.28, 0x50c8c3, 0.6, 0.05, 0).box(0.03, 0.035, 1.28, 0x50c8c3, -0.6, 0.05, 0)
      .box(2.28, 0.035, 0.03, 0x50c8c3, 0, 0.05, 0)
      .build(),
  );
  const m = new THREE.Group();
  const p = mesh(g, metal());
  p.rotation.x = -tilt;
  p.position.y = 0.9;
  m.add(p);
  const leg = mesh(G('solarLeg', () => new Kit().cyl(0.05, 0.05, 0.95, 0x9aa5a8, 0, 0.47, -0.2).cyl(0.05, 0.05, 0.6, 0x9aa5a8, 0, 0.3, 0.5).build()), metal());
  m.add(leg);
  return m;
}

export function lamp(h = 3.6, color = 0xffd9a0) {
  const g = new THREE.Group();
  g.add(mesh(G('lampPost' + h, () => new Kit().cyl(0.07, 0.1, h, 0x2a4f52, 0, h / 2, 0).box(0.5, 0.08, 0.14, 0x2a4f52, 0.2, h, 0).cyl(0.2, 0.12, 0.14, 0x1b2a2e, 0.42, h - 0.05, 0).build()), metal()));
  const b = new THREE.Mesh(G('lampBulb', () => new THREE.SphereGeometry(0.1, 8, 6)), mats.glow(color));
  b.position.set(0.42, h - 0.16, 0);
  g.add(b);
  return g;
}

export function crate(s = 1, color = 0x6b5535) {
  return mesh(G('crate' + s + color, () => new Kit().box(s, s, s, color, 0, s / 2, 0).box(s * 1.04, s * 0.1, s * 1.04, 0x2a2f33, 0, s * 0.1, 0).box(s * 1.04, s * 0.1, s * 1.04, 0x2a2f33, 0, s * 0.9, 0).box(0.12 * s, s * 0.6, 0.06, 0x50c8c3, s * 0.2, s * 0.5, s * 0.5).build()), solid());
}

export interface ConsoleProp {
  group: THREE.Group;
  screen: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}
export function consoleDesk(w = 2.2, color = 0x50c8c3, big = false): ConsoleProp {
  const group = new THREE.Group();
  group.add(
    mesh(
      G('console' + w + big, () => {
        const k = new Kit().box(w, 0.9, 0.9, 0x1b2a2e, 0, 0.45, 0).box(w + 0.1, 0.08, 1.0, 0x2a4f52, 0, 0.93, 0).box(w - 0.2, 0.1, 0.5, 0x0d1a1c, 0, 1.0, 0.15, -0.5, 0, 0);
        for (let i = 0; i < 6; i++) k.box(0.12, 0.04, 0.12, i % 2 ? 0xe8b763 : 0x50c8c3, -w / 2 + 0.3 + i * 0.22, 0.99, 0.2);
        k.box(w, 0.06, 0.08, 0xe8b763, 0, 0.12, 0.46);
        if (big) k.box(0.1, 1.4, 0.1, 0x2a4f52, -w / 2 + 0.1, 1.6, -0.3).box(0.1, 1.4, 0.1, 0x2a4f52, w / 2 - 0.1, 1.6, -0.3);
        return k.build();
      }),
      metal(),
    ),
  );
  const sm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78 });
  shareMat(sm);
  const screen = new THREE.Mesh(G('screen' + w + big, () => new THREE.PlaneGeometry(w - 0.3, big ? 1.5 : 0.7)), sm);
  screen.position.set(0, big ? 1.9 : 1.55, -0.3);
  screen.rotation.x = big ? -0.1 : -0.12;
  group.add(screen);
  const frame = mesh(G('sframe' + w + big, () => new Kit().box(w - 0.1, big ? 1.6 : 0.8, 0.06, 0x1b2a2e).build()), metal());
  frame.position.set(0, big ? 1.9 : 1.55, -0.35);
  frame.rotation.x = big ? -0.1 : -0.12;
  group.add(frame);
  return { group, screen, mat: sm };
}

export function table(w: number, d: number, h = 1.1, color = 0x7a5c3c) {
  return mesh(
    G(`table${w}${d}${h}${color}`, () => {
      const k = new Kit().box(w, 0.14, d, color, 0, h - 0.07, 0).box(w - 0.1, 0.06, d - 0.1, 0x2a4f52, 0, h - 0.17, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.14, h - 0.2, 0.14, 0x2a2f33, sx * (w / 2 - 0.15), (h - 0.2) / 2, sz * (d / 2 - 0.15));
      return k.build();
    }),
    metal(),
  );
}

export function holoDisc(r = 1.4, color = 0x50c8c3) {
  const g = new THREE.Group();
  g.add(mesh(G('holoBase' + r, () => new Kit().cyl(r, r * 1.1, 0.35, 0x1b2a2e, 0, 0.17, 0, 0, 0, 0, 20).cyl(r * 0.85, r * 0.85, 0.05, 0x2a4f52, 0, 0.37, 0, 0, 0, 0, 20).build()), metal()));
  const ring = new THREE.Mesh(G('holoRing' + r, () => new THREE.TorusGeometry(r * 0.8, 0.03, 6, 32).rotateX(Math.PI / 2)), mats.glowSoft(color, 0.8));
  ring.position.y = 0.42;
  g.add(ring);
  return { group: g, ring };
}

export function tank(r = 1.5, h = 5.4, withWater = true) {
  const group = new THREE.Group();
  group.add(mesh(G('tankBase' + r, () => new Kit().cyl(r + 0.25, r + 0.35, 0.4, 0x2a4f52, 0, 0.2, 0, 0, 0, 0, 16).cyl(r + 0.2, r + 0.2, 0.12, 0x50c8c3, 0, 0.45, 0, 0, 0, 0, 16).cyl(r + 0.2, r + 0.2, 0.2, 0x2a4f52, 0, h + 0.5, 0, 0, 0, 0, 16).build()), metal()));
  const glass = new THREE.Mesh(G('tankGlass' + r + h, () => new THREE.CylinderGeometry(r, r, h, 20, 1, true).translate(0, h / 2 + 0.5, 0)), mats.glass());
  group.add(glass);
  let water: THREE.Mesh | null = null;
  let top: THREE.Mesh | null = null;
  if (withWater) {
    const wm = shareMat(new THREE.MeshStandardMaterial({ color: 0x2aa6b0, transparent: true, opacity: 0.72, roughness: 0.2, metalness: 0.1, emissive: 0x0d4a52, emissiveIntensity: 0.6 }));
    water = new THREE.Mesh(G('tankWater' + r, () => new THREE.CylinderGeometry(r * 0.94, r * 0.94, 1, 18).translate(0, 0.5, 0)), wm);
    water.position.y = 0.5;
    group.add(water);
    top = new THREE.Mesh(G('tankTop' + r, () => new THREE.CircleGeometry(r * 0.92, 18).rotateX(-Math.PI / 2)), mats.glowSoft(0x9fe8e4, 0.45));
    group.add(top);
  }
  return { group, water, top };
}

export function crate2(color = 0x2a4f52) {
  return mesh(G('bin' + color, () => new Kit().box(1.6, 0.5, 1.1, color, 0, 0.25, 0).box(1.4, 0.05, 0.9, 0x0d1a1c, 0, 0.5, 0).build()), metal());
}

export function pieceGeo() {
  return G('piece', () => new Kit().box(0.7, 0.18, 0.5, 0xe8b763).box(0.15, 0.2, 0.52, 0x50c8c3, 0.2, 0, 0).build());
}

/* ------------------------------ Brazo robótico (IK de 2 eslabones) ------------------------------ */
export class RobotArm {
  group = new THREE.Group();
  private yawG = new THREE.Group();
  private sh = new THREE.Group();
  private el = new THREE.Group();
  tip = new THREE.Object3D();
  private jaw1: THREE.Mesh;
  private jaw2: THREE.Mesh;
  target = new THREE.Vector3();
  cur = new THREE.Vector3();
  private L1 = 3.4;
  private L2 = 3.2;
  private H0 = 1.5;
  open = 1;
  speed = 2.6;
  moving = false;
  constructor() {
    const base = mesh(G('armBase', () => new Kit().cyl(0.9, 1.1, 0.5, 0x1b2a2e, 0, 0.25, 0, 0, 0, 0, 12).cyl(0.7, 0.8, 0.9, 0x2a4f52, 0, 0.95, 0, 0, 0, 0, 12).box(1.0, 0.05, 1.0, 0xe8b763, 0, 0.5, 0).build()), metal());
    this.group.add(base, this.yawG);
    this.yawG.position.y = this.H0;
    this.yawG.add(mesh(G('armShoulder', () => new Kit().cyl(0.45, 0.45, 0.9, 0xe8b763, 0, 0, 0, 0, 0, Math.PI / 2, 12).build()), metal()), this.sh);
    this.sh.add(mesh(G('armL1', () => new Kit().box(0.5, 3.4, 0.5, 0x2a4f52, 0, 1.7, 0).box(0.56, 0.5, 0.56, 0xe8b763, 0, 0.5, 0).box(0.1, 3.0, 0.1, 0x50c8c3, 0.28, 1.7, 0).build()), metal()), this.el);
    this.el.position.y = this.L1;
    this.el.add(mesh(G('armElbow', () => new Kit().cyl(0.36, 0.36, 0.8, 0xe8b763, 0, 0, 0, 0, 0, Math.PI / 2, 12).box(0.4, 3.2, 0.4, 0x1b2a2e, 0, 1.6, 0).box(0.1, 2.6, 0.1, 0x50c8c3, 0.22, 1.6, 0).build()), metal()), this.tip);
    this.tip.position.y = this.L2;
    const jawG = G('armJaw', () => new Kit().box(0.1, 0.5, 0.18, 0xe8b763, 0, -0.25, 0).build());
    this.tip.add(mesh(G('armWrist', () => new Kit().cyl(0.22, 0.22, 0.3, 0x9aa5a8, 0, 0, 0, 0, 0, 0, 10).box(0.7, 0.12, 0.2, 0x2a2f33, 0, 0.1, 0).build()), metal()));
    this.jaw1 = mesh(jawG, metal());
    this.jaw2 = mesh(jawG, metal());
    this.tip.add(this.jaw1, this.jaw2);
    this.setHome(new THREE.Vector3(0, 3, 4));
  }
  setHome(local: THREE.Vector3) {
    this.cur.copy(local);
    this.target.copy(local);
  }
  /** objetivo en coordenadas locales del grupo del brazo (y relativa a la base). */
  moveTo(local: THREE.Vector3) {
    this.target.copy(local);
  }
  atTarget() {
    return this.cur.distanceTo(this.target) < 0.12;
  }
  update(dt: number) {
    const d = this.target.clone().sub(this.cur);
    const l = d.length();
    this.moving = l > 0.05;
    if (l > 0.001) this.cur.addScaledVector(d, Math.min(1, (this.speed * dt) / l));
    const lx = this.cur.x;
    const lz = this.cur.z;
    const yaw = Math.atan2(lx, lz);
    const r = Math.hypot(lx, lz);
    const h = this.cur.y - this.H0;
    let dist = Math.hypot(r, h);
    dist = Math.min(Math.max(dist, 0.8), this.L1 + this.L2 - 0.02);
    const phi = Math.atan2(r, h);
    const a1 = Math.acos(Math.min(1, Math.max(-1, (this.L1 ** 2 + dist ** 2 - this.L2 ** 2) / (2 * this.L1 * dist))));
    const a2 = Math.acos(Math.min(1, Math.max(-1, (this.L2 ** 2 + dist ** 2 - this.L1 ** 2) / (2 * this.L2 * dist))));
    const t1 = phi - a1;
    const abs2 = phi + a2;
    this.yawG.rotation.y = yaw;
    this.sh.rotation.x = t1;
    this.el.rotation.x = abs2 - t1;
    // el efector queda vertical hacia abajo
    this.tip.rotation.x = Math.PI - abs2;
    this.open = damp(this.open, this.open, 1, dt);
    this.jaw1.position.x = 0.12 + this.open * 0.16;
    this.jaw2.position.x = -0.12 - this.open * 0.16;
    this.tip.rotation.z = 0;
  }
  /** posición mundial del efector */
  tipWorld(out = new THREE.Vector3()) {
    this.tip.updateWorldMatrix(true, false);
    return this.tip.getWorldPosition(out);
  }
}

/* ------------------------------ Grúa pórtico ------------------------------ */
export function gantryCrane(span = 24) {
  const group = new THREE.Group();
  group.add(
    mesh(
      G('craneFrame' + span, () => {
        const k = new Kit();
        for (const sx of [-1, 1]) k.box(0.5, 7.4, 0.5, 0x2a4f52, sx * span / 2, 3.7, 0).box(1.2, 0.2, 1.2, 0x1b2a2e, sx * span / 2, 0.1, 0).box(0.14, 6, 0.14, 0xe8b763, sx * span / 2 + 0.3, 3.6, 0.3);
        k.box(span + 1, 0.55, 0.7, 0x2a4f52, 0, 7.4, 0).box(span + 1, 0.1, 0.74, 0xe8b763, 0, 7.72, 0);
        return k.build();
      }),
      metal(),
    ),
  );
  const trolley = new THREE.Group();
  trolley.position.y = 7.0;
  trolley.add(mesh(G('craneTrolley', () => new Kit().box(1.2, 0.5, 1.0, 0xe8b763, 0, 0, 0).box(0.8, 0.2, 0.8, 0x1b2a2e, 0, -0.3, 0).build()), metal()));
  const cable = mesh(G('craneCable', () => new THREE.CylinderGeometry(0.03, 0.03, 1, 5).translate(0, -0.5, 0)), mats.glow(0x9aa5a8), false, false);
  cable.position.y = -0.4;
  trolley.add(cable);
  const hook = new THREE.Group();
  hook.add(mesh(G('craneHook', () => new Kit().box(0.5, 0.3, 0.5, 0x2a4f52, 0, 0, 0).cone(0.18, 0.4, 0xe8b763, 0, -0.3, 0, 6, Math.PI).build()), metal()));
  trolley.add(hook);
  group.add(trolley);
  const setHook = (drop: number) => {
    hook.position.y = -0.4 - drop;
    cable.scale.y = drop + 0.01;
  };
  setHook(1);
  return { group, trolley, hook, setHook };
}

/* ------------------------------ Pistón hidráulico ------------------------------ */
export function hydraulicPiston(maxLen = 6) {
  const group = new THREE.Group();
  group.add(mesh(G('pistonBase', () => new Kit().cyl(0.4, 0.45, maxLen * 0.5, 0x2a4f52, 0, maxLen * 0.25, 0, 0, 0, 0, 10).cyl(0.48, 0.48, 0.2, 0xe8b763, 0, 0.3, 0, 0, 0, 0, 10).cyl(0.48, 0.48, 0.2, 0xe8b763, 0, maxLen * 0.5, 0, 0, 0, 0, 10).box(1.4, 0.2, 1.4, 0x1b2a2e, 0, 0.1, 0).build()), metal()));
  const rod = mesh(G('pistonRod' + maxLen, () => new THREE.CylinderGeometry(0.22, 0.22, 1, 10).translate(0, 0.5, 0)), mats.glow(0xc9d4d6), true, false);
  rod.position.y = maxLen * 0.5;
  group.add(rod);
  const head = mesh(G('pistonHead', () => new Kit().box(0.9, 0.2, 0.9, 0xe8b763, 0, 0, 0).build()), metal());
  group.add(head);
  const set = (ext: number) => {
    rod.scale.y = Math.max(0.01, ext);
    head.position.y = maxLen * 0.5 + ext;
  };
  set(1);
  return { group, set };
}

export function signBoard(text: string, w = 6, h = 1.2, color = '#F3EEE0') {
  const g = new THREE.Group();
  const s = labelSprite(text, w, color, 512, 128);
  s.scale.set(w, (w * 128) / 512, 1);
  g.add(s);
  return g;
}

export function pole(h: number, color = 0x2a4f52, r = 0.12) {
  return mesh(G(`pole${h}${color}${r}`, () => new Kit().cyl(r, r, h, color, 0, h / 2, 0, 0, 0, 0, 6).build()), metal());
}

/** Rosa de marcadores: octaedro ámbar (pendiente) / anillo verde (hecho). */
export function markerGeo() {
  return {
    pending: G('mkP', () => new THREE.OctahedronGeometry(0.28)),
    done: G('mkD', () => new THREE.TorusGeometry(0.25, 0.06, 6, 16)),
  };
}
