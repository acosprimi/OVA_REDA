import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, labelSprite } from '../../engine/kit';
import { canOpenS7, getState, isDone, openPanel, say, setState, stationComplete } from '../../core/state';
import { RIVER_HW, ST, WAYPOINTS_A, WAYPOINTS_B, riverZ, STATION_NAMES } from '../layout';
import { consoleDesk, crate, holoDisc, pole, table } from '../props';
import { StationBase, type StationCtx } from './common';

/** Estación 6 · Observatorio del Sinú: plataforma elevada con cúpula, mapa holográfico y consolas de informe. */
export function buildS6(ctx: StationCtx): StationBase {
  const s = new StationBase(5, ctx);
  s.deck(true);

  // Cúpula panorámica sobre columnas
  const cx = 0;
  const cz = 22;
  const rad = 7.5;
  const k = new Kit();
  k.cyl(rad + 0.3, rad + 0.5, 0.4, 0x2a4f52, cx, 0.2, cz, 0, 0, 0, 20).cyl(rad, rad, 0.1, 0x7a5c3c, cx, 0.45, cz, 0, 0, 0, 20);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.box(0.45, 5.4, 0.45, 0x2a4f52, cx + Math.cos(a) * rad, 2.9, cz + Math.sin(a) * rad).box(0.6, 0.2, 0.6, 0xe8b763, cx + Math.cos(a) * rad, 0.5, cz + Math.sin(a) * rad);
  }
  k.cyl(rad + 0.2, rad + 0.2, 0.35, 0x1b2a2e, cx, 5.7, cz, 0, 0, 0, 20).cyl(rad + 0.25, rad + 0.25, 0.1, 0x50c8c3, cx, 5.95, cz, 0, 0, 0, 20);
  // telescopio sobre trípode
  k.cyl(0.12, 0.12, 2.2, 0x9aa5a8, cx + 0.6, 1.6, cz + 0.5, 0.2, 0, 0.1).cyl(0.1, 0.1, 2.2, 0x9aa5a8, cx - 0.6, 1.6, cz + 0.5, 0.2, 0, -0.1).cyl(0.1, 0.1, 2.2, 0x9aa5a8, cx, 1.6, cz - 0.6, -0.2, 0, 0);
  k.cyl(0.35, 0.3, 3.4, 0xf3eee0, cx, 3.3, cz, 0, 0, 0.8).cyl(0.4, 0.4, 0.3, 0xe8b763, cx + 1.25, 4.5, cz, 0, 0, 0.8).cyl(0.28, 0.28, 0.4, 0x1b2a2e, cx - 1.1, 2.1, cz, 0, 0, 0.8);
  s.group.add(mesh(shareGeo(k.build()), mats.metal(), ctx.q.shadows, true));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(rad + 0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mats.glass());
  dome.position.set(cx, 6.0, cz);
  s.group.add(dome);
  const ribs = new Kit();
  for (let i = 0; i < 6; i++) ribs.torus(rad + 0.12, 0.07, 0x2a4f52, 0, 0, 0, 0, (i * Math.PI) / 6, 0, 20);
  const ribMesh = mesh(shareGeo(ribs.build()), mats.metal(), false, false);
  ribMesh.position.set(cx, 6.0, cz);
  ribMesh.scale.set(1, 1, 1);
  s.group.add(ribMesh);
  s.col(cx, cz, 2.2, 2.2, 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    s.col(cx + Math.cos(a) * rad, cz + Math.sin(a) * rad, 0.8, 0.8, 6);
  }

  // Consolas de informe y argumentación
  const claim = consoleDesk(3, 0x50c8c3, true);
  s.add(claim.group, -14, 12, 0, Math.PI);
  s.col(-14, 12, 3.2, 1.2, 3);
  s.interact('claim', 'Consola de argumentación', -14, 9.8, 3.4, () => openPanel('s6_claim'), 's6_claim', 4);
  const rep = consoleDesk(3, 0xe8b763, true);
  s.add(rep.group, 14, 12, 0, Math.PI);
  s.col(14, 12, 3.2, 1.2, 3);
  s.interact('report', 'Informe científico final', 14, 9.8, 3.4, () => openPanel('s6_report'), 's6_report', 4);
  const expl = consoleDesk(3, 0x7ee08a, true);
  s.add(expl.group, -14, 18, 0, Math.PI);
  s.col(-14, 18, 3.2, 1.2, 3);
  s.interact('explain', 'Mesa de informe argumentado', -14, 15.8, 3.4, () => openPanel('s6_explain'), 's6_explain', 4);
  const post = consoleDesk(3, 0x50c8c3, true);
  s.add(post.group, 14, 18, 0, Math.PI);
  s.col(14, 18, 3.2, 1.2, 3);
  s.interact('post', 'Verificación final', 14, 15.8, 3.4, () => openPanel('s6_post'), 's6_post', 4);

  /* V4 · Portal al Centro de modelación matemática (Estación 7, opcional y formativa):
     disponible al terminar el recorrido principal; nunca lo bloquea ni modifica su evaluación. */
  const portal = consoleDesk(3.4, 0xe8b763, true);
  s.add(portal.group, -21, 15, 0, Math.PI);
  s.col(-21, 15, 3.4, 1.2, 3);
  const halo7 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 8, 28), mats.glowSoft(0xe8b763, 0.5));
  halo7.position.set(-21, 3.1, 15);
  s.group.add(halo7);
  s.updaters.push((_d, t) => {
    const open = canOpenS7(getState().progress);
    halo7.rotation.z = t * (open ? 0.9 : 0.15);
    (halo7.material as THREE.MeshBasicMaterial).opacity = open ? 0.55 + Math.sin(t * 3) * 0.2 : 0.16;
  });
  s.interact('s7portal', 'Centro de modelación matemática (Estación 7)', -21, 12.8, 2.6, () => {
    if (!canOpenS7(getState().progress)) {
      say('Este portal lleva al Centro de modelación matemática. Se abrirá cuando termines el recorrido principal y entregues tu informe: es una estación de profundización, no un requisito.', { topic: 's7', priority: 2, key: 's7-locked', cooldown: 30000 });
      return;
    }
    openPanel('s7');
  }, undefined, 2.6);
  s.updaters.push((_d, t) => {
    claim.mat.opacity = 0.65 + Math.sin(t * 2.4) * 0.08;
    rep.mat.opacity = 0.65 + Math.sin(t * 2.1 + 1) * 0.08;
    expl.mat.opacity = 0.65 + Math.sin(t * 2.7) * 0.08;
    post.mat.opacity = 0.65 + Math.sin(t * 1.9 + 2) * 0.08;
  });

  // Mesa de mapa holográfico: recorrido de la expedición y río (escala reducida)
  const tb = table(10, 5.4, 1.1, 0x2a4f52);
  s.add(tb, 0, 9);
  s.col(0, 9, 10.4, 5.6, 1.2);
  const mapG = new THREE.Group();
  mapG.position.set(0, 1.25, 9);
  const toMap = (x: number, z: number, y: number) => new THREE.Vector3((x - 370) * 0.0125, y * 0.03, (z + 15) * 0.04);
  const trackPts = [...WAYPOINTS_A, ...WAYPOINTS_B].sort((a, b) => a[0] - b[0]).map((p) => toMap(p[0], p[1], p[2]));
  mapG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(trackPts), new THREE.LineBasicMaterial({ color: 0xe8b763 })));
  const riv: THREE.Vector3[] = [];
  for (let x = -100; x <= 840; x += 20) riv.push(toMap(x, riverZ(x), 0));
  mapG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(riv), new THREE.LineBasicMaterial({ color: 0x50c8c3 })));
  const mk = ST.map((st, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0x777777 }));
    m.position.copy(toMap(st.cx, st.cz, st.y)).add(new THREE.Vector3(0, 0.15, 0));
    mapG.add(m);
    const l = labelSprite(String(i + 1), 0.6, undefined, 96, 64);
    l.position.copy(m.position).add(new THREE.Vector3(0, 0.45, 0));
    mapG.add(l);
    return m;
  });
  s.group.add(mapG);
  s.interact('map', 'Mapa holográfico de la expedición', 0, 5.6, 3.2, () => setState((st) => ({ screen: 'map', prevMode: st.mode, mode: 'interacting' })), undefined, 2.6);

  // Faro de finalización
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 60, 14, 1, true).translate(0, 30, 0), mats.glowSoft(0x50c8c3, 0.22));
  beam.position.set(cx, 6.3, cz);
  beam.visible = false;
  s.group.add(beam);
  const hd = holoDisc(1.2, 0xe8b763);
  s.add(hd.group, 21, 8);
  s.add(crate(1.1), -22, 26);
  s.col(-22, 26, 1.3, 1.3, 1.5);
  s.add(pole(3, 0x2a4f52, 0.08), 8, 4.5);
  let spark = 0;
  s.updaters.push((dt, t) => {
    hd.ring.rotation.y = t;
    const p = getState().progress;
    mk.forEach((m, i) => {
      const c = stationComplete(p, i) ? 0x7ee08a : i <= p.unlocked ? 0xe8b763 : 0x777777;
      (m.material as THREE.MeshBasicMaterial).color.setHex(c);
      m.scale.setScalar(i === p.station ? 1.3 + Math.sin(t * 5) * 0.2 : 1);
    });
    const fin = isDone(p, 's6_claim');
    beam.visible = fin;
    if (fin) {
      spark -= dt;
      if (spark < 0) {
        spark = 0.9;
        ctx.sparks(s.w(cx + (Math.random() - 0.5) * 8, cz + (Math.random() - 0.5) * 8, 9), Math.random() > 0.5 ? 0xe8b763 : 0x50c8c3, 18);
      }
    }
  });
  void RIVER_HW;
  void STATION_NAMES;
  return s;
}
