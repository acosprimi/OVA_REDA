import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo } from '../engine/kit';

/* El personaje (hero.ts) y SINU-01 (companion.ts) se reexportan para conservar las importaciones existentes. */
export { buildCharacter, type Character, type PoseMode } from './hero';
export { buildDrone, type Drone, type DroneState, type Face } from './companion';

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
