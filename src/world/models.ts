import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, shareMat, damp } from '../engine/kit';

/* =============================== PERSONAJE =============================== */
export type PoseMode = 'idle' | 'walk' | 'run' | 'sit';
export interface Character {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  foreL: THREE.Group;
  foreR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  phase: number;
  step: number; // evento de paso (0/1) para sonido
  pose(mode: PoseMode, dt: number, speed: number): boolean;
}

let charGeos: Record<string, THREE.BufferGeometry> | null = null;
function charGeometry() {
  if (charGeos) return charGeos;
  const skin = 0x9a6a47;
  const g: Record<string, THREE.BufferGeometry> = {};
  const k = () => new Kit();
  g.pelvis = shareGeo(k().box(0.36, 0.2, 0.22, 0x1d3a3d, 0, 0.0, 0).box(0.38, 0.05, 0.24, 0xe8b763, 0, 0.1, 0).build());
  g.chest = shareGeo(
    k()
      .box(0.42, 0.5, 0.25, 0xf3eee0, 0, 0.3, 0)
      .box(0.44, 0.34, 0.27, 0x537b46, 0, 0.36, 0)
      .box(0.1, 0.34, 0.28, 0xe8b763, -0.13, 0.36, 0)
      .box(0.1, 0.34, 0.28, 0xe8b763, 0.13, 0.36, 0)
      .box(0.12, 0.08, 0.04, 0x50c8c3, 0, 0.44, 0.14)
      .box(0.34, 0.5, 0.14, 0x2a4f52, 0, 0.34, -0.2)
      .box(0.08, 0.3, 0.06, 0x50c8c3, 0.1, 0.36, -0.28)
      .cyl(0.012, 0.012, 0.5, 0x50c8c3, -0.12, 0.8, -0.22)
      .build(),
  );
  g.head = shareGeo(
    k()
      .sphere(0.13, skin, 0, 0.12, 0, 1, 1.1, 1, 10)
      .box(0.05, 0.03, 0.03, 0x222222, -0.05, 0.14, 0.12)
      .box(0.05, 0.03, 0.03, 0x222222, 0.05, 0.14, 0.12)
      .cyl(0.05, 0.06, 0.1, skin, 0, -0.02, 0, 0, 0, 0, 8)
      // sombrero vueltiao estilizado
      .cyl(0.24, 0.24, 0.025, 0xf3eee0, 0, 0.27, 0, 0, 0, 0, 16)
      .cyl(0.25, 0.25, 0.012, 0x111111, 0, 0.275, 0, 0, 0, 0, 16)
      .cyl(0.12, 0.14, 0.06, 0x111111, 0, 0.31, 0, 0, 0, 0, 12)
      .cyl(0.11, 0.12, 0.05, 0xf3eee0, 0, 0.36, 0, 0, 0, 0, 12)
      .cyl(0.1, 0.11, 0.05, 0x111111, 0, 0.41, 0, 0, 0, 0, 12)
      .cyl(0.08, 0.1, 0.05, 0xf3eee0, 0, 0.46, 0, 0, 0, 0, 12)
      .box(0.22, 0.045, 0.05, 0x50c8c3, 0, 0.29, 0.12)
      .build(),
  );
  g.upper = shareGeo(k().cyl(0.065, 0.055, 0.3, 0x537b46, 0, -0.14, 0).sphere(0.07, 0x537b46, 0, 0, 0).build());
  g.fore = shareGeo(k().cyl(0.05, 0.045, 0.26, skin, 0, -0.13, 0).sphere(0.055, 0x1d3a3d, 0, -0.28, 0).box(0.1, 0.03, 0.1, 0xe8b763, 0, -0.1, 0).build());
  g.thigh = shareGeo(k().cyl(0.09, 0.07, 0.44, 0x1d3a3d, 0, -0.21, 0).build());
  g.shin = shareGeo(k().cyl(0.065, 0.055, 0.42, 0x1d3a3d, 0, -0.2, 0).box(0.11, 0.09, 0.26, 0x3b2a1e, 0, -0.43, 0.05).build());
  charGeos = g;
  return g;
}

