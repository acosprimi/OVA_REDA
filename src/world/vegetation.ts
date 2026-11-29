import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, disposeTree } from '../engine/kit';
import { RIVER_HW, ST_ALL as ST, ZONE_X, riverZ, trackLine, DECK } from './layout';
import { terrainHeight } from './terrain';
import type { QualityCfg } from '../core/config';

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let G: Record<string, THREE.BufferGeometry> | null = null;
function geos() {
  if (G) return G;
  const g: Record<string, THREE.BufferGeometry> = {};
  // Ceiba: tronco con contrafuertes y copa amplia
  const c = new Kit().cyl(0.55, 0.95, 9, 0x7c6d5c, 0, 4.5, 0, 0, 0, 0, 7);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    c.box(0.25, 3, 1.1, 0x6e6050, Math.cos(a) * 0.7, 1.4, Math.sin(a) * 0.7, 0, -a, 0.12);
  }
  c.sphere(4.4, 0x3f6b3a, 0, 11.2, 0, 1, 0.45, 1, 7).sphere(3.2, 0x4d7d3f, 2.6, 10.6, 1, 1, 0.5, 1, 6).sphere(3, 0x376233, -2.4, 10.8, -1.2, 1, 0.5, 1, 6).sphere(2.4, 0x578848, 0.4, 12.2, 1.6, 1, 0.5, 1, 6);
  g.ceiba = shareGeo(c.build());
  // Palma
  const p = new Kit();
  for (let i = 0; i < 6; i++) p.cyl(0.2 - i * 0.012, 0.23 - i * 0.012, 1.3, 0x8f7a5a, i * 0.1, 0.65 + i * 1.28, 0, 0, 0, -0.07, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    p.box(0.35, 0.05, 2.6, i % 2 ? 0x4f8a3f : 0x5f9a4a, 0.6 + Math.sin(a) * 1.2, 8.1, Math.cos(a) * 1.2, 0.5, a, 0);
  }
  p.sphere(0.2, 0x6b4a2a, 0.6, 7.7, 0.1).sphere(0.2, 0x6b4a2a, 0.8, 7.7, -0.2);
  g.palm = shareGeo(p.build());
  // Árbol frondoso
  g.leafy = shareGeo(
    new Kit().cyl(0.22, 0.34, 3.2, 0x6a5238, 0, 1.6, 0, 0, 0, 0, 6).sphere(2.2, 0x45733a, 0, 4.4, 0, 1, 0.85, 1, 7).sphere(1.6, 0x588c46, 1.3, 3.9, 0.5, 1, 0.85, 1, 6).sphere(1.5, 0x3d6a35, -1.2, 4, -0.6, 1, 0.85, 1, 6).build(),
  );
  g.bush = shareGeo(new Kit().sphere(0.8, 0x4a7a3c, 0, 0.5, 0, 1, 0.75, 1, 6).sphere(0.6, 0x5e9048, 0.6, 0.35, 0.3, 1, 0.75, 1, 6).sphere(0.5, 0x3d6a35, -0.5, 0.35, -0.3, 1, 0.75, 1, 5).build());
  const gr = new Kit();
  for (let i = 0; i < 5; i++) gr.cone(0.07, 0.8 + (i % 3) * 0.2, i % 2 ? 0x8aa650 : 0x6a9440, Math.sin(i * 2) * 0.25, 0.4, Math.cos(i * 2) * 0.25, 4, 0.1 * (i - 2), 0, 0.12 * (i - 2));
  g.grass = shareGeo(gr.build());
  // Chigüiro (capibara)
  g.capy = shareGeo(
    new Kit().box(0.7, 0.55, 1.3, 0x7a5a3a, 0, 0.55, 0).box(0.45, 0.45, 0.5, 0x6e5034, 0, 0.7, 0.8).box(0.1, 0.08, 0.1, 0x222222, 0.12, 0.8, 1.05).box(0.12, 0.12, 0.05, 0x5a4028, 0.18, 0.95, 0.65).box(0.12, 0.12, 0.05, 0x5a4028, -0.18, 0.95, 0.65)
      .box(0.14, 0.3, 0.14, 0x5a4028, 0.25, 0.15, 0.45).box(0.14, 0.3, 0.14, 0x5a4028, -0.25, 0.15, 0.45).box(0.14, 0.3, 0.14, 0x5a4028, 0.25, 0.15, -0.45).box(0.14, 0.3, 0.14, 0x5a4028, -0.25, 0.15, -0.45).build(),
  );
  // Garza / ave
  g.bird = shareGeo(new Kit().sphere(0.18, 0xf3eee0, 0, 0, 0, 0.8, 0.8, 1.6, 6).cone(0.05, 0.3, 0xe8b763, 0, 0, 0.42, 5, Math.PI / 2).sphere(0.1, 0xf3eee0, 0, 0.04, 0.3, 1, 1, 1, 5).build());
  g.wing = shareGeo(new Kit().box(0.7, 0.02, 0.28, 0xf3eee0, 0.35, 0, 0).build());
  G = g;
  return g;
}

