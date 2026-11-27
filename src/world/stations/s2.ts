import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, labelSprite, setSpriteText } from '../../engine/kit';
import { DAYS_SHORT, OFFICIAL_CM, fmtM } from '../../data/riverData';
import { getMech } from '../../core/mech';
import { CIRCUIT } from '../layout';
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

  /* --------- V3 · pizarra de coordenadas VIVA: cursor, guías a los ejes, puntos y segmentos construidos --------- */
  const bx = (i: number) => -4.6 + i * 1.5;
  const by = (cm: number) => 1.6 + ((cm - 200) / 200) * 3.0;
  const BZ = 28.88;
  const amber = new THREE.MeshBasicMaterial({ color: 0xe8b763 });
  const green = new THREE.MeshBasicMaterial({ color: 0x7ee08a });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const ball = new THREE.SphereGeometry(1, 12, 8);
  const bar = (m: THREE.Material) => { const b = new THREE.Mesh(unit, m); s.group.add(b); return b; };
  // marcas de la escala (cada 0,5 m) y de los días sobre los ejes
  const tick = new Kit();
  for (let cm = 200; cm <= 400; cm += 50) tick.box(0.35, 0.05, 0.05, 0xe8b763, -5.2, by(cm), BZ + 0.05);
  for (let i = 0; i < 7; i++) tick.box(0.05, 0.3, 0.05, 0xe8b763, bx(i), 1.6, BZ + 0.05);
  s.group.add(mesh(shareGeo(tick.build()), mats.metal()));
  for (const cm of [200, 300, 400]) { const l = labelSprite(fmtM(cm, { unit: false }), 0.9, undefined, 96, 48); l.position.set(-5.85, by(cm), BZ); s.group.add(l); }
  DAYS_SHORT.forEach((d, i) => { const l = labelSprite(d, 0.95, undefined, 96, 48); l.position.set(bx(i), 1.1, BZ); s.group.add(l); });
  const cur = new THREE.Mesh(ball, amber); cur.scale.setScalar(0.22); s.group.add(cur);
  const gv = bar(amber); const gh = bar(amber);
  const cl = labelSprite('(Lun; 2,4 m)', 3.2, '#E8B763', 320, 64); s.group.add(cl);
  const pts = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(ball, green); m.scale.setScalar(0.2); m.visible = false; s.group.add(m); return m; });
  const lines = Array.from({ length: 6 }, () => { const b = bar(green); b.scale.set(1, 0.07, 0.07); b.visible = false; return b; });
  const ghost = new THREE.Mesh(ball, amber);
  ghost.scale.setScalar(0.55);
  (ghost.material as THREE.MeshBasicMaterial).transparent = true;
  (ghost.material as THREE.MeshBasicMaterial).opacity = 0.6;
  ghost.visible = false;
  mini.group.add(ghost);
  const badMat = new THREE.MeshBasicMaterial({ color: 0xff7a4a, transparent: true, opacity: 0.9 });
  const badPiece = new THREE.Mesh(pieceGeo(), badMat);
  badPiece.visible = false;
  s.group.add(badPiece);
  let badT = 0;
  let lastCl = '';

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

  interface QItem { i: number; bad?: boolean; day?: number; cm?: number }
  interface ArmSt { phase: Phase; queue: QItem[]; cur: number; slideX: number; piece: THREE.Mesh; wait: number; bad: boolean; badPos: THREE.Vector3 }
  const st: ArmSt[] = arms.map((a) => {
    const piece = mesh(pieceGeo(), mats.solid(), false, false);
    piece.visible = false;
    piece.position.y = -0.35;
    a.tip.add(piece);
    return { phase: 'idle', queue: [], cur: -1, slideX: a.group.position.x, piece, wait: 0, bad: false, badPos: new THREE.Vector3() };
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
          const q = k.queue.shift()!;
          k.cur = q.i;
          k.bad = !!q.bad;
          if (q.bad) {
            // decisión matemática errónea: el brazo lleva la pieza al lugar que el jugador eligió (día y altura), no al correcto
            const lp = new THREE.Vector3(q.day! * CIRCUIT.spacing, ((q.cm! - 240) / 100) * CIRCUIT.yScale, 0);
            mini.group.updateWorldMatrix(true, false);
            k.badPos.copy(mini.group.localToWorld(lp));
          }
          k.phase = 'toBin';
          ctx.sfx('arm');
          k.slideX = bins[i].x;
          a.open = 1;
        } else if (a.atTarget()) {
          slide(a, i === 0 ? -12 : 12, dt);
        }
        return;
      }
      const node = () => (k.bad ? k.badPos.clone() : mini.world(k.cur, new THREE.Vector3(), true));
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
            if (k.bad) {
              // la pieza queda mal alineada: se ve en el sitio equivocado y el brazo la retira
              badPiece.position.copy(s.group.worldToLocal(node()));
              badPiece.visible = true;
              badT = 2.6;
              ctx.sparks(node(), 0xff7a4a, 22);
              ctx.sfx('err');
            } else {
              revealed[k.cur] = true;
              applyReveal(false);
              ctx.sparks(node(), 0xe8b763, 26);
              ctx.sfx('place');
              ctx.sfx('ok');
            }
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

  let lastSeq = getMech('s2').attempt?.seq ?? 0;
  s.focusPts.coords = { cam: [0, 3.5, 7.5], look: [0, 3.2, 25] };
  s.updaters.push((dt, t) => {
    const m = getMech('s2');
    // cursor y guías sobre la pizarra (solo con la consola abierta)
    const on = !!m.active;
    for (const o of [cur, gv, gh, cl, ghost]) o.visible = on;
    if (on) {
      const day = m.day ?? 0;
      const cm = m.cm ?? 300;
      const x = bx(day);
      const y = by(cm);
      cur.position.set(x, y, BZ);
      cur.scale.setScalar(0.22 + Math.sin(t * 6) * 0.02);
      gv.position.set(x, (y + 1.6) / 2, BZ); gv.scale.set(0.04, Math.max(0.01, y - 1.6), 0.04);
      gh.position.set((x - 5.2) / 2, y, BZ); gh.scale.set(Math.max(0.01, x + 5.2), 0.04, 0.04);
      cl.position.set(x + 1.2, y + 0.45, BZ);
      const txt = `(${DAYS_SHORT[day]}; ${fmtM(cm, { unit: false })} m)`;
      if (txt !== lastCl) { lastCl = txt; setSpriteText(cl, txt, '#E8B763', 320, 64); }
      ghost.position.set(day * CIRCUIT.spacing, ((cm - 240) / 100) * CIRCUIT.yScale, 0);
      ghost.scale.setScalar(0.5 + Math.sin(t * 6) * 0.05);
    }
    // puntos y segmentos construidos
    revealed.forEach((r, i) => {
      pts[i].visible = r;
      pts[i].position.set(bx(i), by(OFFICIAL_CM[i]), BZ);
      if (i < 6) {
        const ln = lines[i];
        ln.visible = !!(r && revealed[i + 1]);
        if (ln.visible) {
          const x0 = bx(i), y0 = by(OFFICIAL_CM[i]), x1 = bx(i + 1), y1 = by(OFFICIAL_CM[i + 1]);
          ln.position.set((x0 + x1) / 2, (y0 + y1) / 2, BZ);
          ln.rotation.z = Math.atan2(y1 - y0, x1 - x0);
          ln.scale.x = Math.hypot(x1 - x0, y1 - y0);
        }
      }
    });
    // intento nuevo desde la consola: si fue erróneo, un brazo ejecuta esa decisión
    const att = m.attempt;
    if (att && att.seq !== lastSeq) {
      lastSeq = att.seq;
      if (!att.ok) st[att.seq % 2].queue.push({ i: att.target, bad: true, day: att.day, cm: att.cm });
    }
    if (badT > 0) {
      badT -= dt;
      badMat.opacity = Math.max(0, Math.min(0.9, badT));
      badPiece.rotation.y += dt * 2;
      if (badT <= 0) badPiece.visible = false;
    }
  });

  s.sync = (animated) => {
    const p = getState().progress;
    p.s2Points.forEach((ok, i) => {
      if (ok && !queued[i]) {
        queued[i] = true;
        if (animated) st[i % 2].queue.push({ i });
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