export function buildCharacter(): Character {
  const g = charGeometry();
  const m = mats.solid();
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);
  hips.add(mesh(g.pelvis, m));
  const torso = new THREE.Group();
  torso.position.y = 0.05;
  hips.add(torso);
  torso.add(mesh(g.chest, m));
  const head = new THREE.Group();
  head.position.y = 0.7;
  torso.add(head);
  head.add(mesh(g.head, m));
  const limb = (geo: THREE.BufferGeometry, parent: THREE.Object3D, x: number, y: number, len: number, child: THREE.BufferGeometry) => {
    const a = new THREE.Group();
    a.position.set(x, y, 0);
    a.add(mesh(geo, m));
    const b = new THREE.Group();
    b.position.y = len;
    b.add(mesh(child, m));
    a.add(b);
    parent.add(a);
    return [a, b] as const;
  };
  const [armL, foreL] = limb(g.upper, torso, 0.27, 0.55, -0.29, g.fore);
  const [armR, foreR] = limb(g.upper, torso, -0.27, 0.55, -0.29, g.fore);
  const [legL, shinL] = limb(g.thigh, hips, 0.11, -0.02, -0.43, g.shin);
  const [legR, shinR] = limb(g.thigh, hips, -0.11, -0.02, -0.43, g.shin);
  root.scale.setScalar(1.0);
  const c: Character = {
    root, hips, torso, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR, phase: 0, step: 0,
    pose(mode, dt, speed) {
      let stepped = false;
      const t = performance.now() / 1000;
      const k = 12;
      if (mode === 'walk' || mode === 'run') {
        const f = mode === 'run' ? 9.5 : 6.5;
        const prev = Math.sin(this.phase);
        this.phase += dt * f * Math.min(1.4, 0.5 + speed * 0.25);
        if (prev < 0 && Math.sin(this.phase) >= 0) stepped = true;
        if (prev > 0 && Math.sin(this.phase) <= 0) stepped = true;
        const amp = mode === 'run' ? 1.0 : 0.62;
        const s = Math.sin(this.phase);
        legL.rotation.x = damp(legL.rotation.x, s * amp, k, dt);
        legR.rotation.x = damp(legR.rotation.x, -s * amp, k, dt);
        shinL.rotation.x = damp(shinL.rotation.x, Math.max(0, -Math.cos(this.phase)) * amp * 1.2 + 0.05, k, dt);
        shinR.rotation.x = damp(shinR.rotation.x, Math.max(0, Math.cos(this.phase)) * amp * 1.2 + 0.05, k, dt);
        armL.rotation.x = damp(armL.rotation.x, -s * amp * 0.8, k, dt);
        armR.rotation.x = damp(armR.rotation.x, s * amp * 0.8, k, dt);
        const elbow = mode === 'run' ? -1.3 : -0.35;
        foreL.rotation.x = damp(foreL.rotation.x, elbow, k, dt);
        foreR.rotation.x = damp(foreR.rotation.x, elbow, k, dt);
        torso.rotation.x = damp(torso.rotation.x, mode === 'run' ? 0.22 : 0.06, k, dt);
        hips.position.y = damp(hips.position.y, 0.92 + Math.abs(Math.cos(this.phase)) * (mode === 'run' ? 0.07 : 0.035) - 0.02, 20, dt);
      } else if (mode === 'sit') {
        legL.rotation.x = damp(legL.rotation.x, -1.5, k, dt);
        legR.rotation.x = damp(legR.rotation.x, -1.5, k, dt);
        shinL.rotation.x = damp(shinL.rotation.x, 1.45, k, dt);
        shinR.rotation.x = damp(shinR.rotation.x, 1.45, k, dt);
        armL.rotation.x = damp(armL.rotation.x, -1.0, k, dt);
        armR.rotation.x = damp(armR.rotation.x, -1.0, k, dt);
        foreL.rotation.x = damp(foreL.rotation.x, -0.5, k, dt);
        foreR.rotation.x = damp(foreR.rotation.x, -0.5, k, dt);
        torso.rotation.x = damp(torso.rotation.x, 0.05, k, dt);
        hips.position.y = damp(hips.position.y, 0.5, 10, dt);
      } else {
        const br = Math.sin(t * 1.8) * 0.02;
        for (const l of [legL, legR, shinL, shinR]) l.rotation.x = damp(l.rotation.x, 0, k, dt);
        armL.rotation.x = damp(armL.rotation.x, br * 2, k, dt);
        armR.rotation.x = damp(armR.rotation.x, -br * 2, k, dt);
        foreL.rotation.x = damp(foreL.rotation.x, -0.15, k, dt);
        foreR.rotation.x = damp(foreR.rotation.x, -0.15, k, dt);
        torso.rotation.x = damp(torso.rotation.x, br, k, dt);
        head.rotation.y = Math.sin(t * 0.6) * 0.15;
        hips.position.y = damp(hips.position.y, 0.92, 12, dt);
      }
      return stepped;
    },
  };
  return c;
}

