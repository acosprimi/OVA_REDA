import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, labelSprite, setSpriteText, damp } from '../../engine/kit';
import { DAYS_SHORT, fmtM } from '../../data/riverData';
import { getState, openPanel } from '../../core/state';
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

  const gate = s.gate(25);
  s.sync = (animated) => gate.set(s.complete(), animated);
  s.sync(false);
  return s;
}