export interface Fauna {
  group: THREE.Group;
  update(dt: number, t: number): void;
  dispose(): void;
}

/** Vegetación y fauna de una zona (se crea al acercarse y se libera al alejarse). */
export function buildZoneScenery(zone: number, q: QualityCfg): Fauna {
  const g = geos();
  const group = new THREE.Group();
  const [x0, x1] = ZONE_X[zone];
  const r = rng(1234 + zone * 77);
  const area = (x1 - x0) / 200;
  const counts = { ceiba: 9, palm: 34, leafy: 30, bush: 90, grass: 260 };
  const place = (key: keyof typeof counts, n: number, opts: { minS: number; maxS: number; riverBias?: boolean; shadow?: boolean }) => {
    n = Math.round(n * area * q.vegetation);
    const ms: THREE.Matrix4[] = [];
    let tries = 0;
    while (ms.length < n && tries < n * 12) {
      tries++;
      const x = x0 + r() * (x1 - x0);
      let z = -120 + r() * 260;
      if (opts.riverBias && r() < 0.8) z = riverZ(x) + (r() < 0.5 ? -1 : 1) * (RIVER_HW + 3 + r() * 22);
      const rz = Math.abs(z - riverZ(x));
      if (rz < RIVER_HW + 2.5) continue;
      const tl = trackLine(x);
      if (Math.abs(z - tl.z) < (key === 'grass' ? 3.5 : 7)) continue;
      let blocked = false;
      for (const s of ST) if (Math.abs(x - s.cx) < 34 && z > s.cz - 6 && z < s.cz + DECK.z1 + 8) blocked = true;
      if (x > -49 && x < -25 && z > -2 && z < 34) blocked = true; // plaza de entrada
      if (x > -106 && x < -54 && z > -34 && z < 16) blocked = true; // V6 · mirador científico y sendero
      if (x > -64 && x < -42 && z > 4 && z < 17) blocked = true;
      if (blocked) continue;
      const y = terrainHeight(x, z);
      if (y < -0.2) continue;
      const sc = opts.minS + r() * (opts.maxS - opts.minS);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6.28, 0)), new THREE.Vector3(sc, sc * (0.9 + r() * 0.3), sc));
      ms.push(m);
    }
    if (!ms.length) return;
    const im = new THREE.InstancedMesh(g[key], mats.leaf(), ms.length);
    ms.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = !!opts.shadow && q.shadows;
    im.receiveShadow = false;
    group.add(im);
  };
  place('ceiba', counts.ceiba, { minS: 0.8, maxS: 1.35, shadow: true });
  place('palm', counts.palm, { minS: 0.8, maxS: 1.3, riverBias: true, shadow: true });
  place('leafy', counts.leafy, { minS: 0.8, maxS: 1.4, shadow: true });
  place('bush', counts.bush, { minS: 0.7, maxS: 1.4 });
  place('grass', counts.grass, { minS: 0.8, maxS: 1.8 });

  // Chigüiros junto al río
  const cap: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const x = x0 + 20 + r() * (x1 - x0 - 40);
    const z = riverZ(x) + RIVER_HW + 4 + r() * 4;
    const tl = trackLine(x);
    if (Math.abs(z - tl.z) < 8) continue;
    const m = mesh(g.capy, mats.solid());
    m.position.set(x, terrainHeight(x, z) - 0.05, z);
    m.rotation.y = r() * 6.28;
    group.add(m);
    cap.push(m);
  }
  // Aves
  const birds: { root: THREE.Group; wl: THREE.Mesh; wr: THREE.Mesh; cx: number; cz: number; rad: number; ph: number; h: number; sp: number }[] = [];
  const nb = Math.round(q.birds * (0.6 + area * 0.4));
  for (let i = 0; i < nb; i++) {
    const root = new THREE.Group();
    root.add(mesh(g.bird, mats.solid(), false, false));
    const wl = mesh(g.wing, mats.solid(), false, false);
    const wr = mesh(g.wing, mats.solid(), false, false);
    wr.scale.x = -1;
    root.add(wl, wr);
    group.add(root);
    const cx = x0 + r() * (x1 - x0);
    birds.push({ root, wl, wr, cx, cz: riverZ(cx) + r() * 30 - 10, rad: 20 + r() * 40, ph: r() * 6.28, h: 14 + r() * 14, sp: 0.15 + r() * 0.15 });
  }
  return {
    group,
    update(_dt, t) {
      for (const b of birds) {
        const a = b.ph + t * b.sp;
        b.root.position.set(b.cx + Math.cos(a) * b.rad, b.h + Math.sin(t + b.ph) * 1.2, b.cz + Math.sin(a) * b.rad * 0.6);
        b.root.rotation.y = -a + Math.PI;
        const f = Math.sin(t * 9 + b.ph) * 0.6;
        b.wl.rotation.z = f;
        b.wr.rotation.z = -f;
      }
    },
    dispose() {
      disposeTree(group);
    },
  };
}