/* =============================== VAGONETA =============================== */
export interface Cart {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  seat: THREE.Vector3;
  lamps: THREE.Mesh[];
  spin(dist: number): void;
}
let cartGeos: Record<string, THREE.BufferGeometry> | null = null;
export function buildCart(): Cart {
  if (!cartGeos) {
    const g: Record<string, THREE.BufferGeometry> = {};
    g.body = shareGeo(
      new Kit()
        .box(1.5, 0.22, 3.3, 0x1b2a2e, 0, 0.62, 0)
        .box(1.76, 0.5, 2.9, 0x122d30, 0, 0.98, -0.1)
        .box(1.8, 0.07, 2.94, 0xe8b763, 0, 1.12, -0.1)
        .box(1.5, 0.4, 0.9, 0x1d4a4d, 0, 0.9, 1.5, -0.35, 0, 0)
        .box(1.2, 0.3, 0.12, 0x50c8c3, 0, 1.06, 1.88, -0.5, 0, 0)
        .box(1.7, 0.7, 0.55, 0x2a4f52, 0, 1.15, -1.45)
        .box(1.2, 0.08, 0.5, 0x50c8c3, 0, 1.5, -1.45)
        .box(0.12, 0.5, 0.06, 0x50c8c3, 0.5, 1.15, -1.75)
        .box(0.12, 0.5, 0.06, 0x50c8c3, -0.5, 1.15, -1.75)
        .box(1.3, 0.18, 0.7, 0x2a2f33, 0, 1.2, -0.3)
        .box(1.3, 0.5, 0.14, 0x2a2f33, 0, 1.5, -0.65, 0.2, 0, 0)
        .box(1.2, 0.34, 0.1, 0x0d1a1c, 0, 1.4, 0.65, -0.55, 0, 0)
        .box(1.1, 0.26, 0.04, 0x50c8c3, 0, 1.4, 0.69, -0.55, 0, 0)
        .cyl(0.04, 0.04, 0.6, 0x9aa5a8, 0.82, 1.9, 0.7)
        .cyl(0.04, 0.04, 0.6, 0x9aa5a8, -0.82, 1.9, 0.7)
        .cyl(0.04, 0.04, 0.6, 0x9aa5a8, 0.82, 1.9, -1.3)
        .cyl(0.04, 0.04, 0.6, 0x9aa5a8, -0.82, 1.9, -1.3)
        .box(1.9, 0.06, 2.2, 0x1a3b5c, 0, 2.22, -0.3)
        .box(1.9, 0.02, 0.08, 0x50c8c3, 0, 2.26, 0.5)
        .box(1.9, 0.02, 0.08, 0x50c8c3, 0, 2.26, -1.1)
        .box(0.3, 0.2, 0.7, 0x1b2a2e, 0.55, 0.62, 1.9)
        .box(0.3, 0.2, 0.7, 0x1b2a2e, -0.55, 0.62, 1.9)
        .cyl(0.12, 0.15, 0.3, 0x2a2f33, 0.45, 0.85, -1.9, Math.PI / 2, 0, 0)
        .cyl(0.12, 0.15, 0.3, 0x2a2f33, -0.45, 0.85, -1.9, Math.PI / 2, 0, 0)
        .build(),
    );
    g.wheel = shareGeo(
      new Kit()
        .cyl(0.36, 0.36, 0.17, 0x1a1a1c, 0, 0, 0, 0, 0, Math.PI / 2, 14)
        .cyl(0.25, 0.25, 0.2, 0x9aa5a8, 0, 0, 0, 0, 0, Math.PI / 2, 12)
        .cyl(0.11, 0.11, 0.24, 0x50c8c3, 0, 0, 0, 0, 0, Math.PI / 2, 8)
        .box(0.22, 0.42, 0.05, 0x2a2f33, 0, 0, 0)
        .box(0.22, 0.05, 0.42, 0x2a2f33, 0, 0, 0)
        .build(),
    );
    g.lamp = shareGeo(new THREE.SphereGeometry(0.13, 8, 6));
    g.thr = shareGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 8).rotateX(Math.PI / 2));
    cartGeos = g;
  }
  const root = new THREE.Group();
  root.add(mesh(cartGeos.body, mats.metal()));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.05), mats.glass());
  glass.position.set(0, 1.75, 0.8);
  glass.rotation.x = -0.55;
  root.add(glass);
  const wheels: THREE.Object3D[] = [];
  for (const x of [0.62, -0.62])
    for (const z of [1.2, -1.2]) {
      const w = mesh(cartGeos.wheel, mats.metal());
      w.position.set(x, 0.36, z);
      root.add(w);
      wheels.push(w);
    }
  const lamps: THREE.Mesh[] = [];
  for (const x of [0.55, -0.55]) {
    const l = new THREE.Mesh(cartGeos.lamp, mats.glow(0xfff2c2));
    l.position.set(x, 0.95, 2.0);
    root.add(l);
    lamps.push(l);
    const t = new THREE.Mesh(cartGeos.thr, mats.glow(0x50c8c3));
    t.position.set(x * 0.8, 0.85, -1.95);
    root.add(t);
  }
  return { root, wheels, seat: new THREE.Vector3(0, 1.15, -0.25), lamps, spin: (d) => wheels.forEach((w) => (w.rotation.x += d / 0.36)) };
}

