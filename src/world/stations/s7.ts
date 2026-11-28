import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, labelSprite, setSpriteText, damp } from '../../engine/kit';
import { getState, openPanel, say } from '../../core/state';
import { getMech } from '../../core/mech';
import { S7_INIT, adjust, type S7Bag } from '../../core/s7ctl';
import { LEVELS7, levelDone, levelUnlocked } from '../../data/station7';
import { RAIL, axisOfSymmetry, evalQ, fitScale, fmt2, formulaText, kindOf, railXY, sampleFn, vertex } from '../../data/functions';
import { OFFICIAL_CM } from '../../data/riverData';
import { dataPlan, modelPlan } from '../../data/tracer';
import { ST7, STATION7_NAME } from '../layout';
import { FnRail } from '../fnrail';
import { consoleDesk, holoDisc, pole, table, crate } from '../props';
import { buildCart } from '../models';
import { StationBase, type StationCtx } from './common';

/**
 * Estación 7 (opcional) · Centro de modelación matemática.
 * Mesa de modelación con un riel de FUNCIÓN (violeta si es modelo, ámbar si son datos), tres reguladores (a, b, c) con mandos
 * manipulables en 3D, cinco consolas de desafío y la vagoneta trazadora. El escenario lee el estado vivo del mech 's7'.
 */
