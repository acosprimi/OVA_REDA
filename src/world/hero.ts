import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, shareMat, damp } from '../engine/kit';

/**
 * Investigador de campo de la Base Sinú (V2).
 * Personaje estilizado de ~1,8 m con proporciones naturales, rostro, cabello, sombrero vueltiao (identidad zenú de Córdoba),
 * camisa de exploración, chaleco con bolsillos, pañuelo, cinturón de herramientas, mochila con antena y muestras, botas.
 * Esqueleto articulado: cadera → torso → cuello/cabeza; hombro → codo → mano; cadera → rodilla → tobillo.
 * Geometría procedural con color por vértice y sombreado suave; una sola copia compartida de geometrías.
 */
export type PoseMode = 'idle' | 'walk' | 'run' | 'sit' | 'board';
/** V6 · gestos aditivos sobre el reposo del GLB original (no se modifican ni se reemplazan los clips de Ribera). */
export type Gesture = 'observe' | 'curious' | 'listen' | 'interact' | 'write' | 'cheer';
export interface Character {
  root: THREE.Group;
  hips: THREE.Object3D;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  foreL: THREE.Object3D;
  foreR: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  shinL: THREE.Object3D;
  shinR: THREE.Object3D;
  footL: THREE.Object3D;
  footR: THREE.Object3D;
  phase: number;
  step: number;
  /** Anima. `extra`: para 'board' = progreso 0‑1; para el resto = velocidad angular de giro (rad/s). */
  pose(mode: PoseMode, dt: number, speed: number, extra?: number): boolean;
  /** V6 · gesto contextual que se mezcla suavemente con el reposo. `null` lo apaga. */
  gesture(g: Gesture | null): void;
  /** V6 · gesto activo y peso de mezcla (0‑1), para pruebas. */
  gestureState(): { name: Gesture | null; weight: number };
}

const SKIN = 0xa56c49;
const SKIN_D = 0x8f5a3b;
const CREAM = 0xf1ead8;
const TEAL = 0x1d4a4d;
const VEST = 0x2e6b5e;
const AMBER = 0xe8b763;
const CYAN = 0x50c8c3;
const KHAKI = 0x8a7a52;
const BOOT = 0x4a2f1c;
const HAIR = 0x1a120e;

let geos: Record<string, THREE.BufferGeometry> | null = null;
let heroMat: THREE.MeshStandardMaterial | null = null;
const ell = (k: Kit, rx: number, ry: number, rz: number, c: number, x = 0, y = 0, z = 0, seg = 14, rxr = 0, ryr = 0, rzr = 0) => {
  const g = new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4));
  k.add(g, c, x, y, z, rxr, ryr, rzr, rx, ry, rz, 0.015);
  return k;
};
const tube = (k: Kit, r1: number, r2: number, len: number, c: number, y0 = 0, x = 0, z = 0, seg = 14) =>
  k.cyl(r1, r2, len, c, x, y0 - len / 2, z, 0, 0, 0, seg);