/* =============================== DRON SINU-01 =============================== */
export type DroneState = 'idle' | 'scan' | 'celebrate' | 'talk';
export interface Drone {
  root: THREE.Group;
  eyeMat: THREE.MeshBasicMaterial;
  state: DroneState;
  beam: THREE.Mesh;
  update(dt: number, t: number): void;
}
let droneGeos: Record<string, THREE.BufferGeometry> | null = null;
export function buildDrone(): Drone {
  if (!droneGeos) {
    const g: Record<string, THREE.BufferGeometry> = {};
    const k = new Kit()
      .sphere(0.3, 0xf3eee0, 0, 0, 0, 1, 0.72, 1, 12)
      .sphere(0.24, 0x1b2a2e, 0, -0.12, 0, 1, 0.5, 1, 10)
      .box(0.5, 0.05, 0.12, 0xe8b763, 0, 0.12, -0.12)
      .cyl(0.015, 0.015, 0.32, 0x9aa5a8, 0.1, 0.34, -0.1)
      .torus(0.34, 0.025, 0x2a4f52, 0, 0, 0, Math.PI / 2, 0, 0, 16);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const x = Math.cos(a) * 0.5;
      const z = Math.sin(a) * 0.5;
      k.box(0.5, 0.04, 0.05, 0x2a4f52, x / 2, 0.02, z / 2, 0, -a, 0).cyl(0.07, 0.07, 0.1, 0x1b2a2e, x, 0.04, z);
    }
    g.body = shareGeo(k.build());
    g.rotor = shareGeo(new Kit().box(0.34, 0.012, 0.035, 0x50c8c3, 0, 0, 0).box(0.035, 0.012, 0.34, 0x50c8c3, 0, 0, 0).build());
    g.eye = shareGeo(new THREE.SphereGeometry(0.1, 10, 8));
    g.beam = shareGeo(new THREE.ConeGeometry(0.9, 2.4, 14, 1, true).translate(0, -1.2, 0));
    droneGeos = g;
  }
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(mesh(droneGeos.body, mats.metal()));
  const eyeMat = shareMat(new THREE.MeshBasicMaterial({ color: 0x50c8c3 }));
  const eye = new THREE.Mesh(droneGeos.eye, eyeMat);
  eye.position.set(0, 0.0, 0.26);
  eye.scale.set(1, 1, 0.6);
  body.add(eye);
  const tip = new THREE.Mesh(droneGeos.eye, eyeMat);
  tip.scale.setScalar(0.35);
  tip.position.set(0.1, 0.52, -0.1);
  body.add(tip);
  const rotors: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const r = new THREE.Mesh(droneGeos.rotor, mats.glowSoft(0x50c8c3, 0.7));
    r.position.set(Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5);
    body.add(r);
    rotors.push(r);
  }
  const beam = new THREE.Mesh(droneGeos.beam, mats.glowSoft(0xe8b763, 0.28));
  beam.position.set(0, -0.1, 0.1);
  beam.rotation.x = 0.5;
  beam.visible = false;
  body.add(beam);
  const d: Drone = {
    root, eyeMat, state: 'idle', beam,
    update(dt, t) {
      const st = this.state;
      rotors.forEach((r, i) => (r.rotation.y += dt * (28 + i)));
      body.position.y = Math.sin(t * 2.2) * 0.06;
      body.rotation.z = Math.sin(t * 1.3) * 0.05;
      beam.visible = st === 'scan';
      if (st === 'scan') {
        body.rotation.y = Math.sin(t * 3) * 0.6;
        eyeMat.color.setHex(0xe8b763);
        beam.scale.setScalar(0.85 + Math.sin(t * 8) * 0.1);
      } else if (st === 'celebrate') {
        body.rotation.y += dt * 9;
        body.position.y += Math.abs(Math.sin(t * 6)) * 0.35;
        eyeMat.color.setHSL((t * 2) % 1, 0.8, 0.6);
      } else {
        body.rotation.y = damp(body.rotation.y, Math.sin(t * 0.7) * 0.3, 4, dt);
        eyeMat.color.setHex(st === 'talk' ? 0xe8b763 : 0x50c8c3);
        if (st === 'talk') eye.scale.z = 0.6 + Math.abs(Math.sin(t * 12)) * 0.4;
        else eye.scale.z = 0.6;
      }
    },
  };
  return d;
}