export function buildS7(ctx: StationCtx): StationBase {
  const s = new StationBase(6, ctx, ST7, STATION7_NAME);
  s.deck(true);

  // Estructura: arcos de cristal y vigas con franjas violeta (estética científica futurista)
  const k = new Kit();
  for (const x of [-25, 25]) for (const z of [5, 17, 29]) k.box(0.5, 9.5, 0.5, 0x2a4f52, x, 4.75, z).box(0.8, 0.2, 0.8, 0xb48cff, x, 0.3, z);
  k.box(51, 0.4, 27, 0x2d3a55, 0, 14.6, 17.5).box(51, 0.1, 27.2, 0xb48cff, 0, 14.85, 17.5);
  for (const x of [-25, 25]) for (const z of [5, 17, 29]) k.box(0.5, 5.2, 0.5, 0x2a4f52, x, 12, z);
  k.box(51, 0.5, 0.3, 0x2a4f52, 0, 0.5, 29.5).box(51, 0.3, 0.3, 0x50c8c3, 0, 13.8, 29.5);
  s.group.add(mesh(shareGeo(k.build()), mats.metal(), ctx.q.shadows, true));
  const wall = new THREE.Mesh(new THREE.BoxGeometry(51, 13, 0.1), mats.glass());
  wall.position.set(0, 7.3, 29.5);
  s.group.add(wall);
  for (const x of [-25, 25]) for (const z of [5, 17, 29]) s.col(x, z, 0.7, 0.7, 14);
  s.col(0, 29.4, 51, 0.5, 14);

  // Mesa de modelación y riel de función
  const tb = table(26, 3.4, 1.1, 0x2d3a55);
  s.add(tb, 0, 13.6);
  s.col(0, 13.6, 26.4, 3.6, 1.2);
  const rail = new FnRail();
  let SC = 0.4;
  rail.group.position.set(-(6 * RAIL.spacing * SC) / 2, 5.6, 13.6);
  rail.group.scale.setScalar(SC);
  s.group.add(rail.group);
  s.focusPts.model = { cam: [0, 6.2, 8.4], look: [0, 6.2, 18] };

  // Vagoneta trazadora (a escala de la mesa)
  const cart = buildCart();
  cart.root.scale.setScalar(0.4);
  cart.root.rotation.y = Math.PI / 2;
  s.group.add(cart.root);
  cart.root.userData.spin = cart.spin;

  const bag = () => ({ ...S7_INIT, ...getMech('s7') }) as unknown as S7Bag;
  const curPts = () => {
    const m = bag();
    if (m.curve === 'data') return { pts: OFFICIAL_CM.map((v, i) => ({ x: i, y: v / 100 })), q: null };
    return { pts: sampleFn(m.q, 0, 6, 12), q: m.q };
  };
  const planNow = () => {
    const m = bag();
    return m.curve === 'data'
      ? dataPlan(OFFICIAL_CM, 's7', 'Registros simulados (riel de datos por tramos)')
      : modelPlan(m.q, 's7', kindOf(m.q) === 'cuadratica' ? 'Modelo cuadrático' : kindOf(m.q) === 'lineal' ? 'Modelo lineal' : 'Modelo constante', formulaText(m.q));
  };
  const parkNode = new THREE.Vector3();
  s.interact('ride7', 'Vagoneta trazadora · recorrer el riel', -13.4, 10.8, 3.2, () => {
    if (bag().active && bag().waiting) { say('Primero registra tu predicción en la consola del desafío; luego podrás recorrer el riel para comprobarla.', { topic: 's7', key: 's7-ride-wait', cooldown: 6000 }); return; }
    ctx.startRide(rail, cart.root, s.group.position, planNow);
  }, undefined, 3);

  // Consolas de los cinco desafíos
  const beacons: { m: THREE.Mesh; i: number }[] = [];
  const cons: { mat: THREE.Material & { opacity: number } }[] = [];
  LEVELS7.forEach((lv, i) => {
    const lx = -16 + i * 8;
    const con = consoleDesk(3, 0xb48cff, true);
    s.add(con.group, lx, 8.4, 0, Math.PI);
    s.col(lx, 8.4, 3.2, 1.2, 3);
    cons.push(con as unknown as { mat: THREE.Material & { opacity: number } });
    s.interact(`lvl${lv.n}`, `Desafío ${lv.n} · ${lv.title}`, lx, 6.4, 3.3, () => {
      if (!levelUnlocked(getState().progress.s7, lv.id)) { say(`Primero completa el desafío ${lv.n - 1}: los desafíos son progresivos.`, { topic: 's7', key: 's7-prog', cooldown: 6000 }); return; }
      openPanel('s7_' + lv.id);
    }, undefined, 4);
    const bm = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), new THREE.MeshBasicMaterial({ color: 0x777777 }));
    bm.position.set(lx, 4.2, 8.4);
    s.group.add(bm);
    beacons.push({ m: bm, i });
    const sp = labelSprite(`${lv.n} · ${lv.short}`, 3.4, undefined, 320, 72);
    sp.position.set(lx, 3.2, 8.4);
    s.group.add(sp);
  });

  // Reguladores a, b, c (mandos 3D manipulables: con el panel abierto se pueden tocar/clicar)
  const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const knobGeo = shareGeo(new Kit().cyl(0.34, 0.34, 0.28, 0xb48cff, 0, 0, 0, 0, 0, 0, 12).box(0.07, 0.1, 0.34, 0x122d30, 0, 0.18, -0.12).build());
  const pedGeo = shareGeo(new Kit().box(1.7, 1.0, 1.0, 0x1b2a2e, 0, 0.5, 0).box(1.7, 0.08, 1.02, 0xb48cff, 0, 1.0, 0).build());
  const dials: { key: 'a' | 'b' | 'c'; knob: THREE.Mesh; label: THREE.Sprite; txt: string; pads: THREE.Mesh[]; lever: THREE.Mesh }[] = [];
  const KEYS: ('a' | 'b' | 'c')[] = ['a', 'b', 'c'];
  const NAMES = { a: 'a · curvatura', b: 'b · pendiente', c: 'c · altura inicial' } as const;
  const RANGE = { a: [-0.3, 0.3], b: [-1.5, 1.5], c: [1, 5] } as const;
  KEYS.forEach((key, i) => {
    const lx = -5 + i * 5;
    const ped = mesh(pedGeo, mats.metal());
    s.add(ped, lx, 21.2);
    s.col(lx, 21.2, 1.8, 1.1, 1.1);
    const knob = mesh(knobGeo, mats.metal());
    knob.position.set(lx, 1.15, 21.2);
    s.group.add(knob);
    const label = labelSprite(`${NAMES[key]} = 0`, 3.4, undefined, 360, 72);
    label.position.set(lx, 2.8, 21.2);
    s.group.add(label);
    const pads: THREE.Mesh[] = [];
    for (const dir of [-1, 1] as const) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), new THREE.MeshStandardMaterial({ color: dir > 0 ? 0x3aa55a : 0xb5502b, emissive: dir > 0 ? 0x1d5a2e : 0x5a2412, emissiveIntensity: 0.4 }));
      pad.position.set(lx + dir * 0.6, 1.1, 20.5);
      pad.add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), hitMat));
      s.group.add(pad);
      s.pickable(pad, () => { adjust(key, dir); }, `${key} ${dir > 0 ? '+' : '−'}`);
      const sp = labelSprite(dir > 0 ? '+' : '−', 0.6, undefined, 64, 64);
      sp.position.set(lx + dir * 0.6, 1.62, 20.5);
      s.group.add(sp);
      pads.push(pad);
    }
    // varilla indicadora (nivel del regulador)
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, 0.12), new THREE.MeshBasicMaterial({ color: 0xd9c4ff }));
    lever.position.set(lx, 1.7, 21.8);
    s.group.add(lever);
    dials.push({ key, knob, label, txt: '', pads, lever });
  });
  s.interact('regs', 'Reguladores del riel (a, b, c)', 0, 18.8, 3.4, () => { const l = [...LEVELS7].reverse().find((lv) => levelUnlocked(getState().progress.s7, lv.id)) ?? LEVELS7[0]; openPanel('s7_' + l.id); }, undefined, 2.6);

  // Portal de regreso al Observatorio
  const hd = holoDisc(1.6, 0xb48cff);
  s.add(hd.group, -21.5, 5.2);
  s.interact('back', 'Portal de regreso al Observatorio', -21.5, 5.2, 3, () => ctx.travel(5), undefined, 2.2);
  const hd2 = holoDisc(1.2, 0x50c8c3);
  s.add(hd2.group, 21.5, 5.2);
  s.add(crate(1.1), 22, 25);
  s.col(22, 25, 1.3, 1.3, 1.5);
  s.add(pole(3, 0x2a4f52, 0.08), 8, 5);

  // Cartel de la fórmula viva y vértice/eje de simetría (nivel 4)
  const formula = labelSprite('h(x) = …', 8, undefined, 768, 96);
  formula.position.set(0, 12.2, 17);
  s.group.add(formula);
  const axis = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
  const vtx = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe28a }));
  axis.visible = vtx.visible = false;
  rail.group.add(axis, vtx);

  let sig = '';
  let ftxt = '';
  let axisLo = 0.5;
  let axisHi = 5.5;
  s.updaters.push((dt, t) => {
    hd.ring.rotation.y = t;
    hd2.ring.rotation.y = -t;
    rail.update(dt, t);
    const m = bag();
    const riding = !!cart.root.userData.riding;
    // el riel NO cambia mientras la vagoneta circula
    const key = `${m.curve}|${m.q.a}|${m.q.b}|${m.q.c}`;
    if (!riding && key !== sig) {
      sig = key;
      const c = curPts();
      // maqueta reescalada de forma UNIFORME (misma proporción en x e y) para que quepa todo el riel; solo cuando la vagoneta no está en él
      const ys = c.pts.map((p) => p.y).concat(m.showData || m.curve === 'data' ? OFFICIAL_CM.map((v) => v / 100) : []);
      const lo = Math.min(...ys);
      const hi = Math.max(...ys);
      SC = fitScale(lo, hi, 0.4, 10.5);
      rail.group.scale.setScalar(SC);
      cart.root.scale.setScalar(SC);
      rail.group.position.set(-(6 * RAIL.spacing * SC) / 2, 1.8 - (lo - RAIL.hRef) * RAIL.yScale * SC, 13.6);
      rail.setCurve(c.pts, m.curve === 'data' ? 'data' : 'model', c.q);
      axisLo = lo; axisHi = hi;
    }
    if (!riding) {
      rail.setData(m.showData || m.curve === 'data' ? OFFICIAL_CM : null);
      rail.setMarks(m.a, m.b);
      const v = vertex(m.q);
      const show = m.level === 'l4' && m.curve === 'model' && !!v && v.x >= 0 && v.x <= 6;
      axis.visible = vtx.visible = show;
      if (show && v) {
        const ax = axisOfSymmetry(m.q)!;
        const lo = railXY(ax, axisLo).y;
        const hi = railXY(ax, axisHi).y;
        axis.position.set(ax * RAIL.spacing, (lo + hi) / 2, 0);
        axis.scale.set(1, hi - lo, 1);
        const P = railXY(v.x, v.y);
        vtx.position.set(P.x, P.y + 0.1, 0);
      }
      const txt = m.curve === 'data' ? 'Riel de datos: registros simulados (tramos rectos)' : formulaText(m.q);
      if (txt !== ftxt) { ftxt = txt; setSpriteText(formula, txt, m.curve === 'data' ? '#E8B763' : '#d9c4ff', 768, 96); }
    }
    // la vagoneta espera al comienzo del riel cuando no circula
    if (!riding) {
      const first = rail.world(0, evalQ(m.curve === 'data' ? { a: 0, b: 0, c: OFFICIAL_CM[0] / 100 } : m.q, 0), parkNode);
      cart.root.position.set(first.x - 6.2 * SC - s.st.cx, first.y - s.st.y, first.z - s.st.cz);
      cart.root.rotation.set(0, Math.PI / 2, 0);
    }
    // mandos 3D: giran según el valor; se atenúan si están bloqueados
    dials.forEach((d) => {
      const v = m.q[d.key];
      const [lo, hi] = RANGE[d.key];
      const u = (v - lo) / (hi - lo);
      d.knob.rotation.y = damp(d.knob.rotation.y, -(u - 0.5) * 4.6, 8, dt);
      d.lever.scale.y = damp(d.lever.scale.y, Math.max(0.05, 0.2 + u * 1.6), 8, dt);
      d.lever.position.y = 1.1 + d.lever.scale.y / 2;
      const off = m.active ? m.lock[d.key] : true;
      const col = off ? 0x555b66 : 0xb48cff;
      ((d.knob.material as THREE.Material) as THREE.MeshStandardMaterial).emissive?.setHex?.(off ? 0x000000 : 0x241347);
      void col;
      const txt = `${NAMES[d.key]} = ${fmt2(v)}${off ? ' (bloqueado)' : ''}`;
      if (txt !== d.txt) { d.txt = txt; setSpriteText(d.label, txt, off ? '#9aa5a8' : '#F3EEE0', 360, 72); }
    });
    // balizas de los desafíos: gris bloqueado · ámbar disponible · verde completado
    const p7 = getState().progress.s7;
    beacons.forEach(({ m: bm, i }) => {
      const lv = LEVELS7[i];
      const done = levelDone(p7, lv.id);
      const open = levelUnlocked(p7, lv.id);
      (bm.material as THREE.MeshBasicMaterial).color.setHex(done ? 0x7ee08a : open ? 0xe8b763 : 0x777777);
      bm.rotation.y = t * 1.5;
      bm.position.y = 4.2 + Math.sin(t * 2 + i) * 0.12;
    });
    cons.forEach((c, i) => { if (c.mat) c.mat.opacity = 0.65 + Math.sin(t * 2.2 + i) * 0.08; });
  });
  s.sync = () => undefined;
  return s;
}
