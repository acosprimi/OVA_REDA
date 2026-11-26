import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, labelSprite } from '../../engine/kit';
import { OFFICIAL_CM } from '../../data/riverData';
import { getState, openPanel } from '../../core/state';
import { DataCircuit } from '../circuit';
import { RobotArm, crate, crate2, consoleDesk, pieceGeo, table, pole } from '../props';
import { StationBase, type StationCtx } from './common';

type Phase = 'idle' | 'toBin' | 'down' | 'lift' | 'carry' | 'place' | 'home';

/** Estación 2 · Taller de coordenadas: brazos robóticos ensamblan el circuito a medida que se ubican los puntos. */
export function buildS2(ctx: StationCtx): StationBase {
  const s = new StationBase(1, ctx);
  s.deck(false);

  // Hangar de metal
  const hk = new Kit();
  for (const x of [-24, 24]) for (const z of [6, 17, 29]) hk.box(0.6, 8.5, 0.6, 0x2a4f52, x, 4.25, z).box(0.8, 0.2, 0.8, 0xe8b763, x, 0.3, z);
  hk.box(50, 0.5, 26, 0x3a5558, 0, 8.6, 17.5).box(50, 0.15, 26.2, 0xe8b763, 0, 8.9, 17.5);
  for (let x = -24; x <= 24; x += 6) hk.box(0.3, 0.3, 24, 0x2a4f52, x, 8.2, 17.5).box(0.12, 2.4, 0.12, 0x9aa5a8, x, 7.2, 12).box(0.8, 0.12, 0.3, 0xfff2c2, x, 6.0, 12);
  hk.box(50, 8.5, 0.4, 0x24393c, 0, 4.25, 29.4).box(50, 0.25, 0.42, 0x50c8c3, 0, 6.3, 29.4);
  // pizarra de ejes
  hk.box(13, 5.6, 0.1, 0x0d1a1c, 0, 3.6, 29.1).box(0.12, 4.4, 0.06, 0xe8b763, -5.2, 3.6, 29.0).box(10.2, 0.12, 0.06, 0xe8b763, 0, 1.6, 29.0);
  for (let i = 0; i < 7; i++) hk.box(0.3, 0.3, 0.06, 0x50c8c3, -4.6 + i * 1.5, 1.6 + [0, 0.5, 1.2, 0.8, 1.5, 1.0, 0.3][i] * 1.5 + 0.4, 28.95);
  s.group.add(mesh(shareGeo(hk.build()), mats.metal(), ctx.q.shadows, true));
  const ly = labelSprite('Días', 1.8, undefined, 160, 64);
  ly.position.set(0.4, 0.8, 28.9);
  s.group.add(ly);
  const lx = labelSprite('Nivel (m)', 2.4, undefined, 200, 64);
  lx.position.set(-6.6, 5.2, 28.9);
  s.group.add(lx);
  for (const x of [-24, 24]) for (const z of [6, 17, 29]) s.col(x, z, 0.8, 0.8, 9);

  // Banco de ensamblaje con maqueta del circuito (misma geometría que el circuito oficial)
  const bench = table(19, 3.2, 1.1, 0x7a5c3c);
  s.add(bench, 0, 15.2);
  s.col(0, 15.2, 19.4, 3.4, 1.2);
  const mini = new DataCircuit({ levels: [...OFFICIAL_CM], postDepth: 3, labels: 'day' });
  s.addCircuit(mini, -8.1, 15.2, 2.0, 0.3);

  // Riel guía y brazos
  const rail = mesh(shareGeo(new Kit().box(40, 0.3, 0.5, 0x9aa5a8, 0, 0.15, 0).box(40, 0.08, 0.3, 0x50c8c3, 0, 0.32, 0).build()), mats.metal());
  s.add(rail, 0, 20);
  const rail2 = rail.clone();
  s.add(rail2, 0, 21.8);
  const arms = [new RobotArm(), new RobotArm()];
  const slideZ = [20, 21.8];
  arms.forEach((a, i) => {
    s.add(a.group, i === 0 ? -12 : 12, slideZ[i]);
    a.setHome(new THREE.Vector3(0, 4.5, -3));
  });
  const bins = [new THREE.Vector3(-12, 0, 24.3), new THREE.Vector3(12, 0, 24.3)];
  bins.forEach((b) => {
    s.add(crate2(0x2a4f52), b.x, b.z);
    s.col(b.x, b.z, 1.8, 1.3, 0.7);
    for (let k = 0; k < 3; k++) s.add(mesh(pieceGeo(), mats.solid()), b.x - 0.4 + k * 0.4, b.z, 0.6 + k * 0.05);
  });
  // más ambientación: cajas, carrete, gabinete
  s.add(crate(1.4), -21, 25);
  s.add(crate(1.0, 0x4a6b4a), -19.4, 25.3, 0, 0.3);
  s.col(-20.4, 25.1, 3.2, 1.8, 2);
  s.add(mesh(shareGeo(new Kit().cyl(1.0, 1.0, 0.3, 0x5a4330, 0, 0.9, 0, Math.PI / 2, 0, 0, 14).cyl(0.4, 0.4, 0.5, 0x2a2f33, 0, 0.9, 0, Math.PI / 2, 0, 0).cyl(0.9, 0.9, 0.6, 0x1b2a2e, 0, 0.9, 0.0, Math.PI / 2, 0, 0, 14).box(2, 0.1, 1.2, 0x2a2f33, 0, 0.05, 0).build()), mats.solid()), 20, 26);
  s.col(20, 26, 2.2, 1.4, 2);
  s.add(pole(3, 0x2a4f52, 0.08), 6, 5);

  // Consola de coordenadas
  const con = consoleDesk(3.2, 0x50c8c3, true);
  s.add(con.group, -19, 10, 0, 0.15);
  s.col(-19, 10, 3.4, 1.2, 3);
  s.interact('console', 'Consola de coordenadas', -19, 7.4, 3.4, () => openPanel('s2_console'), 's2_points', 3.9);
  s.updaters.push((_d, t) => (con.mat.opacity = 0.65 + Math.sin(t * 2.4) * 0.08));

  const gate = s.gate(25);

  /* --------- estado de ensamblaje --------- */
  const revealed = [...getState().progress.s2Points];
  const queued = [...revealed];
  const applyReveal = (instant: boolean) => {
    const segs = Array.from({ length: 6 }, (_, i) => revealed[i] && revealed[i + 1]);
    mini.setReveal(revealed, segs);
    if (instant) {
      mini.postRev = [...mini.postTgt];
      mini.segRev = [...mini.segTgt];
    }
    ctx.setMainReveal(revealed);
  };
  applyReveal(true);

  interface ArmSt { phase: Phase; queue: number[]; cur: number; slideX: number; piece: THREE.Mesh; wait: number }
  const st: ArmSt[] = arms.map((a) => {
    const piece = mesh(pieceGeo(), mats.solid(), false, false);
    piece.visible = false;
    piece.position.y = -0.35;
    a.tip.add(piece);
    return { phase: 'idle', queue: [], cur: -1, slideX: a.group.position.x, piece, wait: 0 };
  });
  const toLocal = (a: RobotArm, w: THREE.Vector3) => {
    a.group.updateWorldMatrix(true, true);
    return a.group.worldToLocal(w.clone());
  };
  const slide = (a: RobotArm, x: number, dt: number) => {
    const dx = x - a.group.position.x;
    a.group.position.x += Math.sign(dx) * Math.min(Math.abs(dx), 7 * dt);
    return Math.abs(dx) < 0.05;
  };

  (s as unknown as { debug: () => unknown }).debug = () => st.map((k, i) => ({ ph: k.phase, q: k.queue.length, d: arms[i].cur.distanceTo(arms[i].target), cur: arms[i].cur.toArray().map((x) => +x.toFixed(1)), tg: arms[i].target.toArray().map((x) => +x.toFixed(1)), x: arms[i].group.position.x }));
  s.updaters.push((dt) => {
    arms.forEach((a, i) => {
      const k = st[i];
      a.update(dt);
      if (k.phase === 'idle') {
        if (k.queue.length) {
          k.cur = k.queue.shift()!;
          k.phase = 'toBin';
          ctx.sfx('arm');
          k.slideX = bins[i].x;
          a.open = 1;
        } else if (a.atTarget()) {
          slide(a, i === 0 ? -12 : 12, dt);
        }
        return;
      }
      const node = () => mini.world(k.cur, new THREE.Vector3(), true);
      const binW = () => s.w(bins[i].x, bins[i].z, 0.9);
      const reachX = k.phase === 'carry' || k.phase === 'place' ? node().x - s.st.cx : k.slideX;
      const slid = slide(a, reachX, dt);
      switch (k.phase) {
        case 'toBin': {
          const w = binW();
          a.moveTo(toLocal(a, w.clone().setY(w.y + 2)));
          if (slid && a.atTarget()) {
            k.phase = 'down';
            a.moveTo(toLocal(a, w));
          }
          break;
        }
        case 'down':
          if (a.atTarget()) {
            k.phase = 'lift';
            a.open = 0.1;
            k.piece.visible = true;
            ctx.sfx('click');
            a.moveTo(toLocal(a, binW().setY(binW().y + 2.2)));
          }
          break;
        case 'lift':
          if (a.atTarget()) {
            k.phase = 'carry';
            const n = node();
            a.moveTo(toLocal(a, n.clone().setY(n.y + 2.2)));
            ctx.sfx('arm');
          }
          break;
        case 'carry':
          if (slid && a.atTarget()) {
            k.phase = 'place';
            const n = node();
            a.moveTo(toLocal(a, n.clone().setY(n.y + 0.9)));
          }
          if (slid) a.moveTo(toLocal(a, node().setY(node().y + 2.2)));
          break;
        case 'place':
          if (a.atTarget()) {
            k.piece.visible = false;
            a.open = 1;
            revealed[k.cur] = true;
            applyReveal(false);
            ctx.sparks(node(), 0xe8b763, 26);
            ctx.sfx('place');
            ctx.sfx('ok');
            k.phase = 'home';
            const n = node();
            a.moveTo(toLocal(a, n.clone().setY(n.y + 3)));
          }
          break;
        case 'home':
          if (a.atTarget()) {
            k.phase = 'idle';
            a.moveTo(new THREE.Vector3(0, 4.5, -3));
          }
          break;
        default:
          break;
      }
    });
  });

  s.sync = (animated) => {
    const p = getState().progress;
    p.s2Points.forEach((ok, i) => {
      if (ok && !queued[i]) {
        queued[i] = true;
        if (animated) st[i % 2].queue.push(i);
        else {
          revealed[i] = true;
          applyReveal(true);
        }
      }
    });
    if (!p.s2Points.some(Boolean) && revealed.some(Boolean)) {
      revealed.fill(false);
      queued.fill(false);
      applyReveal(true);
    }
    gate.set(s.complete(), animated);
  };
  s.sync(false);
  return s;
}
