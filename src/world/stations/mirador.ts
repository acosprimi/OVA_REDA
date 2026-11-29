import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, labelSprite, damp } from '../../engine/kit';
import { getState } from '../../core/state';
import { lamp } from '../props';
import type { AABB } from '../../engine/collision';
import type { StationBase } from './common';

/**
 * V6 · Mirador científico del río Sinú: zona inicial independiente de la Base.
 * Todo se expresa en coordenadas locales de la estación 1 (origen en el centro de la Base; y = 0 es la cubierta).
 * Un sendero peatonal de madera (con un puente sobre la quebrada) conecta el mirador con la Base Sinú.
 * No hay embarcaderos, barcos ni ningún medio de transporte acuático: el río es paisaje y contexto matemático.
 */
export const MIRADOR = {
  /** cubierta del mirador */
  deck: { minx: -98, maxx: -70, minz: -28, maxz: -6 } as AABB,
  /** instrumento de monitoreo (interactuable «mirador») */
  instrument: { x: -84, z: -22 },
  /** punto de aparición de Ribera al comenzar la expedición */
  spawn: { x: -84, z: -11.5 },
  /** tramos peatonales (rectángulos transitables) */
  trail: [
    { minx: -70, maxx: -60, minz: -18, maxz: -14.5 },
    { minx: -62, maxx: -58.5, minz: -18, maxz: 12.5 },
    { minx: -62, maxx: -43.6, minz: 9, maxz: 12.5 },
  ] as AABB[],
  /** zonas NO transitables dentro de la caja envolvente (se transforman en colisiones invisibles) */
  blockers: [
    [-98, -70, -6, 29.2], [-70, -62, -28, -18], [-70, -62, -14.5, 29.2], [-62, -58.5, -28, -18],
    [-62, -58.5, 12.5, 29.2], [-58.5, -43.6, -28, 9], [-58.5, -43.6, 12.5, 29.2], [-43.6, 25.6, -28, 2.6],
  ] as [number, number, number, number][],
  /** nodos del sendero (para la ruta luminosa y las pruebas) */
  path: [[-84, -11.5], [-72, -16.2], [-60.2, -16.2], [-60.2, 10.7], [-44, 10.7]] as [number, number][],
  bounds: { minx: -97.6, maxx: 25.6, minz: -27.6, maxz: 29.2 } as AABB,
};

/** Estado visual que la cinemática y el juego controlan (proyección de SINU-01 y alerta del instrumento). */
export const miradorFx = { holo: 0, alert: 1, active: false };

/** ¿Un punto (x,z) está dentro de la red peatonal del mirador/sendero? (pruebas y recolocaciones) */
export function onMiradorNetwork(x: number, z: number, r = 0): boolean {
  const boxes = [MIRADOR.deck, ...MIRADOR.trail];
  return boxes.some((b) => x >= b.minx - r && x <= b.maxx + r && z >= b.minz - r && z <= b.maxz + r);
}

/** Misma sección longitudinal para el piso renderizado y la sonda de los pies. */
export function bridgeRise(x: number, z: number) {
  const bridge = MIRADOR.trail[1];
  if (x < bridge.minx - 0.15 || x > bridge.maxx + 0.15) return 0;
  return 0.6 * Math.max(0, Math.min(1, (8 - Math.abs(z)) / 4));
}

export function baseFloor(x: number, z: number, base: number): number | null {
  if (onMiradorNetwork(x, z)) return base + bridgeRise(x, z);
  if (x >= -44 && x <= 26 && z >= 2.4 && z <= 30) {
    return base + (x >= -9 && x <= 9 && z >= 17 && z <= 29 ? 0.2 : 0);
  }
  return null;
}

let palmTrunk: THREE.BufferGeometry | null = null;
let palmCrown: THREE.BufferGeometry | null = null;
function palmGeos() {
  if (!palmTrunk) {
    const k = new Kit();
    for (let i = 0; i < 5; i++) k.cyl(0.2 - i * 0.022, 0.23 - i * 0.022, 1.3, i % 2 ? 0x8c6b47 : 0x7b5c3c, Math.sin(i * 0.6) * 0.07 * i, 0.65 + i * 1.25, 0, 0, 0, 0.03 * i, 7);
    palmTrunk = shareGeo(k.build());
    const c = new Kit();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const len = 1.5 + (i % 3) * 0.25;
      c.add(new THREE.SphereGeometry(1, 5, 3), i % 2 ? 0x2f7d4e : 0x3d9a58, Math.cos(a) * len * 0.55, -0.15, Math.sin(a) * len * 0.55, 0.0, -a, 0.38, len, 0.05, 0.26, 0.05);
    }
    c.sphere(0.2, 0x6b4a2e, 0, 0.1, 0);
    palmCrown = shareGeo(c.build());
  }
  return { trunk: palmTrunk!, crown: palmCrown! };
}

