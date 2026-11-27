import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, damp, smooth, lerp, labelSprite, setSpriteText } from '../../engine/kit';
import { DAYS, DAYS_SHORT, OFFICIAL_CM, fmtM } from '../../data/riverData';
import { getMech, setMech } from '../../core/mech';
import { buildCart } from '../models';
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

  /* ------------------------------------------------------------------------------------------------
   * V3 · Mecanismos con respuesta inmediata. Mientras un desafío está abierto, el 3D obedece al panel (mech 's5cN');
   * cuando el desafío está resuelto, el mecanismo queda en su estado final; si no, reposa. Cada uno actúa distinto:
   *  c1 dron que vuela y suelta una baliza · c2 grúa con gancho que mide el contacto · c3 agujas ferroviarias y vagón de
   *  prueba · c4 pistón que mueve el extremo del puente (y una bola que rueda) · c5 dos planos reguladores y la columna del rango.
   * ---------------------------------------------------------------------------------------------- */
  const maxI = OFFICIAL_CM.indexOf(Math.max(...OFFICIAL_CM));
  const minI = OFFICIAL_CM.indexOf(Math.min(...OFFICIAL_CM));
  const incI = OFFICIAL_CM.slice(1).reduce((b, v, i) => (v - OFFICIAL_CM[i] > OFFICIAL_CM[b + 1] - OFFICIAL_CM[b] ? i : b), 0);
  const nx = (i: number) => ox + i * 9 * sc;
  const ny = (cm: number) => base + ((cm - 240) / 100) * 6 * sc;
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const flat = (c: number, o = 0.9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o });
  const hit = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const ang = (a: THREE.Vector3, b: THREE.Vector3) => Math.atan2(b.y - a.y, b.x - a.x);
  s.focusPts.c1 = { cam: [0, 4.4, 7.4], look: [0, 3.0, 14] };
  s.focusPts.c2 = { cam: [0, 4.6, 7.4], look: [0, 3.4, 14] };
  s.focusPts.c3 = { cam: [0, 3.9, 7.4], look: [0, 2.7, 14] };
  s.focusPts.c4 = { cam: [4, 3.9, 8], look: [6, 2.6, 14] };
  s.focusPts.c5 = { cam: [3, 4.4, 8], look: [4, 3.0, 14] };
  const sprite = (txt: string, w = 3.2, col = '#F3EEE0') => { const l = labelSprite(txt, w, col, 320, 72); l.visible = false; s.group.add(l); return l; };
  const setLab = (l: THREE.Sprite, txt: string, pos: THREE.Vector3, col = '#F3EEE0') => { l.visible = true; l.position.copy(pos); if (l.userData.txt !== txt) { l.userData.txt = txt; setSpriteText(l, txt, col, 320, 72); } };

  // c1 · rayo del dron, aro en el riel y rótulo de lectura
  const beam1 = new THREE.Mesh(unit, flat(0x50c8c3, 0.55)); beam1.visible = false; s.group.add(beam1);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 20).rotateX(Math.PI / 2), flat(0x50c8c3, 1)); ring1.visible = false; s.group.add(ring1);
  const lab1 = sprite('', 3.4, '#E8B763');
  let drop1 = { t: 0, day: 0, alt: 0, ok: false, seq: getMech('s5c1').drop?.seq ?? 0 };
  // c2 · lectura del gancho
  const lab2 = sprite('', 3.4, '#E8B763');
  let hook2 = 0.8;
  let drop2 = { t: 0, day: 0, ok: false, seq: getMech('s5c2').drop?.seq ?? 0 };
  const sensorBad = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), flat(0xff7a4a, 0.9)); sensorBad.visible = false; s.group.add(sensorBad);
  // c3 · seis agujas (tocables) y vagón de prueba
  const needleMats = Array.from({ length: 6 }, () => new THREE.MeshStandardMaterial({ color: 0xe8b763, roughness: 0.5, metalness: 0.3, emissive: 0x4a3a10, emissiveIntensity: 0.4 }));
  const needles = Array.from({ length: 6 }, (_, i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), needleMats[i]));
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.2), needleMats[i]);
    head.position.y = 0.34;
    g.add(head, Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), hit)));
    const a = node(i), b = node(i + 1);
    g.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 1.05, oz + 1.5);
    s.group.add(g);
    const l = labelSprite(`${DAYS_SHORT[i]}→${DAYS_SHORT[i + 1]}`, 1.7, undefined, 192, 56);
    l.position.set(g.position.x, g.position.y + 0.75, g.position.z);
    s.group.add(l);
    s.pickable(g, () => { if (getMech('s5c3').active && !getMech('s5c3').switched) setMech('s5c3', { seg: i }); }, `Aguja ${DAYS_SHORT[i]}→${DAYS_SHORT[i + 1]}`);
    return g;
  });
  const wag = buildCart();
  const wagPivot = new THREE.Group();
  wag.root.rotation.y = Math.PI / 2;
  wag.root.scale.setScalar(0.3);
  wagPivot.add(wag.root);
  wagPivot.visible = false;
  s.group.add(wagPivot);
  const lab3 = sprite('', 3.0, '#9fe8e4');
  const w3 = { pos: 0, queue: [] as number[], lastSeg: -1, shake: 0, seq: getMech('s5c3').pull?.seq ?? 0 };
  // c4 · bola de prueba
  const ball4 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), flat(0x9fe8e4, 1)); ball4.visible = false; s.group.add(ball4);
  const lab4 = sprite('', 3.4, '#E8B763');
  const b4 = { t: -1, seq: getMech('s5c4').roll?.seq ?? 0, ok: false, ext: 320 };
  let ext4 = OFFICIAL_CM[6];
  // c5 · planos reguladores y columna del rango
  const planeA = new THREE.Mesh(unit, flat(0xff9a6a, 0.28)); const planeB = new THREE.Mesh(unit, flat(0x9fe8e4, 0.28));
  const edgeA = new THREE.Mesh(unit, flat(0xff9a6a, 1)); const edgeB = new THREE.Mesh(unit, flat(0x9fe8e4, 1));
  const gap = new THREE.Mesh(unit, flat(0xe8b763, 0.9));
  for (const o of [planeA, planeB, edgeA, edgeB, gap]) { o.visible = false; s.group.add(o); }
  const labA = sprite('', 2.6, '#ff9a6a'); const labB = sprite('', 2.6, '#9fe8e4');
  const spanX = nx(6) - ox + 2.4;
  const cx = (ox + nx(6)) / 2;

  const t = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
  const home = new THREE.Vector3(-10, 5.2, 8);
  const tmp = new THREE.Vector3();
  s.updaters.push((dt, time) => {
    const k1 = 1 - Math.exp(-5 * dt);
    const d1 = done('s5_c1'), d2 = done('s5_c2'), d3 = done('s5_c3'), d4 = done('s5_c4'), d5 = done('s5_c5');
    const m1 = getMech('s5c1'), m2 = getMech('s5c2'), m3 = getMech('s5c3'), m4 = getMech('s5c4'), m5 = getMech('s5c5');
    t.c3 = damp(t.c3, d3 || m3.switched ? 1 : 0, 2.5, dt);
    t.c5 = damp(t.c5, d5 ? 1 : 0, 1.0, dt);
    idrone.update(dt, time);

    /* ---- c1 · dron ---- */
    const live1 = !!m1.active && !d1;
    if (live1) {
      const day: number = m1.day ?? 2, alt: number = m1.alt ?? 300;
      tmp.set(nx(day), ny(alt) + 0.95, oz);
      idrone.root.position.lerp(tmp, k1);
      idrone.state = 'scan';
      const yNode = ny(OFFICIAL_CM[day]);
      const top = idrone.root.position.y - 0.2;
      beam1.visible = ring1.visible = !m1.placed;
      beam1.position.set(nx(day), (top + yNode) / 2, oz);
      beam1.scale.set(0.05, Math.max(0.02, Math.abs(top - yNode)), 0.05);
      ring1.position.set(nx(day), yNode + 0.04, oz);
      ring1.scale.setScalar(1 + Math.sin(time * 5) * 0.12);
      setLab(lab1, `${DAYS_SHORT[day]} · ${fmtM(alt)}`, tmp.clone().add(new THREE.Vector3(0, 0.95, 0)), '#E8B763');
    } else {
      beam1.visible = ring1.visible = false;
      lab1.visible = false;
      tmp.copy(d1 ? node(maxI).clone().add(new THREE.Vector3(0, 2.4, 0)) : home);
      idrone.root.position.lerp(tmp, 1 - Math.exp(-1.6 * dt));
      idrone.state = 'idle';
    }
    idrone.root.position.y += Math.sin(time * 2) * 0.004;
    const dr = m1.drop;
    if (dr && dr.seq !== drop1.seq) drop1 = { t: 3, day: dr.day, alt: dr.alt, ok: dr.ok, seq: dr.seq };
    if (drop1.t > 0) drop1.t -= dt;
    if (d1) { beacon.position.copy(node(maxI)).add(new THREE.Vector3(0, 0.45, 0)); beacon.visible = true; beacon.scale.setScalar(1); }
    else if (drop1.t > 0) {
      beacon.position.set(nx(drop1.day), ny(drop1.alt) + 0.2, oz);
      beacon.visible = true;
      beacon.scale.setScalar(Math.min(1, 0.4 + (3 - drop1.t) * 3));
      (bl.material as THREE.MeshBasicMaterial).color.setHex(drop1.ok ? 0x7ee08a : 0xff4a4a);
    } else beacon.visible = false;
    if (d1 || (drop1.t > 0 && drop1.ok)) (bl.material as THREE.MeshBasicMaterial).color.setHex(Math.sin(time * 6) > 0 ? 0xff7a4a : 0xffd9a0);

    /* ---- c2 · grúa ---- */
    const live2 = !!m2.active && !d2;
    const rail = (di: number) => 7.0 - 0.4 - ny(OFFICIAL_CM[di]) - 0.5;
    if (live2) {
      const day: number = m2.day ?? 3;
      crane.trolley.position.x = damp(crane.trolley.position.x, nx(day) - 0, 5, dt);
      hook2 = damp(hook2, m2.down ? rail(day) : 0.8, 4, dt);
      crane.setHook(hook2);
      if (m2.down) setLab(lab2, `Contacto: ${DAYS[day]} · ${fmtM(OFFICIAL_CM[day])}`, new THREE.Vector3(nx(day), ny(OFFICIAL_CM[day]) + 1.4, oz), '#E8B763'); else lab2.visible = false;
    } else {
      lab2.visible = false;
      t.c2 = damp(t.c2, d2 ? 1 : 0, 0.9, dt);
      crane.trolley.position.x = lerp(8, nx(minI), smooth(t.c2));
      hook2 = lerp(0.8, rail(minI), smooth(t.c2));
      crane.setHook(hook2);
    }
    const d2e = m2.drop;
    if (d2e && d2e.seq !== drop2.seq) drop2 = { t: 2.5, day: d2e.day, ok: d2e.ok, seq: d2e.seq };
    if (drop2.t > 0) drop2.t -= dt;
    sensorProp.visible = d2 || (drop2.t > 0 && drop2.ok);
    if (sensorProp.visible && !d2) sensorProp.position.set(nx(drop2.day), ny(OFFICIAL_CM[drop2.day]) + 0.45, oz);
    if (d2) sensorProp.position.copy(node(minI)).add(new THREE.Vector3(0, 0.45, 0));
    sensorBad.visible = drop2.t > 0 && !drop2.ok;
    if (sensorBad.visible) sensorBad.position.set(nx(drop2.day), ny(OFFICIAL_CM[drop2.day]) + 0.5 + Math.max(0, drop2.t - 1.5) * 0.6, oz);

    /* ---- c3 · agujas y vagón ---- */
    const live3 = !!m3.active;
    const sel: number = m3.seg ?? 0;
    needles.forEach((g, i) => {
      g.visible = live3 || d3;
      const isSel = d3 ? i === incI : i === sel;
      needleMats[i].color.setHex(isSel ? (d3 || m3.switched ? 0x7ee08a : 0xe8b763) : 0x7a8a8c);
      needleMats[i].emissiveIntensity = isSel ? 0.9 : 0.1;
      g.rotation.z = isSel ? 0.5 : -0.2;
    });
    if (live3 && sel !== w3.lastSeg) { w3.lastSeg = sel; w3.queue = [sel, sel + 1]; }
    if (!live3) { w3.lastSeg = -1; }
    wagPivot.visible = live3;
    if (live3) {
      if (w3.queue.length) {
        const step = 1.8 * dt;
        const q = w3.queue[0];
        w3.pos = Math.abs(q - w3.pos) <= step ? q : w3.pos + Math.sign(q - w3.pos) * step;
        if (w3.pos === q) w3.queue.shift();
      }
      const i = Math.min(5, Math.floor(w3.pos));
      const a = node(i), b = node(i + 1);
      wagPivot.position.lerpVectors(a, b, w3.pos - i);
      wagPivot.rotation.z = ang(a, b);
      if (w3.shake > 0) { w3.shake -= dt; wagPivot.position.z += Math.sin(time * 60) * 0.05; }
      const dv = OFFICIAL_CM[sel + 1] - OFFICIAL_CM[sel];
      setLab(lab3, dv > 0 ? '▲ el riel sube' : dv < 0 ? '▼ el riel baja' : '= riel plano', wagPivot.position.clone().add(new THREE.Vector3(0, 1.1, 0)), dv > 0 ? '#7ee08a' : dv < 0 ? '#ff9a6a' : '#F3EEE0');
    } else lab3.visible = false;
    const pl = m3.pull;
    if (pl && pl.seq !== w3.seq) {
      w3.seq = pl.seq;
      if (!pl.ok) { w3.shake = 0.9; ctx.sparks(wagPivot.getWorldPosition(new THREE.Vector3()), 0xff7a4a, 18); }
      else ctx.sparks(wagPivot.getWorldPosition(new THREE.Vector3()), 0x7ee08a, 24);
    }
    arm.rotation.z = lerp(0.7, -0.7, t.c3);
    (sig.material as THREE.MeshBasicMaterial).color.setHex(t.c3 > 0.5 ? 0x7ee08a : 0xff7a4a);

    /* ---- c4 · pistón y puente ---- */
    const live4 = !!m4.active && !d4;
    const target4 = live4 ? (m4.ext ?? OFFICIAL_CM[5]) : OFFICIAL_CM[6];
    ext4 = damp(ext4, target4, 6, dt);
    const lv = [...OFFICIAL_CM];
    lv[6] = live4 ? m4.ext ?? OFFICIAL_CM[5] : OFFICIAL_CM[6];
    maq.setLevels(lv);
    const bridge = d4 || live4;
    maq.setReveal(Array(7).fill(true), [true, true, true, true, true, bridge]);
    warn.visible = !bridge && Math.sin(time * 5) > -0.3;
    warn.rotation.y = time * 2;
    const pOpen = live4 ? ext4 : d4 ? OFFICIAL_CM[6] : OFFICIAL_CM[6];
    t.c4 = damp(t.c4, d4 || live4 ? 1 : 0, 1.4, dt);
    pst.set(lerp(0.15, ny(pOpen) - 1.3, smooth(t.c4)));
    if (live4) setLab(lab4, `Extremo del pistón: ${fmtM(Math.round(ext4 / 10) * 10)}`, new THREE.Vector3(nx(6) + 0.2, ny(ext4) + 1.2, oz + 1.5), '#E8B763'); else lab4.visible = false;
    const rl = m4.roll;
    if (rl && rl.seq !== b4.seq) { b4.seq = rl.seq; b4.t = 0; b4.ok = rl.ok; b4.ext = rl.ext; }
    if (b4.t >= 0) {
      b4.t += dt / 1.8;
      const a = node(5), b = new THREE.Vector3(nx(6), ny(b4.ext), oz);
      ball4.visible = true;
      ball4.position.lerpVectors(a, b, Math.min(1, b4.t)).add(new THREE.Vector3(0, 0.35, 0));
      (ball4.material as THREE.MeshBasicMaterial).color.setHex(b4.ext < OFFICIAL_CM[5] ? 0x9fe8e4 : 0xff4a4a);
      if (b4.t >= 1.4) { ball4.visible = false; b4.t = -1; if (b4.ok) ctx.sparks(b.clone().add(new THREE.Vector3(s.st.cx, s.st.y + 0.5, s.st.cz)), 0x7ee08a, 24); }
    }

    /* ---- c5 · reguladores y núcleo ---- */
    const live5 = !!m5.active || d5;
    const A = d5 ? OFFICIAL_CM[maxI] : m5.a ?? 300;
    const B = d5 ? OFFICIAL_CM[minI] : m5.b ?? 300;
    for (const o of [planeA, planeB, edgeA, edgeB, gap]) o.visible = live5;
    if (live5) {
      planeA.position.set(cx, ny(A), oz); planeA.scale.set(spanX, 0.02, 3.4);
      planeB.position.set(cx, ny(B), oz); planeB.scale.set(spanX, 0.02, 3.4);
      edgeA.position.set(cx, ny(A), oz + 1.7); edgeA.scale.set(spanX, 0.05, 0.05);
      edgeB.position.set(cx, ny(B), oz + 1.7); edgeB.scale.set(spanX, 0.05, 0.05);
      gap.position.set(nx(6) + 1.7, (ny(A) + ny(B)) / 2, oz + 1.7); gap.scale.set(0.12, Math.max(0.02, Math.abs(ny(A) - ny(B))), 0.12);
      setLab(labA, `A · ${fmtM(A)}`, new THREE.Vector3(ox - 1.2, ny(A) + 0.25, oz + 1.7), '#ff9a6a');
      setLab(labB, `B · ${fmtM(B)}`, new THREE.Vector3(ox - 1.2, ny(B) - 0.25, oz + 1.7), '#9fe8e4');
    } else labA.visible = labB.visible = false;
    coreMat.color.setHex(t.c5 > 0.5 ? 0x50c8c3 : 0x2a4f52);
    orb.scale.setScalar(0.9 + Math.sin(time * 4) * 0.08 * t.c5);
    orb.rotation.y = time * (0.5 + 3 * t.c5);
    rings[0].rotation.set(time * (0.4 + 2 * t.c5), 0, 0);
    rings[1].rotation.set(0, time * (0.6 + 2.4 * t.c5), 0.8);
    // calibrado en curso: el núcleo reacciona a lo cerca que están los reguladores
    if (m5.active && !d5) {
      const near = (A === OFFICIAL_CM[maxI] ? 1 : 0) + (B === OFFICIAL_CM[minI] ? 1 : 0);
      coreMat.color.setHex(near === 2 ? 0x50c8c3 : near === 1 ? 0x8a8a4a : 0x2a4f52);
    }
    maq.highlight(d3 ? incI : live3 ? sel : null, d3 || m3.switched ? 0x7ee08a : 0xe8b763);
  });
  maq.hiddenSeg.fill(false);
  s.sync = (animated) => gate.set(s.complete(), animated);
  s.sync(false);
  return s;
}
