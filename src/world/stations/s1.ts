import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, labelSprite, damp } from '../../engine/kit';
import { OFFICIAL_CM } from '../../data/riverData';
import { discover, getState, openPanel, say } from '../../core/state';
import { crate, consoleDesk, holoDisc, solarPanel, table, tank, pole } from '../props';
import { StationBase, type StationCtx } from './common';
import { buildMirador, MIRADOR } from './mirador';

/** Estación 1 · Base Sinú: centro de operaciones junto al río. */
export function buildS1(ctx: StationCtx): StationBase {
  const s = new StationBase(0, ctx);
  s.deck(false);

  // Mirador independiente del pabellón científico, unido a la Base por una pasarela peatonal.
  const mk = new Kit().box(18, 1.2, 27.6, 0x725638, -35, -0.6, 16.2);
  for (let x = -43; x < -26; x += 1.2) mk.box(0.035, 0.025, 27.6, 0x503e2c, x, 0.01, 16.2);
  for (const z of [2.7, 29.7]) {
    mk.box(18, 0.11, 0.12, 0x2a4f52, -35, 1.05, z);
    for (let x = -43; x <= -27; x += 4) mk.box(0.12, 1.1, 0.12, 0x6c533b, x, 0.55, z);
  }
  // baranda oeste con apertura para el sendero que viene del mirador (z 8.6–13)
  mk.box(0.12, 0.11, 5.9, 0x2a4f52, -43.7, 1.05, 5.65).box(0.12, 0.11, 16.7, 0x2a4f52, -43.7, 1.05, 21.35);
  for (const z of [4, 8, 13.4, 17, 21, 25, 29]) mk.box(0.12, 1.1, 0.12, 0x6c533b, -43.7, 0.55, z);
  mk.box(0.16, 1.6, 0.16, 0xe8b763, -43.7, 0.8, 8.5).box(0.16, 1.6, 0.16, 0xe8b763, -43.7, 0.8, 13.1);
  // Plaza de entrada: letrero y el inicio del sendero que llega desde el mirador científico (zona independiente al oeste)
  mk.box(0.45, 1.6, 0.45, 0x2a4f52, -29, 0.8, 8);
  s.group.add(mesh(shareGeo(mk.build()), mats.metal(), ctx.q.shadows, true));

  // V6 · Mirador científico independiente: instrumento de monitoreo, sendero de madera y puente (ver mirador.ts)
  const mir = buildMirador(s);
  s.interact('mirador', 'Activar el instrumento de monitoreo', MIRADOR.instrument.x, MIRADOR.instrument.z + 3.4, 3.3, () => {
    if (discover('registros')) {
      ctx.sfx('scan'); ctx.droneMode('celebrate', 2); ctx.sparks(mir.holoPos, 0x50c8c3, 18);
    }
  });

  // V6 · encuadres de cámara para los paneles acoplados (el escenario sigue visible junto al instrumento)
  s.focusPts.sensor = { cam: [9.6, 3.6, 3.4], look: [14, 4.4, 9.5] };
  s.focusPts.ruler = { cam: [16.8, 3.4, 4.6], look: [20.8, 3.5, 10] };
  s.focusPts.records = { cam: [-10.5, 3.8, 14.2], look: [-10.5, 1.4, 21.5] };
  s.focusPts.terminal = { cam: [-5, 3.2, 20.2], look: [-5, 2.0, 27.2] };

  // Pabellón científico: madera, metal y cristal
  const pk = new Kit();
  pk.box(18, 0.2, 12, 0x7a5c3c, 0, 0.1, 23);
  for (const x of [-14, 4]) for (const z of [17.2, 28.8]) pk.box(0.5, 6, 0.5, 0x6b4a2e, x, 3, z).box(0.6, 0.15, 0.6, 0xe8b763, x, 0.3, z).box(0.6, 0.15, 0.6, 0xe8b763, x, 5.9, z);
  pk.box(19.6, 0.3, 13.6, 0x2a4f52, -5, 6.15, 23, -0.06, 0, 0).box(19.8, 0.1, 13.8, 0xe8b763, -5, 6.0, 23, -0.06, 0, 0);
  pk.box(18, 6, 0.3, 0x1b2a2e, -5, 3, 29.1).box(18, 0.2, 0.32, 0x50c8c3, -5, 5.2, 29.1).box(18, 0.2, 0.32, 0x50c8c3, -5, 1.2, 29.1);
  pk.box(0.2, 4.4, 11.4, 0x2a4f52, -14, 2.4, 23).box(0.2, 0.2, 11.4, 0xe8b763, -14, 4.6, 23);
  s.group.add(mesh(shareGeo(pk.build()), mats.metal(), ctx.q.shadows, true));
  const glassSide = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.8, 10.8), mats.glass());
  glassSide.position.set(-14, 2.6, 23);
  s.group.add(glassSide);
  s.col(-14, 23, 0.6, 12, 5);
  for (const x of [-14, 4]) for (const z of [17.2, 28.8]) s.col(x, z, 0.7, 0.7, 6);
  // paneles solares sobre el techo
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const p = solarPanel(0.2);
    s.add(p, -12.5 + i * 2.9, 20 + j * 3.6, 6.35, 0);
    p.rotation.x = -0.06;
  }

  // Terminal científica
  const term = consoleDesk(3.2, 0x50c8c3, true);
  s.add(term.group, -5, 27.2, 0.2, Math.PI);
  s.col(-5, 27.2, 3.4, 1.2, 3);
  s.interact('terminal', 'Terminal científica', -5, 24.9, 3.2, () => openPanel('s1_terminal'), 's1_terminal', 3.8);
  // pantalla reactiva
  s.updaters.push((_dt, t) => (term.mat.opacity = 0.65 + Math.sin(t * 2) * 0.08));

  // Mesa de registros con siete tarjetas
  const tb = table(4.2, 1.8, 1.1, 0x7a5c3c);
  s.add(tb, -10.5, 21.5);
  s.col(-10.5, 21.5, 4.4, 2, 1.2);
  const cards = new Kit();
  for (let i = 0; i < 7; i++) cards.box(0.42, 0.04, 0.6, i % 2 ? 0xf3eee0 : 0xe8b763, -1.35 + i * 0.45, 1.14, 0.05, 0, (i - 3) * 0.05, 0);
  s.add(mesh(shareGeo(cards.build()), mats.solid()), -10.5, 21.5);
  s.interact('records', 'Mesa de registros', -10.5, 19, 3, () => openPanel('s1_records'), 's1_records', 2.6);

  // Sensor de nivel con columna de agua animada
  const sensor = new THREE.Group();
  sensor.add(mesh(shareGeo(new Kit().box(1.6, 0.4, 1.6, 0x2a4f52, 0, 0.2, 0).cyl(0.14, 0.18, 6, 0x9aa5a8, 0, 3.4, 0).box(1.1, 0.9, 0.7, 0x1b2a2e, 0, 6.4, 0).box(0.9, 0.12, 0.72, 0x50c8c3, 0, 6.6, 0.0).box(0.06, 0.06, 1.8, 0x9aa5a8, 0, 5.6, 0.0, 0, Math.PI / 2, 0).build()), mats.metal()));
  const tube = tank(0.45, 4.2, true);
  tube.group.position.set(0, 0, 1.4);
  sensor.add(tube.group);
  const cups = mesh(shareGeo(new Kit().box(0.7, 0.05, 0.05, 0xe8b763).box(0.05, 0.05, 0.7, 0xe8b763).sphere(0.1, 0xf3eee0, 0.35, 0, 0).sphere(0.1, 0xf3eee0, -0.35, 0, 0).sphere(0.1, 0xf3eee0, 0, 0, 0.35).sphere(0.1, 0xf3eee0, 0, 0, -0.35).build()), mats.metal());
  cups.position.set(0, 7.0, 0);
  sensor.add(cups);
  const sp = solarPanel(0.5);
  sp.scale.setScalar(0.5);
  sp.position.set(0.6, 5.9, -0.8);
  sensor.add(sp);
  s.add(sensor, 14, 9);
  s.col(14, 9, 1.8, 1.8, 7);
  s.col(14, 10.4, 1.4, 1.4, 5);
  s.interact('sensor', 'Sensor de nivel', 14, 6.8, 3.2, () => openPanel('s1_sensor'), 's1_sensor', 8);

  // Regla graduada junto a un depósito de agua
  const ruler = new THREE.Group();
  const rk = new Kit().box(0.3, 6.4, 0.9, 0xf3eee0, 0, 3.4, 0).box(1, 0.3, 1.2, 0x2a4f52, 0, 0.15, 0);
  for (let i = 0; i <= 20; i++) rk.box(i % 5 === 0 ? 0.5 : 0.3, 0.05, 0.1, i % 5 === 0 ? 0x122d30 : 0x537b46, 0.3, 0.5 + i * 0.3, 0.2);
  ruler.add(mesh(shareGeo(rk.build()), mats.solid()));
  for (const [v, y] of [[2, 1.1], [3, 4.1], [4, 7.1]] as [number, number][]) {
    const l = labelSprite(`${v} m`, 1.2, undefined, 128, 64);
    l.position.set(0.9, y - 0.5, 0.2);
    ruler.add(l);
  }
  s.add(ruler, 20.5, 10);
  s.col(20.5, 10, 1.2, 1.4, 7);
  const basin = tank(1.0, 6.6, true);
  s.add(basin.group, 23, 10.4);
  s.col(23, 10.4, 2.6, 2.6, 5);
  s.interact('ruler', 'Regla graduada', 20.5, 7.4, 3.2, () => openPanel('s1_ruler'), 's1_ruler', 8);

  // Terminal de diagnóstico: dos depósitos de referencia y consola holográfica
  const dg = consoleDesk(3, 0xe8b763, true);
  s.add(dg.group, -7, 11.4, 0.2, Math.PI);
  s.col(-7, 11.4, 3.2, 1.2, 3);
  for (const dx of [-3.2, 3.2]) {
    const t2 = tank(0.55, 2.4, true);
    s.add(t2.group, -7 + dx, 11.4);
    s.col(-7 + dx, 11.4, 1.3, 1.3, 2.4);
  }
  s.interact('diag', 'Terminal de diagnóstico', -7, 8.9, 3.4, () => openPanel('s1_diag'), 's1_diag', 3.6);
  s.updaters.push((_dt, t) => (dg.mat.opacity = 0.65 + Math.sin(t * 2.3 + 1) * 0.08));

  // Muelle del dron
  const dock = holoDisc(1.3, 0x50c8c3);
  s.add(dock.group, -19, 8);
  s.interact('drone', 'Dron SINU-01', -19, 8, 3.6, () => openPanel('drone'), undefined, 2.2);
  s.updaters.push((_d, t) => (dock.ring.rotation.y = t));

  // Props: cajas, antena, banco, paneles solares en el campo
  s.add(crate(1.2), -23, 14);
  s.add(crate(1.0, 0x4a6b4a), -21.6, 14.4, 0, 0.4);
  s.add(crate(0.9), -22.6, 14.1, 1.2, 0.2);
  s.col(-22.5, 14.2, 3, 2, 2.5);
  const ant = new THREE.Group();
  ant.add(mesh(shareGeo(new Kit().cyl(0.1, 0.3, 9, 0x9aa5a8, 0, 4.5, 0).box(2.2, 0.08, 0.08, 0x50c8c3, 0, 7.5, 0).box(1.6, 0.08, 0.08, 0x50c8c3, 0, 8.5, 0).cone(0.6, 0.4, 0xe8b763, 0, 9.1, 0).build()), mats.metal()));
  s.add(ant, 22, 26);
  s.col(22, 26, 1, 1, 9);
  for (let i = 0; i < 3; i++) s.add(solarPanel(0.5), 11 + i * 3, 26.5);
  s.col(14.5, 26.5, 9, 1.5, 1.6);
  s.add(pole(2.5, 0x2a4f52, 0.05), 6, 5);

  // Compuerta de salida ferroviaria
  const gate = s.gate(25);

  const lvl = { v: 240 };
  s.updaters.push((dt, t) => {
    const cm = OFFICIAL_CM[Math.floor(t / 3.5) % 7];
    lvl.v = damp(lvl.v, cm, 2, dt);
    const h = lvl.v / 100 * 0.62;
    for (const w of [tube, basin]) {
      if (w.water) w.water.scale.y = w === tube ? h * 0.7 : h * 1.0;
      if (w.top && w.water) w.top.position.y = 0.5 + w.water.scale.y;
    }
    cups.rotation.y = t * 3;
    // la regla del depósito: altura proporcional
    if (basin.water) basin.water.scale.y = Math.max(0.2, lvl.v / 100 * 1.4);
    if (basin.top && basin.water) basin.top.position.y = 0.5 + basin.water.scale.y;
  });

  s.sync = (animated) => gate.set(s.complete(), animated);
  s.sync(false);
  return s;
}