function make() {
  const g: Record<string, THREE.BufferGeometry> = {};
  const K = () => new Kit();

  /* ------- pelvis y cinturón ------- */
  g.pelvis = shareGeo(
    ell(K(), 0.2, 0.13, 0.135, KHAKI, 0, -0.02, 0)
      .cyl(0.195, 0.2, 0.06, 0x3a2a1c, 0, 0.07, 0, 0, 0, 0, 18)
      .box(0.05, 0.045, 0.02, AMBER, 0, 0.07, 0.19)
      .box(0.07, 0.09, 0.045, 0x5a3e24, 0.19, 0.0, 0.03)
      .box(0.07, 0.09, 0.045, 0x5a3e24, -0.19, 0.0, 0.03)
      .cyl(0.02, 0.02, 0.1, CYAN, -0.2, 0.0, -0.06, 0, 0, 0, 8)
      .build(),
  );

  /* ------- torso: camisa, chaleco, pañuelo, credencial, mochila ------- */
  const t = K();
  ell(t, 0.205, 0.31, 0.135, CREAM, 0, 0.29, 0);
  ell(t, 0.185, 0.14, 0.125, CREAM, 0, 0.02, 0);
  // chaleco: dos paneles delanteros + espalda
  ell(t, 0.098, 0.27, 0.145, VEST, -0.115, 0.3, 0.012);
  ell(t, 0.098, 0.27, 0.145, VEST, 0.115, 0.3, 0.012);
  ell(t, 0.2, 0.27, 0.13, VEST, 0, 0.3, -0.03);
  // hombros, cuello de la camisa y pañuelo
  ell(t, 0.085, 0.08, 0.085, CREAM, -0.235, 0.53, 0);
  ell(t, 0.085, 0.08, 0.085, CREAM, 0.235, 0.53, 0);
  t.torus(0.085, 0.032, CREAM, 0, 0.6, 0, Math.PI / 2, 0, 0, 14);
  t.torus(0.1, 0.03, AMBER, 0, 0.59, 0.01, Math.PI / 2, 0, 0, 14);
  t.cone(0.07, 0.15, AMBER, 0, 0.5, 0.115, 4, Math.PI, 0, Math.PI / 4);
  // bolsillos y herrajes del chaleco
  for (const x of [-0.125, 0.125]) {
    t.box(0.085, 0.075, 0.025, 0x245a4f, x, 0.35, 0.145);
    t.box(0.09, 0.016, 0.028, AMBER, x, 0.385, 0.147);
    t.box(0.085, 0.07, 0.025, 0x245a4f, x, 0.2, 0.14);
  }
  // credencial con pantalla
  t.box(0.005, 0.2, 0.005, 0x222222, -0.04, 0.42, 0.15, 0, 0, 0.35);
  t.box(0.005, 0.2, 0.005, 0x222222, 0.04, 0.42, 0.15, 0, 0, -0.35);
  t.box(0.075, 0.095, 0.012, 0xf1ead8, 0, 0.3, 0.158);
  t.box(0.055, 0.04, 0.014, CYAN, 0, 0.315, 0.16);
  // mochila (mide ~0,48 m de alto)
  ell(t, 0.17, 0.25, 0.1, TEAL, 0, 0.32, -0.22, 14);
  ell(t, 0.16, 0.08, 0.105, 0x276468, 0, 0.5, -0.215, 12);
  t.box(0.2, 0.025, 0.02, AMBER, 0, 0.44, -0.315);
  t.box(0.2, 0.025, 0.02, AMBER, 0, 0.2, -0.315);
  t.cyl(0.05, 0.05, 0.32, CREAM, 0, 0.64, -0.22, 0, 0, Math.PI / 2, 10); // rollo de campamento
  t.cyl(0.045, 0.045, 0.17, CYAN, 0.2, 0.3, -0.23, 0, 0, 0, 8); // tubo de muestras
  t.sphere(0.045, 0xf1ead8, 0.2, 0.395, -0.23, 1, 0.8, 1, 8);
  t.cyl(0.04, 0.04, 0.2, 0xa8b3b6, -0.2, 0.28, -0.22, 0, 0, 0, 10); // cantimplora
  t.cyl(0.015, 0.015, 0.1, AMBER, -0.2, 0.41, -0.22, 0, 0, 0, 6);
  t.cyl(0.008, 0.008, 0.42, 0xa8b3b6, 0.1, 0.78, -0.26, 0, 0, 0.08, 6); // antena
  t.sphere(0.028, CYAN, 0.115, 1.0, -0.26, 1, 1, 1, 8);
  // correas
  for (const x of [-0.11, 0.11]) {
    t.box(0.045, 0.34, 0.02, 0x16312f, x, 0.42, 0.13, 0.12, 0, 0);
    t.box(0.045, 0.1, 0.34, 0x16312f, x * 1.9, 0.53, -0.05);
  }
  g.torso = shareGeo(t.build());

  /* ------- cuello ------- */
  g.neck = shareGeo(tube(K(), 0.052, 0.058, 0.1, SKIN_D, 0.05, 0, 0, 12).build());

  /* ------- cabeza (sin ojos: van animados aparte) ------- */
  const h = K();
  ell(h, 0.112, 0.14, 0.122, SKIN, 0, 0.14, 0.005, 18);
  ell(h, 0.09, 0.075, 0.095, SKIN, 0, 0.065, 0.03, 14); // mandíbula
  ell(h, 0.02, 0.026, 0.022, SKIN_D, 0, 0.115, 0.125, 8); // nariz
  ell(h, 0.012, 0.014, 0.014, SKIN_D, -0.02, 0.105, 0.115, 6);
  ell(h, 0.012, 0.014, 0.014, SKIN_D, 0.02, 0.105, 0.115, 6);
  ell(h, 0.018, 0.034, 0.02, SKIN_D, -0.112, 0.13, 0, 8); // orejas
  ell(h, 0.018, 0.034, 0.02, SKIN_D, 0.112, 0.13, 0, 8);
  // cejas
  h.box(0.05, 0.011, 0.012, HAIR, -0.05, 0.188, 0.112, 0, 0, 0.08);
  h.box(0.05, 0.011, 0.012, HAIR, 0.05, 0.188, 0.112, 0, 0, -0.08);
  // boca sonriente
  h.box(0.05, 0.009, 0.012, 0x6a2e28, 0, 0.062, 0.12);
  h.box(0.016, 0.009, 0.012, 0x6a2e28, -0.03, 0.068, 0.114, 0, 0, -0.5);
  h.box(0.016, 0.009, 0.012, 0x6a2e28, 0.03, 0.068, 0.114, 0, 0, 0.5);
  // cabello corto
  ell(h, 0.118, 0.1, 0.13, HAIR, 0, 0.19, -0.02, 14);
  ell(h, 0.024, 0.06, 0.05, HAIR, -0.105, 0.15, -0.02, 8);
  ell(h, 0.024, 0.06, 0.05, HAIR, 0.105, 0.15, -0.02, 8);
  ell(h, 0.1, 0.07, 0.04, HAIR, 0, 0.14, -0.11, 10);
  g.head = shareGeo(h.build());

  /* ------- ojos ------- */
  const eye = K();
  ell(eye, 0.026, 0.02, 0.012, 0xffffff, 0, 0, 0, 10);
  ell(eye, 0.0125, 0.0125, 0.008, 0x3a2312, 0, 0, 0.008, 8);
  ell(eye, 0.006, 0.006, 0.006, 0x050505, 0, 0, 0.013, 6);
  g.eye = shareGeo(eye.build());

  /* ------- sombrero vueltiao: copa y ala con bandas negras y crema ------- */
  const hat = K();
  hat.cyl(0.285, 0.3, 0.022, CREAM, 0, 0.0, 0, 0, 0, 0, 36); // ala
  for (const [r, w] of [[0.24, 0.012], [0.265, 0.012], [0.29, 0.012], [0.215, 0.01], [0.19, 0.01]] as [number, number][]) {
    hat.torus(r, w, 0x111111, 0, 0.012, 0, Math.PI / 2, 0, 0, 36);
  }
  hat.torus(0.298, 0.012, 0x111111, 0, -0.004, 0, Math.PI / 2, 0, 0, 36);
  hat.cyl(0.135, 0.16, 0.05, 0x111111, 0, 0.035, 0, 0, 0, 0, 24);
  hat.cyl(0.12, 0.135, 0.05, CREAM, 0, 0.083, 0, 0, 0, 0, 24);
  hat.cyl(0.108, 0.12, 0.045, 0x111111, 0, 0.128, 0, 0, 0, 0, 24);
  hat.cyl(0.095, 0.108, 0.045, CREAM, 0, 0.17, 0, 0, 0, 0, 24);
  hat.cyl(0.075, 0.095, 0.04, 0x111111, 0, 0.21, 0, 0, 0, 0, 24);
  hat.cyl(0.0, 0.075, 0.02, CREAM, 0, 0.24, 0, 0, 0, 0, 24);
  // motivo de rombos zenú en el ala
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    hat.box(0.024, 0.006, 0.024, 0x111111, Math.sin(a) * 0.252, 0.018, Math.cos(a) * 0.252, 0, a + Math.PI / 4, 0);
  }
  hat.torus(0.147, 0.016, CYAN, 0, 0.056, 0, Math.PI / 2, 0, 0, 24); // cinta con color de la misión
  g.hat = shareGeo(hat.build());

  /* ------- brazos ------- */
  g.upper = shareGeo(
    ell(K(), 0.062, 0.062, 0.062, CREAM, 0, 0, 0, 10)
      .cyl(0.058, 0.05, 0.27, CREAM, 0, -0.15, 0, 0, 0, 0, 14)
      .torus(0.052, 0.011, AMBER, 0, -0.27, 0, Math.PI / 2, 0, 0, 14)
      .build(),
  );
  g.foreL = shareGeo(
    ell(K(), 0.05, 0.05, 0.05, CREAM, 0, 0, 0, 10)
      .cyl(0.047, 0.037, 0.26, SKIN, 0, -0.14, 0, 0, 0, 0, 12)
      .box(0.08, 0.04, 0.075, 0x1b2a2e, 0, -0.14, 0.0)
      .box(0.06, 0.012, 0.055, CYAN, 0, -0.14, 0.04)
      .add(new THREE.SphereGeometry(1, 10, 6), SKIN, 0, -0.295, 0.005, 0, 0, 0, 0.042, 0.06, 0.028)
      .add(new THREE.SphereGeometry(1, 8, 6), SKIN, 0.03, -0.27, 0.025, 0, 0, 0.4, 0.016, 0.03, 0.016)
      .build(),
  );
  g.foreR = shareGeo(
    ell(K(), 0.05, 0.05, 0.05, CREAM, 0, 0, 0, 10)
      .cyl(0.047, 0.037, 0.26, SKIN, 0, -0.14, 0, 0, 0, 0, 12)
      .add(new THREE.SphereGeometry(1, 10, 6), SKIN, 0, -0.295, 0.005, 0, 0, 0, 0.042, 0.06, 0.028)
      .add(new THREE.SphereGeometry(1, 8, 6), SKIN, -0.03, -0.27, 0.025, 0, 0, -0.4, 0.016, 0.03, 0.016)
      .build(),
  );

  /* ------- piernas ------- */
  g.thigh = shareGeo(
    ell(K(), 0.092, 0.092, 0.092, KHAKI, 0, 0, 0, 10)
      .cyl(0.091, 0.072, 0.43, KHAKI, 0, -0.22, 0, 0, 0, 0, 14)
      .box(0.065, 0.085, 0.03, 0x7a6b45, 0.0, -0.2, 0.082) // bolsillo cargo
      .box(0.07, 0.014, 0.032, AMBER, 0.0, -0.16, 0.084)
      .build(),
  );
  g.shin = shareGeo(
    ell(K(), 0.07, 0.07, 0.07, KHAKI, 0, 0, 0, 10)
      .cyl(0.07, 0.058, 0.3, KHAKI, 0, -0.17, 0, 0, 0, 0, 14)
      .cyl(0.066, 0.068, 0.12, 0xe6dfcb, 0, -0.34, 0, 0, 0, 0, 12) // media/bota alta
      .torus(0.064, 0.012, CREAM, 0, -0.29, 0, Math.PI / 2, 0, 0, 12)
      .build(),
  );
  g.foot = shareGeo(
    ell(K(), 0.056, 0.05, 0.072, BOOT, 0, -0.012, 0.01, 10)
      .add(new THREE.SphereGeometry(1, 10, 8), BOOT, 0, -0.02, 0.098, 0, 0, 0, 0.052, 0.04, 0.066)
      .box(0.108, 0.026, 0.27, 0x201610, 0, -0.058, 0.07)
      .box(0.1, 0.012, 0.05, AMBER, 0, -0.04, 0.0)
      .build(),
  );
  return g;
}

