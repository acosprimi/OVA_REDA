import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, labelSprite } from '../../engine/kit';
import { OFFICIAL_CM } from '../../data/riverData';
import { getState, openPanel } from '../../core/state';
import { getMech } from '../../core/mech';
import { DataCircuit } from '../circuit';
import { consoleDesk, crate, holoDisc, pole, solarPanel, table } from '../props';
import { buildCart } from '../models';
import { StationBase, type StationCtx } from './common';

/** Estación 3 · Circuito de variaciones: plataforma elevada con escáner de tramos. */
export function buildS3(ctx: StationCtx): StationBase {
  const s = new StationBase(2, ctx);
  s.deck(true);

  // Pórtico del escáner sobre la vía
  const gk = new Kit();
  for (const z of [-2.7, 2.7]) gk.box(0.5, 6.4, 0.5, 0x2a4f52, 0, 3.0, z).box(0.8, 0.2, 0.8, 0xe8b763, 0, -0.1, z);
  gk.box(0.6, 0.6, 6.4, 0x1b2a2e, 0, 6.4, 0).box(0.7, 0.1, 6.4, 0x50c8c3, 0, 6.75, 0).box(1.4, 0.5, 1.4, 0xe8b763, 0, 5.9, 0);
  s.group.add(mesh(shareGeo(gk.build()), mats.metal(), ctx.q.shadows, true));
  const sweep = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5.6, 16, 1, true).translate(0, -2.8, 0), mats.glowSoft(0x50c8c3, 0.16));
  sweep.position.set(0, 5.6, 0);
  s.group.add(sweep);

  // Mesa holográfica con maqueta del circuito
  const tb = table(13, 3, 1.1, 0x2a4f52);
  s.add(tb, 0, 17);
  s.col(0, 17, 13.4, 3.2, 1.2);
  const holo = new DataCircuit({ levels: [...OFFICIAL_CM], postDepth: 3, labels: 'day', nodeColor: 0xe8b763 });
  s.addCircuit(holo, -4.86, 17, 2.0, 0.18);
  /* V3 · vagoneta del escáner sobre la maqueta: su posición, los tramos recorridos y las marcas A/B vienen del panel (mech 's3') */
  const scanCart = buildCart();
  const pivot = new THREE.Group();
  scanCart.root.rotation.y = Math.PI / 2;
  pivot.add(scanCart.root);
  holo.group.add(pivot);
  const trailMat = new THREE.MeshBasicMaterial({ color: 0xe8b763, transparent: true, opacity: 0.85 });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const trails = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(unitBox, trailMat); m.visible = false; holo.group.add(m); return m; });
  const markGeo = new THREE.SphereGeometry(0.55, 12, 8);
  const markA = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: 0xe8b763 }));
  const markB = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: 0x9fe8e4 }));
  const labA = labelSprite('A', 2.2, '#E8B763', 128, 128);
  const labB = labelSprite('B', 2.2, '#9fe8e4', 128, 128);
  for (const o of [markA, markB, labA, labB]) { o.visible = false; holo.group.add(o); }
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();
  let cartPos = 0;
  s.focusPts.holo = { cam: [0, 4.4, 10.8], look: [0, 2.5, 17] };
  s.updaters.push((dt) => {
    const m = getMech('s3');
    const target = Math.max(0, Math.min(6, m.pos ?? 0));
    cartPos += (target - cartPos) * Math.min(1, dt * 10);
    const i = Math.min(5, Math.floor(cartPos));
    const f = cartPos - i;
    holo.local(i, pa, true);
    holo.local(i + 1, pb, true);
    pivot.position.lerpVectors(pa, pb, f);
    pivot.rotation.z = Math.atan2(pb.y - pa.y, pb.x - pa.x);
    const lo: number[] = m.lo ?? [];
    const hi: number[] = m.hi ?? [];
    for (let k = 0; k < 6; k++) {
      const f0 = Math.max(k, lo[k] ?? 9);
      const f1 = Math.min(k + 1, hi[k] ?? -9);
      const tr = trails[k];
      tr.visible = f1 > f0;
      if (!tr.visible) continue;
      holo.local(k, pa, true);
      holo.local(k + 1, pb, true);
      const len = pa.distanceTo(pb);
      const ang = Math.atan2(pb.y - pa.y, pb.x - pa.x);
      const mid = ((f0 + f1) / 2 - k) * len;
      tr.position.set(pa.x + Math.cos(ang) * mid, pa.y + Math.sin(ang) * mid + 0.45, 0);
      tr.rotation.z = ang;
      tr.scale.set((f1 - f0) * len, 0.22, 0.9);
    }
    const mk = (idx: number | null, ball: THREE.Mesh, lab: THREE.Sprite) => {
      ball.visible = lab.visible = idx !== null && idx !== undefined;
      if (!ball.visible) return;
      holo.local(idx as number, pa, true);
      ball.position.set(pa.x, pa.y + 1.7, 0);
      lab.position.set(pa.x, pa.y + 3.1, 0);
    };
    mk(m.a, markA, labA);
    mk(m.b, markB, labB);
  });
  const hd = holoDisc(1.0, 0x50c8c3);
  s.add(hd.group, -7.5, 21);
  s.add(hd.group.clone(), 7.5, 21);

  // Escáner de variaciones (consola)
  const con = consoleDesk(3.6, 0xe8b763, true);
  s.add(con.group, 0, 9.4, 0, Math.PI);
  s.col(0, 9.4, 3.8, 1.2, 3);
  s.interact('scanner', 'Escáner de variaciones', 0, 7.2, 3.4, () => openPanel('s3_scanner'), 's3_scan', 4);
  s.updaters.push((_d, t) => (con.mat.opacity = 0.6 + Math.sin(t * 3) * 0.1));

  // Tablero de tasas de variación
  const bk = new Kit().box(8, 4.2, 0.25, 0x0d1a1c, 0, 3.2, 0).box(8.3, 0.25, 0.4, 0xe8b763, 0, 5.4, 0).box(8.3, 0.25, 0.4, 0xe8b763, 0, 1.1, 0).box(0.3, 1.4, 0.3, 0x2a4f52, -3.6, 0.7, 0).box(0.3, 1.4, 0.3, 0x2a4f52, 3.6, 0.7, 0);
  const board = new THREE.Group();
  board.add(mesh(shareGeo(bk.build()), mats.metal()));
  const f1 = labelSprite('Variación = final − inicial', 6.6, undefined, 1024, 128);
  f1.position.set(0, 3.9, -0.25);
  const f2 = labelSprite('Tasa media = variación / tiempo', 6.6, '#E8B763', 1024, 128);
  f2.position.set(0, 2.6, -0.25);
  board.add(f1, f2);
  s.add(board, 15, 14, 0, 0.35);
  s.col(15, 14, 7, 1, 6);
  s.interact('rates', 'Tablero de tasas de variación', 14, 10.8, 3.6, () => openPanel('s3_rates'), 's3_rate', 5.6);

  // Torre de monitoreo, paneles y cajas
  const tw = new THREE.Group();
  tw.add(mesh(shareGeo(new Kit().cyl(0.15, 0.4, 10, 0x9aa5a8, 0, 5, 0).box(1.6, 0.9, 1.6, 0x1b2a2e, 0, 10.3, 0).cone(0.9, 0.5, 0xe8b763, 0, 11, 0).box(2.6, 0.06, 0.06, 0x50c8c3, 0, 9.4, 0).build()), mats.metal()));
  s.add(tw, -20, 24);
  s.col(-20, 24, 1.2, 1.2, 10);
  for (let i = 0; i < 3; i++) s.add(solarPanel(0.5), 12 + i * 3, 25);
  s.col(15, 25, 9, 1.5, 1.6);
  s.add(crate(1.1), 21, 8);
  s.col(21, 8, 1.3, 1.3, 1.5);
  s.updaters.push((_d, t) => {
    sweep.position.z = Math.sin(t * 1.4) * 2.4;
    sweep.rotation.x = Math.sin(t * 1.4) * 0.35;
    const h = getState().highlightSeg;
    ctx.mainCircuit.highlight(h, 0xe8b763);
    holo.highlight(h, 0xe8b763);
  });

  const gate = s.gate(25);
  s.sync = (animated) => gate.set(s.complete(), animated);
  s.sync(false);
  const baseDispose = s.dispose.bind(s);
  s.dispose = () => {
    ctx.mainCircuit.highlight(null);
    baseDispose();
  };
  return s;
}