export function buildMirador(s: StationBase) {
  const D = MIRADOR.deck;
  const cx = (D.minx + D.maxx) / 2;
  const cz = (D.minz + D.maxz) / 2;
  const W = D.maxx - D.minx;
  const L = D.maxz - D.minz;
  const wood = [0x8a6a44, 0x7a5c3c, 0x94744b];

  /* ---------- límites: cubierta + sendero (el resto son colisiones invisibles bajo el suelo) ---------- */
  s.bounds.minx = MIRADOR.bounds.minx; s.bounds.minz = MIRADOR.bounds.minz;
  for (const [a, b, c, d] of MIRADOR.blockers) s.colliders.push({ minx: a, maxx: b, minz: c, maxz: d, miny: s.st.y - 40, maxy: s.st.y - 39 });

  /* ---------- cubierta del mirador con tablones ---------- */
  const k = new Kit();
  k.box(W, 0.5, L, 0x5a4630, cx, -0.25 - 0.6, cz);
  for (let x = D.minx + 0.3; x < D.maxx - 0.2; x += 0.6) k.box(0.52, 0.12, L - 0.2, wood[Math.floor(x * 7) & 1 ? 0 : 2], x, -0.05, cz);
  // pilotes de apoyo
  for (let x = D.minx + 2; x <= D.maxx - 2; x += 6) for (let z = D.minz + 2; z <= D.maxz - 2; z += 6) k.cyl(0.18, 0.22, 2.4, 0x4a3825, x, -1.4, z);
  // barandas (norte hacia el río, oeste y sur) con cuerda; abierto al este (sendero)
  const post = (x: number, z: number) => k.box(0.14, 1.15, 0.14, 0x5f4528, x, 0.57, z).sphere(0.1, 0xe8b763, x, 1.2, z);
  for (let x = D.minx + 0.4; x <= D.maxx - 0.2; x += 3.5) { post(x, D.minz + 0.4); }
  k.box(W - 0.6, 0.09, 0.09, 0x2a4f52, cx, 1.05, D.minz + 0.4).box(W - 0.6, 0.05, 0.05, 0xc9b88a, cx, 0.62, D.minz + 0.4);
  for (let z = D.minz + 0.4; z <= D.maxz - 0.2; z += 3.5) post(D.minx + 0.4, z);
  k.box(0.09, 0.09, L - 0.6, 0x2a4f52, D.minx + 0.4, 1.05, cz).box(0.05, 0.05, L - 0.6, 0xc9b88a, D.minx + 0.4, 0.62, cz);
  for (let x = D.minx + 0.4; x <= D.maxx - 0.2; x += 3.5) post(x, D.maxz - 0.4);
  k.box(W - 0.6, 0.09, 0.09, 0x2a4f52, cx, 1.05, D.maxz - 0.4);
  // franja ámbar de seguridad y bordes
  k.box(W, 0.04, 0.25, 0xe8b763, cx, 0.0, D.minz + 0.15);
  // bancas con respaldo y mesa de campo
  for (const bx of [-93, -78]) k.box(2.4, 0.12, 0.6, 0x94744b, bx, 0.5, D.maxz - 1.6).box(2.4, 0.5, 0.1, 0x7a5c3c, bx, 0.85, D.maxz - 1.0).box(0.12, 0.5, 0.5, 0x4a3825, bx - 1.0, 0.25, D.maxz - 1.6).box(0.12, 0.5, 0.5, 0x4a3825, bx + 1.0, 0.25, D.maxz - 1.6);
  s.col(-93, D.maxz - 1.5, 2.6, 0.9, 1.2); s.col(-78, D.maxz - 1.5, 2.6, 0.9, 1.2);
  // mesa con mapa
  k.box(2.2, 0.1, 1.2, 0x94744b, -90, 0.95, -12.5).box(0.12, 0.95, 0.12, 0x4a3825, -90.9, 0.45, -12.9).box(0.12, 0.95, 0.12, 0x4a3825, -89.1, 0.45, -12.9).box(0.12, 0.95, 0.12, 0x4a3825, -90.9, 0.45, -12.1).box(0.12, 0.95, 0.12, 0x4a3825, -89.1, 0.45, -12.1);
  k.box(1.5, 0.02, 0.9, 0xf3eee0, -90, 1.02, -12.5, 0, 0.2, 0).box(0.9, 0.025, 0.04, 0x2a8a8a, -90, 1.03, -12.5, 0, 0.2, 0.0);
  s.col(-90, -12.5, 2.4, 1.4, 1.1);

  /* ---------- instrumento de monitoreo: gabinete, mástil, anemómetro, pluviómetro ---------- */
  const ix = MIRADOR.instrument.x;
  const iz = MIRADOR.instrument.z;
  k.box(3.6, 0.3, 2.6, 0x2a4f52, ix, 0.15, iz).box(3.8, 0.05, 2.8, 0xe8b763, ix, 0.32, iz);
  k.box(1.9, 1.7, 0.9, 0x1b2a2e, ix, 1.15, iz - 0.2).box(2.0, 0.1, 1.0, 0x50c8c3, ix, 2.05, iz - 0.2);
  k.box(0.14, 5.4, 0.14, 0x9aa5a8, ix + 1.3, 3.0, iz - 0.6).box(1.1, 0.06, 0.06, 0x9aa5a8, ix + 1.3, 5.4, iz - 0.6, 0, 0.4, 0);
  // pluviómetro (embudo + tubo)
  k.cyl(0.38, 0.14, 0.4, 0xf3eee0, ix - 1.4, 1.1, iz - 0.4).cyl(0.14, 0.14, 0.7, 0x9aa5a8, ix - 1.4, 0.65, iz - 0.4).cyl(0.07, 0.07, 0.5, 0x7ee08a, ix - 1.4, 0.7, iz - 0.4);
  s.group.add(mesh(shareGeo(k.build()), mats.metal(), true, true));
  s.col(ix, iz - 0.3, 3.4, 2.2, 4);
  // panel solar del mástil
  const sol = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.8), new THREE.MeshStandardMaterial({ color: 0x1f3a63, roughness: 0.4, metalness: 0.5 }));
  sol.position.set(ix + 1.3, 5.0, iz - 0.6); sol.rotation.x = -0.4; s.group.add(sol);
  // anemómetro animado
  const cups = mesh(shareGeo(new Kit().box(0.8, 0.04, 0.04, 0xe8b763).box(0.04, 0.04, 0.8, 0xe8b763).sphere(0.1, 0xf3eee0, 0.4, 0, 0).sphere(0.1, 0xf3eee0, -0.4, 0, 0).sphere(0.1, 0xf3eee0, 0, 0, 0.4).sphere(0.1, 0xf3eee0, 0, 0, -0.4).build()), mats.metal());
  cups.position.set(ix + 1.3, 5.7, iz - 0.6); s.group.add(cups);
  // baliza de alerta
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: 0xe8b763 }));
  beacon.position.set(ix + 1.3, 5.62 + 0.4, iz - 0.6); s.group.add(beacon);
  // pantalla con los siete registros desordenados y una gráfica incompleta (sin valores del diagnóstico)
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 190;
  const g2 = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(ix, 1.3, iz + 0.27); s.group.add(screen);
  const scr = { last: -1 };
  const draw = (t: number) => {
    if (!g2) return;
    const on = getState().progress.discoveries.includes('registros') || miradorFx.active;
    g2.fillStyle = '#0d2326'; g2.fillRect(0, 0, 320, 190);
    g2.strokeStyle = '#2a5a5e'; g2.lineWidth = 1;
    for (let i = 1; i < 5; i++) { g2.beginPath(); g2.moveTo(20, 20 + i * 28); g2.lineTo(310, 20 + i * 28); g2.stroke(); }
    // siete barras: desordenadas (alerta) o alineadas (cargadas), sin cifras
    const seq = [0.55, 0.3, 0.8, 0.42, 0.68, 0.2, 0.5];
    const alert = (Math.floor(t * 2) & 1) === 0;
    for (let i = 0; i < 7; i++) {
      const jitter = on ? 0 : Math.sin(t * 3 + i * 1.7) * 6;
      const hgt = (on ? [0.34, 0.4, 0.5, 0.46, 0.56, 0.5, 0.42][i] : seq[i]) * 120;
      const x = on ? 34 + i * 38 : 30 + ((i * 3) % 7) * 38 + jitter;
      g2.fillStyle = on ? '#E8B763' : alert ? '#a67c34' : '#6e5a30';
      g2.fillRect(x, 150 - hgt, 22, hgt);
    }
    // gráfica incompleta (línea punteada con tramos que faltan)
    g2.strokeStyle = '#50C8C3'; g2.lineWidth = 3; g2.setLineDash(on ? [] : [8, 7]);
    g2.beginPath();
    const ys = [0.34, 0.4, 0.5, 0.46, 0.56, 0.5, 0.42];
    const last = on ? 7 : 4;
    for (let i = 0; i < last; i++) { const x = 45 + i * 38; const y = 150 - ys[i] * 120 - 8; if (i === 0) g2.moveTo(x, y); else g2.lineTo(x, y); }
    g2.stroke(); g2.setLineDash([]);
    g2.fillStyle = '#50C8C3';
    for (let i = 0; i < last; i++) { g2.beginPath(); g2.arc(45 + i * 38, 150 - ys[i] * 120 - 8, 4, 0, 7); g2.fill(); }
    if (!on) { g2.fillStyle = alert ? '#ffd27a' : '#7c6430'; g2.font = 'bold 22px sans-serif'; g2.fillText('?', 45 + 4 * 38 + 4, 62); g2.fillText('?', 45 + 5 * 38 + 4, 70); }
    g2.fillStyle = on ? '#7ee08a' : '#E8B763'; g2.font = 'bold 15px sans-serif';
    g2.fillText(on ? 'REGISTROS RECIBIDOS · 7 / 7' : 'ALERTA · 7 REGISTROS SIN ORDEN', 18, 16);
    tex.needsUpdate = true;
  };
  draw(0);

  /* ---------- holograma de SINU-01 (representación de los registros) ---------- */
  const holo = new THREE.Group();
  holo.position.set(ix, 3.1, iz + 0.8);
  const hb: THREE.Mesh[] = [];
  const hm = new THREE.MeshBasicMaterial({ color: 0x50c8c3, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  const hGeo = shareGeo(new THREE.BoxGeometry(0.28, 1, 0.1));
  for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(hGeo, hm); b.position.x = (i - 3) * 0.42; hb.push(b); holo.add(b); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.02, 6, 48), new THREE.MeshBasicMaterial({ color: 0xe8b763, transparent: true, opacity: 0.6 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -0.6; holo.add(ring);
  holo.visible = false; holo.scale.setScalar(0.001); s.group.add(holo);

  /* ---------- regla limnimétrica (referencia de nivel) y telescopio ---------- */
  const st = new Kit();
  for (let i = 0; i < 10; i++) st.box(0.3, 0.5, 0.12, i % 2 ? 0xf3eee0 : 0x2a8a8a, -93, 0.25 + i * 0.5, D.minz + 0.25);
  st.box(0.4, 0.15, 0.2, 0xe8b763, -93, 5.1, D.minz + 0.25);
  // telescopio sobre trípode
  for (const a of [0, 2.1, 4.2]) st.cyl(0.04, 0.04, 1.5, 0x4a3825, -76 + Math.cos(a) * 0.35, 0.75, -25 + Math.sin(a) * 0.35, Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25, 5);
  st.cyl(0.15, 0.2, 1.3, 0x1b2a2e, -76, 1.75, -25.4, -1.0, 0, 0).cyl(0.2, 0.2, 0.08, 0xe8b763, -76, 2.05, -26.0, -1.0, 0, 0);
  s.group.add(mesh(shareGeo(st.build()), mats.metal(), true, true));
  s.col(-76, -25, 1.0, 1.0, 2.2);
  for (const [v, y] of [[1, 1.0], [2, 2.5], [3, 4.0]] as [number, number][]) { const l = labelSprite(`${v} m`, 1.0, undefined, 128, 64); l.position.set(-92.1, y, D.minz + 0.8); s.group.add(l); }

  /* ---------- sendero peatonal de madera ---------- */
  const tk = new Kit();
  const plank = (b: AABB, along: 'x' | 'z') => {
    const w = b.maxx - b.minx; const d = b.maxz - b.minz; const mx = (b.minx + b.maxx) / 2; const mz = (b.minz + b.maxz) / 2;
    tk.box(w, 0.18, d, 0x5a4630, mx, -0.14, mz);
    if (along === 'x') for (let x = b.minx + 0.2; x < b.maxx - 0.1; x += 0.5) tk.box(0.42, 0.1, d - 0.3, wood[(Math.floor(x * 5) & 1) ? 1 : 0], x, -0.02, mz);
    else for (let z = b.minz + 0.2; z < b.maxz - 0.1; z += 0.5) tk.box(w - 0.3, 0.1, 0.42, wood[(Math.floor(z * 5) & 1) ? 1 : 2], mx, -0.02, z);
    // bordes laterales y postes de cuerda
    if (along === 'x') { tk.box(w, 0.2, 0.12, 0x4a3825, mx, -0.02, b.minz).box(w, 0.2, 0.12, 0x4a3825, mx, -0.02, b.maxz); for (let x = b.minx + 1; x <= b.maxx; x += 4) { tk.box(0.1, 0.9, 0.1, 0x5f4528, x, 0.4, b.minz + 0.05).box(0.1, 0.9, 0.1, 0x5f4528, x, 0.4, b.maxz - 0.05); } }
    else { tk.box(0.12, 0.2, d, 0x4a3825, b.minx, -0.02, mz).box(0.12, 0.2, d, 0x4a3825, b.maxx, -0.02, mz); for (let z = b.minz + 1; z <= b.maxz; z += 4) { tk.box(0.1, 0.9, 0.1, 0x5f4528, b.minx + 0.05, 0.4, z).box(0.1, 0.9, 0.1, 0x5f4528, b.maxx - 0.05, 0.4, z); } }
  };
  const [t1, t2, t3] = MIRADOR.trail;
  plank(t1, 'x');
  for (const [minz, maxz] of [[t2.minz, -8], [-8, -4], [-4, 4], [4, 8], [8, t2.maxz]]) {
    plank({ ...t2, minz, maxz }, 'z');
  }
  plank(t3, 'x');
  // puente peatonal sobre la quebrada (barandas altas)
  for (const bx of [t2.minx, t2.maxx]) { tk.box(0.1, 0.12, 8, 0x2a4f52, bx, 0.95, 0); tk.box(0.1, 0.12, 8, 0x2a4f52, bx, 0.55, 0); for (let z = -4; z <= 4; z += 2) tk.box(0.12, 1.0, 0.12, 0x5f4528, bx, 0.45, z); }
  tk.box(0.5, 0.45, 8.2, 0x3b2c1c, t2.minx + 0.3, -0.45, 0).box(0.5, 0.45, 8.2, 0x3b2c1c, t2.maxx - 0.3, -0.45, 0);
  // chevrones ámbar de orientación incrustados en el piso
  // chevrón plano (prisma triangular aplastado) para que no sobresalga del piso
  const chev = (x: number, z: number, dir: 'e' | 's') => tk.add(new THREE.ConeGeometry(0.3, 0.6, 3), 0xe8b763, x, 0.03, z, dir === 's' ? Math.PI / 2 : 0, 0, dir === 'e' ? -Math.PI / 2 : 0, dir === 'e' ? 0.1 : 1, 1, dir === 's' ? 0.1 : 1, 0);
  for (const x of [-68.5, -64]) chev(x, -16.25, 'e');
  for (const z of [-11, -6, 6.5]) chev(-60.25, z, 's');
  for (const x of [-56.5, -51, -47]) chev(x, 10.75, 'e');
  const walkway = tk.build();
  const vertices = walkway.getAttribute('position');
  for (let i = 0; i < vertices.count; i++) {
    vertices.setY(i, vertices.getY(i) + bridgeRise(vertices.getX(i), vertices.getZ(i)));
  }
  walkway.computeVertexNormals();
  s.group.add(mesh(shareGeo(walkway), mats.metal(), true, true));

  // quebrada bajo el puente (agua con brillo animado)
  const creek = new THREE.Mesh(new THREE.PlaneGeometry(48, 3.4), mats.water(0x3a9a97));
  creek.rotation.x = -Math.PI / 2; creek.position.set(-70, -0.92, 0); s.group.add(creek);
  const ck = new Kit();
  for (let i = 0; i < 16; i++) ck.sphere(0.3 + (i % 3) * 0.12, 0x7b7a70, -94 + i * 3.1 + (i % 2), -0.8, (i % 2 ? 1.9 : -1.9), 1.2, 0.6, 0.9, 5);
  for (let i = 0; i < 20; i++) { const x = -92 + i * 2.4; ck.cone(0.07, 1.2, 0x3d7a46, x, -0.5, 1.9 + (i % 3) * 0.3, 4).cone(0.07, 1.0, 0x3d7a46, x + 0.2, -0.5, -1.9 - (i % 2) * 0.3, 4); }
  s.group.add(mesh(shareGeo(ck.build()), mats.leaf(), false, false));

  /* ---------- señalización integrada ---------- */
  const signs: [string, number, number, number, number][] = [
    ['MIRADOR · RÍO SINÚ', -84, -8.4, 3.2, 3.2],
    ['Base Sinú ▸', -66, -13.2, 1.9, 2.0],
    ['Base Sinú ▸', -58.1, 8.0, 1.9, 2.0],
    ['BASE SINÚ · entrada', -47, 8.4, 2.1, 2.6],
  ];
  const sk = new Kit();
  for (const [text, x, z, y, w] of signs) {
    s.col(x, z, 0.18, 0.18, y + 0.4);
    sk.box(0.14, y + 0.4, 0.14, 0x5f4528, x, (y + 0.4) / 2, z).box(w, 0.7, 0.1, 0x7a5c3c, x, y, z).box(w + 0.1, 0.06, 0.12, 0xe8b763, x, y + 0.38, z);
    const l = labelSprite(text, w * 0.9, undefined, 256, 96); l.position.set(x, y, z + 0.1); s.group.add(l);
  }
  s.group.add(mesh(shareGeo(sk.build()), mats.solid(), true, true));
  // faroles a lo largo del sendero
  for (const [x, z] of [[-72.5, -13], [-57.5, -8], [-57.5, 8], [-52, 8.3]] as [number, number][]) { const l = lamp(3.0); l.position.set(x, 0, z); s.group.add(l); }

  /* ---------- vegetación: palmas animadas, arbustos, flores y aves posadas ---------- */
  const pg = palmGeos();
  const crowns: { g: THREE.Group; ph: number }[] = [];
  const palmAt: [number, number, number][] = [[-103, -20, 1.2], [-101, -8, 1], [-95, -33, 1.3], [-82, -34, 1.1], [-70, -34, 1.25], [-64, -26, 0.95], [-56, -22, 1.1], [-66, -4, 0.9], [-55, 3, 1.0], [-100, -30, 1.0], [-50, -10, 1.15]];
  const trunks = new THREE.Group();
  for (const [x, z, sc] of palmAt) {
    const pr = new THREE.Group(); pr.position.set(x, -1.0, z); pr.scale.setScalar(sc); pr.rotation.y = x * 3.1;
    pr.add(mesh(pg.trunk, mats.solid(), true, true));
    const cr = new THREE.Group(); cr.position.set(0.0, 6.8, 0);
    cr.add(mesh(pg.crown, mats.leaf(), true, false)); pr.add(cr); trunks.add(pr);
    crowns.push({ g: cr, ph: x });
  }
  s.group.add(trunks);
  const vk = new Kit();
  const free = (x: number, z: number) => !onMiradorNetwork(x, z, 1.6);
  const shrub = (x: number, z: number, r: number, c: number) => { if (!free(x, z)) return; vk.sphere(r, c, x, r * 0.5 - 0.7, z, 1.2, 0.8, 1.1, 6); vk.sphere(r * 0.7, 0x3d9a58, x + r * 0.5, r * 0.4 - 0.7, z + r * 0.3, 1, 0.9, 1, 6); };
  for (let i = 0; i < 26; i++) { const a = i * 2.4; shrub(-98 + (i * 7.3) % 52, -32 + ((i * 5.1) % 36) * 0.6 + (i % 2) * 18 - 8, 0.8 + (i % 4) * 0.25, i % 3 ? 0x2f7d4e : 0x4a8d3e); void a; }
  for (let i = 0; i < 40; i++) { const x = -104 + (i * 4.7) % 56; const z = -32 + ((i * 3.3) % 14); if (!free(x, z)) continue; vk.sphere(0.09, i % 3 ? 0xe8b763 : i % 2 ? 0xf3eee0 : 0xd86a8a, x, -0.2, z, 1, 1, 1, 4).cone(0.04, 0.5, 0x3d7a46, x, -0.5, z, 3); }
  for (let i = 0; i < 14; i++) { const x = -102 + i * 4; const z = -29 - (i % 2) * 1.8; if (free(x, z)) vk.sphere(0.35 + (i % 3) * 0.15, 0x84857a, x, -0.7, z, 1.3, 0.7, 1, 5); }
  s.group.add(mesh(shareGeo(vk.build()), mats.leaf(), false, true));
  // garzas posadas en la baranda (cabeza que se mueve)
  const herons: { g: THREE.Group; neck: THREE.Object3D; ph: number }[] = [];
  for (const [x, z] of [[-96.5, -27.6], [-89, -27.6], [-72.5, -27.6]] as [number, number][]) {
    const g = new THREE.Group();
    g.add(mesh(shareGeo(new Kit().sphere(0.2, 0xf3eee0, 0, 0.62, 0, 0.8, 0.8, 1.5, 6).cyl(0.012, 0.012, 0.5, 0xe8b763, -0.05, 0.28, 0, 0, 0, 0, 4).cyl(0.012, 0.012, 0.5, 0xe8b763, 0.05, 0.28, 0, 0, 0, 0, 4).build()), mats.solid(), false, false));
    const neck = new THREE.Group(); neck.position.set(0, 0.78, 0.18);
    neck.add(mesh(shareGeo(new Kit().cyl(0.04, 0.05, 0.4, 0xf3eee0, 0, 0.18, 0, 0.2, 0, 0, 5).sphere(0.08, 0xf3eee0, 0, 0.4, 0.05, 1, 1, 1.2, 5).cone(0.025, 0.28, 0xe8b763, 0, 0.4, 0.22, 4, Math.PI / 2).build()), mats.solid(), false, false));
    g.add(neck); g.position.set(x, 1.12, z); g.rotation.y = Math.PI * 0.9 + x; s.group.add(g);
    herons.push({ g, neck, ph: x });
  }

  /* ---------- interacción: el instrumento ---------- */
  const wave = { cups: 0 };
  s.updaters.push((dt, t) => {
    const reduce = getState().settings.reducedMotion;
    wave.cups += dt * (reduce ? 0.6 : 2.4);
    cups.rotation.y = wave.cups;
    const done = getState().progress.discoveries.includes('registros');
    (beacon.material as THREE.MeshBasicMaterial).color.setHex(done ? 0x50c8c3 : (Math.floor(t * 2) & 1) ? 0xe8b763 : 0x7a5a24);
    for (const c of crowns) { const a = reduce ? 0 : 1; c.g.rotation.z = Math.sin(t * 0.9 + c.ph) * 0.045 * a; c.g.rotation.x = Math.cos(t * 0.7 + c.ph) * 0.03 * a; }
    for (const h of herons) h.neck.rotation.x = reduce ? 0 : Math.sin(t * 0.8 + h.ph) * 0.18 + (Math.sin(t * 0.23 + h.ph * 2) > 0.92 ? 0.5 : 0);
    // pantalla (4 fps) y holograma
    const f = Math.floor(t * 4); if (f !== scr.last) { scr.last = f; draw(t); }
    const target = miradorFx.holo;
    const hv = damp(holo.scale.x, Math.max(0.001, target), 4, dt);
    holo.scale.setScalar(hv); holo.visible = hv > 0.02;
    if (holo.visible) {
      ring.rotation.z = t * 0.8;
      hb.forEach((b, i) => { const hh = (0.28 + [0.34, 0.4, 0.5, 0.46, 0.56, 0.5, 0.42][i] * 1.1) * (0.9 + 0.1 * Math.sin(t * 2 + i)); b.scale.y = hh; b.position.y = hh / 2; });
      holo.rotation.y = Math.sin(t * 0.5) * 0.12;
    }
  });
  return { holoPos: s.w(ix, iz + 0.8, 3.1) };
}
