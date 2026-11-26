import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, damp, smooth, lerp } from '../../engine/kit';
import { OFFICIAL_CM } from '../../data/riverData';
import { getState, isDone, openPanel } from '../../core/state';
import { DataCircuit } from '../circuit';
import { buildDrone } from '../models';
import { consoleDesk, crate, gantryCrane, holoDisc, hydraulicPiston, pole, table } from '../props';
import { StationBase, type StationCtx } from './common';

/** Estación 5 · Sector de calibración: cinco mecanismos que actúan sobre una maqueta del circuito oficial. */
export function buildS5(ctx: StationCtx): StationBase {
  const s = new StationBase(4, ctx);
  s.deck(false);

  // Marco del sector
  const k = new Kit();
  for (const x of [-25, 25]) for (const z of [5, 29]) k.box(0.5, 6, 0.5, 0x2a4f52, x, 3, z).box(0.8, 0.2, 0.8, 0xe8b763, x, 0.3, z);
  k.box(51, 0.4, 0.5, 0x2a4f52, 0, 6.2, 29).box(51, 0.12, 0.6, 0x50c8c3, 0, 6.5, 29).box(0.5, 0.4, 24, 0x2a4f52, -25, 6.2, 17).box(0.5, 0.4, 24, 0x2a4f52, 25, 6.2, 17);
  k.box(50, 5, 0.3, 0x24393c, 0, 2.6, 29.4);
  s.group.add(mesh(shareGeo(k.build()), mats.metal(), ctx.q.shadows, true));
  for (const x of [-25, 25]) for (const z of [5, 29]) s.col(x, z, 0.8, 0.8, 6);

  // Maqueta del circuito oficial
  const base = 2.0;
  const sc = 0.3;
  const ox = -8.1;
  const oz = 14;
  const bench = table(19.5, 3.2, 1.1, 0x7a5c3c);
  s.add(bench, 0, oz);
  s.col(0, oz, 19.8, 3.4, 1.2);
  const maq = new DataCircuit({ levels: [...OFFICIAL_CM], postDepth: 3, labels: 'day' });
  s.addCircuit(maq, ox, oz, base, sc);
  const node = (i: number) => new THREE.Vector3(ox + i * 9 * sc, base + ((OFFICIAL_CM[i] - 240) / 100) * 6 * sc, oz);
  const p = () => getState().progress;
  const done = (id: string) => isDone(p(), id);

  /* ---- c1: dron de inspección y baliza ---- */
  const idrone = buildDrone();
  idrone.root.scale.setScalar(0.9);
  s.group.add(idrone.root);
  const beacon = new THREE.Group();
  beacon.add(mesh(shareGeo(new Kit().cone(0.35, 0.9, 0xe8b763, 0, 0.45, 0, 6).cyl(0.06, 0.06, 0.8, 0x9aa5a8, 0, 1.2, 0).build()), mats.metal()));
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mats.glow(0xff7a4a));
  bl.position.y = 1.7;
  beacon.add(bl);
  const bbeam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 9, 10, 1, true).translate(0, 4.5, 0), mats.glowSoft(0xff7a4a, 0.35));
  beacon.add(bbeam);
  beacon.position.copy(node(4)).add(new THREE.Vector3(0, 0.45, 0));
  beacon.visible = false;
  s.group.add(beacon);
  const c1 = consoleDesk(2.4, 0x50c8c3);
  s.add(c1.group, -16, 9, 0, Math.PI * 1.1);
  s.col(-16, 9, 2.6, 1.2, 2);
  s.interact('c1', 'Dron de inspección · baliza de altura máxima', -16, 6.8, 3, () => openPanel('s5_c1'), 's5_c1', 3);
  const dockD = holoDisc(1.0, 0x50c8c3);
  s.add(dockD.group, -19, 12);

  /* ---- c2: grúa y sensor de nivel mínimo ---- */
  const crane = gantryCrane(24);
  s.add(crane.group, 0, 14);
  s.col(-12, 14, 1.4, 1.4, 8);
  s.col(12, 14, 1.4, 1.4, 8);
  const sensorProp = new THREE.Group();
  sensorProp.add(mesh(shareGeo(new Kit().box(0.5, 0.35, 0.5, 0x2a4f52, 0, 0.18, 0).cyl(0.05, 0.05, 0.9, 0x9aa5a8, 0, 0.8, 0).build()), mats.metal()));
  const sl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mats.glow(0x7ee08a));
  sl.position.y = 1.35;
  sensorProp.add(sl);
  sensorProp.position.copy(node(0)).add(new THREE.Vector3(0, 0.45, 0));
  sensorProp.visible = false;
  s.group.add(sensorProp);
  const c2 = consoleDesk(2.4, 0xe8b763);
  s.add(c2.group, -17.5, 22.5, 0, Math.PI);
  s.col(-17.5, 22.5, 2.6, 1.2, 2);
  s.interact('c2', 'Grúa · sensor de nivel mínimo', -17.5, 20.2, 3, () => openPanel('s5_c2'), 's5_c2', 3);

  /* ---- c3: cambio de vía ---- */
  const lever = new THREE.Group();
  lever.add(mesh(shareGeo(new Kit().box(1.6, 0.9, 1.0, 0x1b2a2e, 0, 0.45, 0).box(1.3, 0.06, 0.8, 0xe8b763, 0, 0.92, 0).build()), mats.metal()));
  const arm = mesh(shareGeo(new Kit().cyl(0.07, 0.07, 1.4, 0x9aa5a8, 0, 0.7, 0).sphere(0.18, 0xe8b763, 0, 1.45, 0).build()), mats.metal());
  arm.position.y = 0.9;
  lever.add(arm);
  const sig = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7a4a }));
  sig.position.set(0.5, 1.1, 0.3);
  lever.add(sig);
  s.add(lever, 0, 8.6, 0, Math.PI);
  s.col(0, 8.6, 1.8, 1.2, 2.5);
  s.interact('c3', 'Palanca de cambio de vía', 0, 6.4, 3, () => openPanel('s5_c3'), 's5_c3', 2.8);

  /* ---- c4: puente hidráulico ---- */
  const pst = hydraulicPiston(2.4);
  pst.group.position.set(node(6).x, 0, oz + 1.5);
  s.group.add(pst.group);
  s.col(node(6).x, oz + 1.5, 1.6, 1.6, 2.5);
  const warn = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), mats.glow(0xff7a4a));
  warn.position.copy(node(5).clone().lerp(node(6), 0.5)).add(new THREE.Vector3(0, 1.2, 0));
  s.group.add(warn);
  const c4 = consoleDesk(2.4, 0x50c8c3);
  s.add(c4.group, 14.5, 9.4, 0, Math.PI);
  s.col(14.5, 9.4, 2.6, 1.2, 2);
  s.interact('c4', 'Pistón hidráulico · puente', 14.5, 7.2, 3, () => openPanel('s5_c4'), 's5_c4', 3);

  /* ---- c5: núcleo ---- */
  const core = new THREE.Group();
  core.add(mesh(shareGeo(new Kit().cyl(1.4, 1.7, 0.8, 0x1b2a2e, 0, 0.4, 0, 0, 0, 0, 14).cyl(1.1, 1.1, 0.12, 0x50c8c3, 0, 0.86, 0, 0, 0, 0, 14).build()), mats.metal()));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats.glass());
  dome.position.y = 0.9;
  core.add(dome);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x2a4f52 });
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), coreMat);
  orb.position.y = 1.9;
  core.add(orb);
  const rings = [0, 1].map((i) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.9 + i * 0.25, 0.03, 6, 28), mats.glowSoft(0x50c8c3, 0.8));
    r.position.y = 1.9;
    core.add(r);
    return r;
  });
  s.add(core, 18, 22);
  s.col(18, 22, 3.4, 3.4, 3);
  const c5 = consoleDesk(2.4, 0xe8b763);
  s.add(c5.group, 18, 17.8, 0, 0);
  s.col(18, 17.8, 2.6, 1.2, 2);
  s.interact('c5', 'Núcleo · calibración', 18, 15.8, 3, () => openPanel('s5_c5'), 's5_c5', 3);
  s.add(crate(1.1), -22, 26);
  s.col(-22, 26, 1.3, 1.3, 1.5);
  s.add(pole(3, 0x2a4f52, 0.08), 8, 4.5);

  const gate = s.gate(25);

  /* ---- animación de mecanismos dirigida por el progreso ---- */
  const t = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
  const home = new THREE.Vector3(-10, 5.2, 8);
  let lastC4 = done('s5_c4');
  s.updaters.push((dt, time) => {
    t.c1 = damp(t.c1, done('s5_c1') ? 1 : 0, 0.9, dt);
    t.c2 = damp(t.c2, done('s5_c2') ? 1 : 0, 0.9, dt);
    t.c3 = damp(t.c3, done('s5_c3') ? 1 : 0, 2.5, dt);
    t.c4 = damp(t.c4, done('s5_c4') ? 1 : 0, 1.2, dt);
    t.c5 = damp(t.c5, done('s5_c5') ? 1 : 0, 1.0, dt);
    idrone.update(dt, time);
    // dron
    const above = node(4).clone().add(new THREE.Vector3(0, 2.4, 0));
    const away = home.clone();
    const k1 = smooth(Math.min(1, Math.max(0, t.c1 < 0.55 ? t.c1 / 0.55 : 1 - (t.c1 - 0.55) / 0.45 * 0.0)));
    idrone.root.position.lerpVectors(away, above, k1);
    idrone.root.position.y += Math.sin(time * 2) * 0.05;
    idrone.state = t.c1 > 0.05 && t.c1 < 0.95 ? 'scan' : 'idle';
    beacon.visible = t.c1 > 0.6;
    beacon.scale.setScalar(Math.min(1, (t.c1 - 0.6) / 0.3 + 0.01));
    (bl.material as THREE.MeshBasicMaterial).color.setHex(Math.sin(time * 6) > 0 ? 0xff7a4a : 0xffd9a0);
    // grúa
    const n0 = node(0);
    crane.trolley.position.x = lerp(8, n0.x, smooth(t.c2));
    const targetY = n0.y + 0.9;
    crane.setHook(lerp(0.8, 7.0 - 0.4 - targetY - 0.5, smooth(t.c2)));
    sensorProp.visible = t.c2 > 0.85;
    // palanca
    arm.rotation.z = lerp(0.7, -0.7, t.c3);
    (sig.material as THREE.MeshBasicMaterial).color.setHex(t.c3 > 0.5 ? 0x7ee08a : 0xff7a4a);
    maq.highlight(t.c3 > 0.5 ? 3 : null, 0x7ee08a);
    // puente
    const d4 = done('s5_c4');
    if (d4 !== lastC4 || time < 0.2) {
      lastC4 = d4;
    }
    const segs = [true, true, true, true, true, d4];
    maq.setReveal(Array(7).fill(true), segs);
    warn.visible = !d4 && Math.sin(time * 5) > -0.3;
    warn.rotation.y = time * 2;
    pst.set(lerp(0.15, node(6).y - 1.3, smooth(t.c4)));
    // núcleo
    coreMat.color.setHex(t.c5 > 0.5 ? 0x50c8c3 : 0x2a4f52);
    orb.scale.setScalar(0.9 + Math.sin(time * 4) * 0.08 * t.c5);
    orb.rotation.y = time * (0.5 + 3 * t.c5);
    rings[0].rotation.set(time * (0.4 + 2 * t.c5), 0, 0);
    rings[1].rotation.set(0, time * (0.6 + 2.4 * t.c5), 0.8);
  });
  maq.hiddenSeg.fill(false);
  s.sync = (animated) => gate.set(s.complete(), animated);
  s.sync(false);
  return s;
}