function proceduralRig() {
  if (!geos) geos = make();
  const g = geos;
  if (!heroMat) heroMat = shareMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0.03 }));
  const M = heroMat;
  const part = (geo: THREE.BufferGeometry) => mesh(geo, M, true, false);

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);
  hips.add(part(g.pelvis));

  const torso = new THREE.Group();
  torso.position.y = 0.06;
  hips.add(torso);
  torso.add(part(g.torso));

  const neck = new THREE.Group();
  neck.position.y = 0.6;
  torso.add(neck);
  neck.add(part(g.neck));
  const head = new THREE.Group();
  head.position.y = 0.09;
  neck.add(head);
  head.add(part(g.head));
  const eyeL = part(g.eye);
  const eyeR = part(g.eye);
  eyeL.position.set(-0.048, 0.152, 0.104);
  eyeR.position.set(0.048, 0.152, 0.104);
  eyeL.rotation.y = -0.18;
  eyeR.rotation.y = 0.18;
  head.add(eyeL, eyeR);
  const hat = part(g.hat);
  hat.position.set(0, 0.235, -0.01);
  hat.rotation.x = -0.1;
  head.add(hat);

  const arm = (side: 1 | -1) => {
    const a = new THREE.Group();
    a.position.set(side * 0.255, 0.53, 0);
    a.rotation.z = side * 0.05;
    a.add(part(g.upper));
    const f = new THREE.Group();
    f.position.y = -0.29;
    f.add(part(side === 1 ? g.foreL : g.foreR));
    a.add(f);
    torso.add(a);
    return [a, f] as const;
  };
  const leg = (side: 1 | -1) => {
    const l = new THREE.Group();
    l.position.set(side * 0.105, -0.03, 0);
    l.add(part(g.thigh));
    const s = new THREE.Group();
    s.position.y = -0.44;
    s.add(part(g.shin));
    const f = new THREE.Group();
    f.position.y = -0.41;
    f.add(part(g.foot));
    s.add(f);
    l.add(s);
    hips.add(l);
    return [l, s, f] as const;
  };
  const [armL, foreL] = arm(1);
  const [armR, foreR] = arm(-1);
  const [legL, shinL, footL] = leg(1);
  const [legR, shinR, footR] = leg(-1);

  return {root, hips, torso, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR, footL, footR, eyeL, eyeR};
}

