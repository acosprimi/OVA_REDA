import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, labelSprite, setSpriteText, damp } from '../../engine/kit';
import { DAYS_SHORT, SLIDER_MAX, SLIDER_MIN, fmtM } from '../../data/riverData';
import { getState, openPanel, patchProgress, say } from '../../core/state';
import { getMech, setMech } from '../../core/mech';
import { stepValves } from '../../core/lab';
import { DataCircuit } from '../circuit';
import { consoleDesk, holoDisc, pole, table, tank, crate } from '../props';
import { buildCart } from '../models';
import { StationBase, type StationCtx } from './common';

/** Estación 4 · Laboratorio hidrológico: siete depósitos, reguladores y circuito experimental. */
export function buildS4(ctx: StationCtx): StationBase {
  const s = new StationBase(3, ctx);
  s.deck(false);

  // Edificio: estructura metálica con cristal
  const k = new Kit();
  for (const x of [-25, 25]) for (const z of [5, 17, 29]) k.box(0.5, 9.5, 0.5, 0x2a4f52, x, 4.75, z).box(0.8, 0.2, 0.8, 0x50c8c3, x, 0.3, z);
  k.box(51, 0.4, 27, 0x3a5558, 0, 9.6, 17.5).box(51, 0.1, 27.2, 0x50c8c3, 0, 9.85, 17.5);
  for (let x = -24; x <= 24; x += 8) k.box(0.3, 0.3, 26, 0x2a4f52, x, 9.2, 17.5);
  k.box(51, 0.5, 0.3, 0x2a4f52, 0, 0.5, 29.5).box(51, 0.3, 0.3, 0xe8b763, 0, 8.8, 29.5);
  s.group.add(mesh(shareGeo(k.build()), mats.metal(), ctx.q.shadows, true));
  const wall = new THREE.Mesh(new THREE.BoxGeometry(51, 8.4, 0.1), mats.glass());
  wall.position.set(0, 4.7, 29.5);
  s.group.add(wall);
  for (const x of [-25, 25]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.1, 8.4, 24), mats.glass());
    sw.position.set(x, 4.7, 17.5);
    s.group.add(sw);
    for (const z of [5, 17, 29]) s.col(x, z, 0.7, 0.7, 10);
  }
  s.col(0, 29.4, 51, 0.5, 10);

  // Siete depósitos con reguladores
  const tanks: { water: THREE.Mesh; top: THREE.Mesh; label: THREE.Sprite; knob: THREE.Mesh; vis: number; txt: string }[] = [];
  const knobGeo = shareGeo(new Kit().cyl(0.28, 0.28, 0.25, 0xe8b763, 0, 0, 0, 0, 0, 0, 10).box(0.06, 0.08, 0.28, 0x122d30, 0, 0.15, -0.1).build());
  const pedGeo = shareGeo(new Kit().box(1.5, 1.0, 0.9, 0x1b2a2e, 0, 0.5, 0).box(1.5, 0.08, 0.92, 0x50c8c3, 0, 1.0, 0).box(1.2, 0.2, 0.05, 0x0d1a1c, 0, 0.75, -0.46).build());
  const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const dotGeo = new THREE.SphereGeometry(0.1, 6, 4);
  const valveWheels: { inW: THREE.Group; outW: THREE.Group }[] = [];
  const dots: { m: THREE.Mesh; tank: number; kind: 'inflow' | 'drain'; u: number; x: number }[] = [];
  const ok = () => !!getMech('s4').active && !getMech('s4').locked;
  const toggleValve = (kind: 'inflow' | 'drain', i: number) => {
    if (!ok()) { if (getMech('s4').active) say('Primero registra tu predicción para este experimento; después podrás mover válvulas y reguladores.', { topic: 'lab', priority: 2, key: 'lab-locked', cooldown: 6000 }); return; }
    const m = getMech('s4');
    const arr: boolean[] = [...(m[kind] ?? Array(7).fill(false))];
    arr[i] = !arr[i];
    setMech('s4', { [kind]: arr, sel: i });
  };
  const bump = (i: number, d: number) => {
    if (!ok()) { if (getMech('s4').active) say('Primero registra tu predicción para este experimento; después podrás mover válvulas y reguladores.', { topic: 'lab', priority: 2, key: 'lab-locked', cooldown: 6000 }); return; }
    patchProgress((pr) => ({ exp: pr.exp.map((x, k) => (k === i ? Math.max(SLIDER_MIN, Math.min(SLIDER_MAX, x + d)) : x)) }));
    setMech('s4', { sel: i });
  };
  s.focusPts.lab = { cam: [0, 4.6, 8.6], look: [0, 3.6, 22] };
  for (let i = 0; i < 7; i++) {
    const lx = -18 + i * 6;
    const t = tank(1.5, 5.6, true);
    s.add(t.group, lx, 25.5);
    s.col(lx, 25.5, 3.6, 3.6, 7);
    const ped = mesh(pedGeo, mats.metal());
    s.add(ped, lx, 21.6);
    s.col(lx, 21.6, 1.6, 1.0, 1.1);
    const knob = mesh(knobGeo, mats.metal());
    knob.position.set(lx, 1.15, 21.6);
    s.group.add(knob);
    const label = labelSprite(`${DAYS_SHORT[i]} ${fmtM(240, { unit: false })}`, 2.6, undefined, 200, 72);
    label.position.set(lx, 7.4, 25.5);
    s.group.add(label);
    tanks.push({ water: t.water!, top: t.top!, label, knob, vis: 0, txt: '' });
    s.interact('reg' + i, `Regulador de nivel · ${DAYS_SHORT[i]}`, lx, 19.4, 2.2, () => openPanel('s4_lab:' + i), undefined, 2.6);

    /* V3 · válvulas y reguladores MANIPULABLES en 3D (con el panel del laboratorio abierto: clic/toque) */
    const mkWheel = (color: number, x: number, label: string, onPick: () => void) => {
      const w = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.3, emissive: color, emissiveIntensity: 0.12 });
      w.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 18), mat));
      w.add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.05), mat), new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), mat));
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), hitMat);
      w.add(hit);
      w.position.set(x, 1.0, 20.7);
      s.group.add(w);
      const stem = mesh(shareGeo(new Kit().cyl(0.07, 0.07, 0.7, 0x9aa5a8, 0, 0.55, 0, 0, 0, 0, 8).cyl(0.14, 0.14, 0.2, 0x2a4f52, 0, 0.2, 0, 0, 0, 0, 8).build()), mats.metal());
      stem.position.set(x, 0.05, 20.7);
      s.group.add(stem);
      const sp = labelSprite(label, 1.1, undefined, 160, 48);
      sp.position.set(x, 1.62, 20.7);
      s.group.add(sp);
      s.pickable(w, onPick, label);
      return w;
    };
    const wIn = mkWheel(0x50c8c3, lx - 1.05, 'Entrada', () => toggleValve('inflow', i));
    const wOut = mkWheel(0xff7a4a, lx + 1.05, 'Desagüe', () => toggleValve('drain', i));
    valveWheels.push({ inW: wIn, outW: wOut });
    for (const [x, col] of [[lx - 1.05, 0x2f8f94], [lx + 1.05, 0xb5502b]] as const) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.6, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, metalness: 0.4 }));
      pipe.position.set(x, 0.32, 22.2);
      s.group.add(pipe);
      for (let d = 0; d < 5; d++) {
        const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: x < lx ? 0x9fe8e4 : 0xffb48a }));
        dot.visible = false;
        s.group.add(dot);
        dots.push({ m: dot, tank: i, kind: x < lx ? 'inflow' : 'drain', u: d / 5, x });
      }
    }
    for (const dir of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.34), new THREE.MeshStandardMaterial({ color: dir > 0 ? 0x3aa55a : 0xb5502b, roughness: 0.5, emissive: dir > 0 ? 0x1d5a2e : 0x5a2412, emissiveIntensity: 0.4 }));
      pad.position.set(lx + dir * 0.5, 1.08, 21.2);
      pad.add(new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), hitMat));
      s.group.add(pad);
      s.pickable(pad, () => bump(i, dir * 10), dir > 0 ? 'Subir 0,1 m' : 'Bajar 0,1 m');
      const sp = labelSprite(dir > 0 ? '+' : '−', 0.5, undefined, 64, 64);
      sp.position.set(lx + dir * 0.5, 1.55, 21.2);
      s.group.add(sp);
    }
  }

  // Circuito experimental (datos experimentales, separados de los oficiales)
  const exp = new DataCircuit({ levels: [...getState().progress.exp], postDepth: 9, labels: 'value', nodeColor: 0xe8b763 });
  const tb = table(21, 3.4, 1.1, 0x2a4f52);
  s.add(tb, 0, 13.6);
  s.col(0, 13.6, 21.4, 3.6, 1.2);
  s.addCircuit(exp, -9.45, 13.6, 4.0, 0.35);

  // Vagoneta de pruebas (se usa para recorrer el circuito modificado)
  const cart = buildCart();
  cart.root.scale.setScalar(0.35);
  cart.root.rotation.y = Math.PI / 2;
  s.group.add(cart.root);
  cart.root.userData.spin = cart.spin;
  const parkPos = () => {
    const n = exp.world(0, new THREE.Vector3(), false);
    return n;
  };
  s.updaters.push(() => {
    if (cart.root.userData.riding) return;
    const n = parkPos();
    cart.root.position.set(n.x - 2.45 - s.st.cx, n.y - s.st.y, n.z - s.st.cz);
    cart.root.rotation.set(0, Math.PI / 2, 0);
  });
  s.interact('ride', 'Vagoneta de pruebas · recorrer circuito', -14.5, 10.8, 3.2, () => ctx.startRide(exp, cart.root, s.group.position), undefined, 3);

  // Mesa holográfica (consola de laboratorio)
  const con = consoleDesk(3.4, 0x50c8c3, true);
  s.add(con.group, -21.5, 8, 0, 0.3);
  s.col(-21.5, 8, 3.6, 1.2, 3);
  s.interact('holo', 'Mesa holográfica y experimentos', -20.5, 5.6, 3.4, () => openPanel('s4_lab'), 's4_e5', 3.9);
  const hd = holoDisc(1.2, 0x50c8c3);
  s.add(hd.group, 21, 9);
  s.updaters.push((_d, t) => {
    hd.ring.rotation.y = t;
    con.mat.opacity = 0.65 + Math.sin(t * 2.2) * 0.1;
  });
  s.add(crate(1.1), 22, 24);
  s.col(22, 24, 1.3, 1.3, 1.5);
  s.add(pole(3, 0x2a4f52, 0.08), 8, 5);

  // Actualización inmediata de depósitos, etiquetas y circuito
  s.updaters.push((dt, t) => {
    const levels = getState().progress.exp;
    exp.setLevels(levels);
    tanks.forEach((tk, i) => {
      const cm = levels[i];
      tk.vis = damp(tk.vis || cm, cm, 6, dt);
      tk.water.scale.y = Math.max(0.02, tk.vis / 100);
      tk.top.position.y = 0.5 + tk.water.scale.y + Math.sin(t * 3 + i) * 0.02;
      tk.top.rotation.y = t * 0.4 + i;
      tk.knob.rotation.y = -((cm - 150) / 300) * 4.2 + 0.4;
      const txt = `${DAYS_SHORT[i]} ${fmtM(cm, { unit: false })}`;
      if (txt !== tk.txt) {
        tk.txt = txt;
        setSpriteText(tk.label, txt, undefined, 200, 72);
      }
    });
  });

  /* Física de válvulas: entrada abierta sube 0,1 m cada 0,25 s; desagüe abierto baja 0,1 m; ambas = se compensan. */
  s.updaters.push((dt, t) => {
    const m = getMech('s4');
    const inf: boolean[] = m.inflow ?? [];
    const drn: boolean[] = m.drain ?? [];
    valveWheels.forEach((w, i) => {
      if (inf[i]) w.inW.rotation.z -= dt * 3;
      if (drn[i]) w.outW.rotation.z += dt * 3;
    });
    for (const d of dots) {
      const open = d.kind === 'inflow' ? inf[d.tank] : drn[d.tank];
      d.m.visible = !!open;
      if (!open) continue;
      d.u = (d.u + dt * 0.7) % 1;
      const u = d.kind === 'inflow' ? d.u : 1 - d.u;
      d.m.position.set(d.x, 0.32 + Math.sin(t * 8 + d.u * 6) * 0.02, 19.9 + u * 4.6);
    }
    stepValves(dt);
  });

  const gate = s.gate(25);
  s.sync = (animated) => gate.set(s.complete(), animated);
  s.sync(false);
  return s;
}