function blenderRig(root: THREE.Group) {
  function joint(name: string) {
    const node = root.getObjectByName(name);
    if (!node) throw new Error(`Falta la articulación ${name} en el personaje`);
    return node;
  }
  root.traverse(node => { if (node instanceof THREE.Mesh) node.castShadow = true; });
  return {
    root, hips: joint('hips'), torso: joint('torso'), head: joint('head'),
    armL: joint('armL'), armR: joint('armR'), foreL: joint('foreL'), foreR: joint('foreR'),
    legL: joint('legL'), legR: joint('legR'), shinL: joint('shinL'), shinR: joint('shinR'),
    footL: joint('footL'), footR: joint('footR'), eyeL: joint('eyeL'), eyeR: joint('eyeR'),
  };
}

function animatedCharacter(model: THREE.Group, clips: THREE.AnimationClip[]): Character {
  const rig = blenderRig(model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map(clips.map(clip => [clip.name, mixer.clipAction(clip)]));
  for (const name of ['idle', 'walk', 'run', 'board', 'sit']) {
    if (!actions.has(name)) throw new Error(`Falta la animación ${name} en Ribera`);
  }
  const board = actions.get('board')!;
  board.setLoop(THREE.LoopOnce, 1);
  board.clampWhenFinished = true;
  const feet = [[rig.legL, rig.shinL, rig.footL], [rig.legR, rig.shinR, rig.footR]].map(chain => {
    const bounds = new THREE.Box3();
    for (const piece of chain[2].children) {
      if (!(piece instanceof THREE.Mesh)) continue;
      piece.geometry.computeBoundingBox();
      piece.updateMatrix();
      bounds.union(piece.geometry.boundingBox!.clone().applyMatrix4(piece.matrix));
    }
    return {chain, bounds};
  });
  const footMatrix = new THREE.Matrix4();
  const footBounds = new THREE.Box3();
  let playing: THREE.AnimationAction | undefined;
  /* V6 · libreta de campo: se muestra solo mientras Ribera escribe */
  const notebook = new THREE.Group();
  notebook.add(new THREE.Mesh(shareGeo(new Kit().box(0.19, 0.03, 0.27, TEAL, 0, 0, 0, 0, 0, 0).box(0.17, 0.034, 0.25, CREAM, 0.005, 0.002, 0).box(0.02, 0.04, 0.27, AMBER, -0.09, 0, 0).build()), mats.solid()));
  notebook.position.set(0, -0.3, 0.07);
  notebook.visible = false;
  rig.foreL.add(notebook);
  let gTarget: Gesture | null = null;
  let gCur: Gesture | null = null;
  let gW = 0;
  let gT = 0;
  const applyGesture = (dt: number, idle: boolean) => {
    const want = idle ? gTarget : null;
    // salida suave del gesto anterior antes de entrar al nuevo (sin saltos)
    if (gCur !== want) { gW = Math.max(0, gW - dt * 3.2); if (gW <= 0.001) { gCur = want; gT = 0; } }
    else gW = Math.min(1, gW + dt * 3.2);
    notebook.visible = gCur === 'write' && gW > 0.05;
    if (!gCur || gW <= 0.001) return;
    gT += dt;
    const w = gW * gW * (3 - 2 * gW);
    const A = (o: THREE.Object3D, ax: 'x' | 'y' | 'z', v: number) => { o.rotation[ax] += v * w; };
    const t = gT;
    switch (gCur) {
      case 'observe': // mano a modo de visera, cabeza que barre el horizonte
        A(rig.armR, 'x', -1.15); A(rig.foreR, 'x', -1.9); A(rig.head, 'x', -0.06); A(rig.head, 'y', Math.sin(t * 0.7) * 0.35); A(rig.torso, 'x', 0.03); break;
      case 'curious': // se inclina hacia el aparato, ladea la cabeza y se lleva la mano al mentón
        A(rig.torso, 'x', 0.14); A(rig.head, 'z', 0.2 + Math.sin(t * 1.6) * 0.03); A(rig.head, 'x', 0.1); A(rig.armR, 'x', -0.65); A(rig.foreR, 'x', -1.85 + Math.sin(t * 1.3) * 0.05); A(rig.armL, 'x', -0.12); break;
      case 'listen': // escucha atenta
        A(rig.head, 'z', -0.1); A(rig.head, 'x', -0.04 + Math.sin(t * 1.1) * 0.02); A(rig.torso, 'x', 0.03); A(rig.armL, 'x', -0.1); A(rig.armR, 'x', -0.1); break;
      case 'interact': // ambas manos al instrumento
        A(rig.torso, 'x', 0.1); A(rig.head, 'x', 0.12); A(rig.armR, 'x', -0.95); A(rig.foreR, 'x', -0.45 + Math.sin(t * 5) * 0.07); A(rig.armL, 'x', -0.75); A(rig.foreL, 'x', -0.5 + Math.sin(t * 4.2 + 1) * 0.05); break;
      case 'write': // libreta en la izquierda, escribe con la derecha
        A(rig.torso, 'x', 0.13); A(rig.head, 'x', 0.38); A(rig.armL, 'x', -0.95); A(rig.foreL, 'x', -0.85); A(rig.armR, 'x', -0.85); A(rig.foreR, 'x', -1.05 + Math.sin(t * 13) * 0.05); A(rig.foreR, 'z', Math.sin(t * 9) * 0.05); break;
      case 'cheer': // celebración: brazos en alto y pequeño rebote
        A(rig.armR, 'z', -2.45 + Math.sin(t * 9) * 0.1); A(rig.armL, 'z', 2.45 - Math.sin(t * 9) * 0.1); A(rig.head, 'x', -0.14); A(rig.torso, 'x', -0.05); break;
    }
  };
  return {
    ...rig, phase: 0, step: 0,
    gesture(g) { gTarget = g; },
    gestureState() { return { name: gCur, weight: gW }; },
    pose(mode, dt, speed, extra = 0) {
      const action = actions.get(mode)!;
      const duration = action.getClip().duration;
      if (playing !== action) {
        action.reset().play();
        if (playing) action.crossFadeFrom(playing, 0.12, false);
        playing = action;
      }
      const before = action.time;
      const moving = mode === 'walk' || mode === 'run';
      action.paused = mode === 'board';
      if (action.paused) action.time = THREE.MathUtils.clamp(extra, 0, 1) * duration;
      if (moving) action.timeScale = THREE.MathUtils.clamp(speed / (mode === 'walk' ? 3.3 : 6.4), 0.65, 1.45);
      mixer.update(dt);
      applyGesture(dt, mode === 'idle');
      if (mode !== 'sit' && mode !== 'board') {
        rig.hips.updateMatrix();
        let lowest = 0;
        for (const {chain, bounds} of feet) {
          footMatrix.copy(rig.hips.matrix);
          for (const joint of chain) {
            joint.updateMatrix();
            footMatrix.multiply(joint.matrix);
          }
          lowest = Math.min(lowest, footBounds.copy(bounds).applyMatrix4(footMatrix).min.y);
        }
        rig.hips.position.y -= lowest;
        if (gCur === 'cheer') rig.hips.position.y += Math.abs(Math.sin(gT * 6)) * 0.07 * gW;
      }
      this.phase = action.time / duration * Math.PI * 2;
      return moving && (Math.floor(before * 2 / duration) !== Math.floor(action.time * 2 / duration));
    },
  };
}

export function buildCharacter(model?: THREE.Group, clips: THREE.AnimationClip[] = []): Character {
  if (model) return animatedCharacter(model, clips);
  const {root, hips, torso, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR, footL, footR, eyeL, eyeR}
    = proceduralRig();
  let blinkT = 2 + Math.random() * 2;
  let blink = 0;
  let glance = 0;
  let glanceT = 3;
  let time = Math.random() * 10;
  let sway = 0;

  const c: Character = {
    root, hips, torso, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR, footL, footR, phase: 0, step: 0,
    gesture() { /* el personaje procedural de reserva no usa gestos */ },
    gestureState() { return { name: null, weight: 0 }; },
    pose(mode, dt, speed, extra = 0) {
      time += dt;
      let stepped = false;
      const k = 12;
      // parpadeo y miradas
      blinkT -= dt;
      if (blinkT < 0) {
        blink = 0.14;
        blinkT = 2.2 + Math.random() * 3.5;
      }
      if (blink > 0) blink -= dt;
      const b = blink > 0 ? 0.12 : 1;
      eyeL.scale.y = damp(eyeL.scale.y, b, 40, dt);
      eyeR.scale.y = eyeL.scale.y;

      const turn = mode === 'board' ? 0 : extra;
      if (mode === 'walk' || mode === 'run') {
        const run = mode === 'run';
        const f = run ? 9.2 : 6.4;
        const prev = Math.sin(this.phase);
        this.phase += dt * f * Math.min(1.45, 0.55 + speed * 0.24);
        const now = Math.sin(this.phase);
        if ((prev < 0 && now >= 0) || (prev > 0 && now <= 0)) stepped = true;
        const amp = run ? 0.95 : 0.58;
        const s = now;
        const co = Math.cos(this.phase);
        legL.rotation.x = damp(legL.rotation.x, s * amp, k, dt);
        legR.rotation.x = damp(legR.rotation.x, -s * amp, k, dt);
        shinL.rotation.x = damp(shinL.rotation.x, Math.max(0, -co) * amp * 1.25 + 0.06, k, dt);
        shinR.rotation.x = damp(shinR.rotation.x, Math.max(0, co) * amp * 1.25 + 0.06, k, dt);
        // el pie compensa para quedar plano en apoyo y apunta hacia abajo al despegar
        footL.rotation.x = damp(footL.rotation.x, -(legL.rotation.x + shinL.rotation.x) - 0.5 * Math.max(0, s) * amp, 24, dt);
        footR.rotation.x = damp(footR.rotation.x, -(legR.rotation.x + shinR.rotation.x) - 0.5 * Math.max(0, -s) * amp, 24, dt);
        const sw = run ? 0.95 : 0.7;
        armL.rotation.x = damp(armL.rotation.x, -s * amp * sw, k, dt);
        armR.rotation.x = damp(armR.rotation.x, s * amp * sw, k, dt);
        armL.rotation.z = damp(armL.rotation.z, 0.06, k, dt);
        armR.rotation.z = damp(armR.rotation.z, -0.06, k, dt);
        const elbow = run ? -1.35 : -0.3 - Math.abs(s) * 0.15;
        foreL.rotation.x = damp(foreL.rotation.x, elbow, k, dt);
        foreR.rotation.x = damp(foreR.rotation.x, elbow, k, dt);
        torso.rotation.x = damp(torso.rotation.x, run ? 0.2 : 0.07, k, dt);
        torso.rotation.y = damp(torso.rotation.y, s * (run ? 0.22 : 0.12), k, dt); // contrarrotación del torso
        torso.rotation.z = damp(torso.rotation.z, -Math.max(-0.2, Math.min(0.2, turn * 0.06)), 6, dt);
        hips.rotation.y = damp(hips.rotation.y, -s * (run ? 0.16 : 0.08), k, dt);
        hips.rotation.z = damp(hips.rotation.z, s * 0.03, k, dt);
        hips.position.y = damp(hips.position.y, 0.935 + Math.abs(co) * (run ? 0.06 : 0.03) - 0.025, 22, dt);
        head.rotation.y = damp(head.rotation.y, -torso.rotation.y * 0.8, 8, dt);
        head.rotation.x = damp(head.rotation.x, run ? -0.12 : -0.03, 8, dt);
      } else if (mode === 'sit') {
        legL.rotation.x = damp(legL.rotation.x, -1.5, k, dt);
        legR.rotation.x = damp(legR.rotation.x, -1.5, k, dt);
        shinL.rotation.x = damp(shinL.rotation.x, 1.45, k, dt);
        shinR.rotation.x = damp(shinR.rotation.x, 1.45, k, dt);
        footL.rotation.x = damp(footL.rotation.x, 0.0, k, dt);
        footR.rotation.x = damp(footR.rotation.x, 0.0, k, dt);
        // manos sobre el control, con leve vaivén según el viaje
        armL.rotation.x = damp(armL.rotation.x, -0.95, k, dt);
        armR.rotation.x = damp(armR.rotation.x, -0.95, k, dt);
        armL.rotation.z = damp(armL.rotation.z, 0.12, k, dt);
        armR.rotation.z = damp(armR.rotation.z, -0.12, k, dt);
        foreL.rotation.x = damp(foreL.rotation.x, -0.55, k, dt);
        foreR.rotation.x = damp(foreR.rotation.x, -0.55, k, dt);
        torso.rotation.x = damp(torso.rotation.x, 0.04, k, dt);
        torso.rotation.y = damp(torso.rotation.y, 0, k, dt);
        torso.rotation.z = damp(torso.rotation.z, 0, k, dt);
        hips.rotation.y = damp(hips.rotation.y, 0, k, dt);
        hips.rotation.z = damp(hips.rotation.z, 0, k, dt);
        hips.position.y = damp(hips.position.y, 0.5, 10, dt);
        head.rotation.y = damp(head.rotation.y, 0, 6, dt);
        head.rotation.x = damp(head.rotation.x, 0, 6, dt);
      } else if (mode === 'board') {
        // paso alto para subir a la vagoneta: levanta una pierna, se apoya con las manos y se sienta
        const p = Math.min(1, Math.max(0, extra));
        const lift = Math.sin(p * Math.PI);
        legL.rotation.x = damp(legL.rotation.x, -1.15 * lift - 1.5 * p * p, 16, dt);
        shinL.rotation.x = damp(shinL.rotation.x, 1.0 * lift + 1.45 * p * p, 16, dt);
        legR.rotation.x = damp(legR.rotation.x, -0.2 - 1.3 * p * p, 16, dt);
        shinR.rotation.x = damp(shinR.rotation.x, 0.2 + 1.2 * p * p, 16, dt);
        footL.rotation.x = damp(footL.rotation.x, 0.2, 16, dt);
        footR.rotation.x = damp(footR.rotation.x, 0, 16, dt);
        armL.rotation.x = damp(armL.rotation.x, -1.3 * lift - 0.95 * p, 16, dt);
        armR.rotation.x = damp(armR.rotation.x, -0.6 * lift - 0.95 * p, 16, dt);
        foreL.rotation.x = damp(foreL.rotation.x, -0.6, 16, dt);
        foreR.rotation.x = damp(foreR.rotation.x, -0.6, 16, dt);
        torso.rotation.x = damp(torso.rotation.x, 0.25 * lift, 16, dt);
        hips.position.y = damp(hips.position.y, 0.92 - 0.42 * p * p, 16, dt);
      } else {
        // reposo con respiración, cambio de apoyo y miradas
        const br = Math.sin(time * 1.9) * 0.012;
        sway = damp(sway, Math.sin(time * 0.45) * 0.03, 2, dt);
        const turning = Math.abs(turn) > 0.9;
        const sh = turning ? Math.sin(time * 9) : 0;
        legL.rotation.x = damp(legL.rotation.x, turning ? Math.max(0, sh) * 0.3 : 0, k, dt);
        legR.rotation.x = damp(legR.rotation.x, turning ? Math.max(0, -sh) * 0.3 : 0, k, dt);
        shinL.rotation.x = damp(shinL.rotation.x, turning ? Math.max(0, sh) * 0.4 : 0.02, k, dt);
        shinR.rotation.x = damp(shinR.rotation.x, turning ? Math.max(0, -sh) * 0.4 : 0.02, k, dt);
        footL.rotation.x = damp(footL.rotation.x, -(legL.rotation.x + shinL.rotation.x), 12, dt);
        footR.rotation.x = damp(footR.rotation.x, -(legR.rotation.x + shinR.rotation.x), 12, dt);
        armL.rotation.x = damp(armL.rotation.x, br * 3 + (turning ? -0.2 : 0), k, dt);
        armR.rotation.x = damp(armR.rotation.x, -br * 3 + (turning ? 0.2 : 0), k, dt);
        armL.rotation.z = damp(armL.rotation.z, 0.07, k, dt);
        armR.rotation.z = damp(armR.rotation.z, -0.07, k, dt);
        foreL.rotation.x = damp(foreL.rotation.x, -0.18, k, dt);
        foreR.rotation.x = damp(foreR.rotation.x, -0.18, k, dt);
        torso.rotation.x = damp(torso.rotation.x, br + 0.01, k, dt);
        torso.rotation.y = damp(torso.rotation.y, turning ? Math.sign(turn) * -0.18 : 0, 8, dt);
        torso.rotation.z = damp(torso.rotation.z, sway, k, dt);
        hips.rotation.y = damp(hips.rotation.y, 0, k, dt);
        hips.rotation.z = damp(hips.rotation.z, -sway * 0.6, k, dt);
        hips.position.y = damp(hips.position.y, 0.92 + br * 0.5, 12, dt);
        glanceT -= dt;
        if (glanceT < 0) {
          glance = (Math.random() - 0.5) * 0.8;
          glanceT = 2 + Math.random() * 3;
        }
        head.rotation.y = damp(head.rotation.y, glance, 3, dt);
        head.rotation.x = damp(head.rotation.x, Math.sin(time * 0.7) * 0.03, 3, dt);
      }
      return stepped;
    },
  };
  root.scale.setScalar(1.0);
  return c;
}
