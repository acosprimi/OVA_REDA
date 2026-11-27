import * as THREE from 'three';
import { Kit, mats, mesh, shareGeo, shareMat, damp } from '../engine/kit';

/**
 * SINU-01 (V2): compañero de expedición.
 * Carcasa crema con casquete verde-azulado, pantalla facial expresiva (canvas), anillo luminoso, dos turbinas con aspas,
 * antena con luz de estado, lente de escaneo y puntero láser para señalar objetos.
 * Animaciones: flotación, seguimiento (inclinación según movimiento), escaneo, espera, guía, hablar, pensar y celebrar.
 */
export type DroneState = 'idle' | 'scan' | 'celebrate' | 'talk' | 'wait' | 'guide' | 'point' | 'think';
export type Face = 'neutral' | 'happy' | 'talk' | 'scan' | 'think' | 'sleepy' | 'celebrate' | 'look' | 'wow';

export interface Drone {
  root: THREE.Group;
  eyeMat: THREE.MeshBasicMaterial;
  state: DroneState;
  beam: THREE.Mesh;
  face: Face;
  /** el audio de SINU-01 está sonando (anima la boca) */
  speaking: boolean;
  /** segundos que lleva sin actividad del jugador (para la expresión de espera) */
  idleFor: number;
  pointAt(target: THREE.Vector3 | null): void;
  update(dt: number, t: number): void;
}

let geos: Record<string, THREE.BufferGeometry> | null = null;

function drawFace(ctx: CanvasRenderingContext2D, face: Face, t: number, open: number, blink: number, mouth: number, look: number) {
  const W = 256;
  const H = 128;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#07201f';
  ctx.fillRect(0, 0, W, H);
  const col = face === 'scan' ? '#E8B763' : '#50C8C3';
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  const ey = 52;
  const eyes = (w: number, h: number, dx = 0, dy = 0) => {
    for (const x of [86, 170]) {
      const hh = Math.max(3, h * open * blink);
      ctx.beginPath();
      ctx.roundRect(x - w / 2 + dx, ey - hh / 2 + dy, w, hh, Math.min(w, hh) / 2.2);
      ctx.fill();
    }
  };
  const smile = (w: number, y: number, depth: number) => {
    ctx.beginPath();
    ctx.moveTo(128 - w, y);
    ctx.quadraticCurveTo(128, y + depth, 128 + w, y);
    ctx.stroke();
  };
  switch (face) {
    case 'happy':
      for (const x of [86, 170]) {
        ctx.beginPath();
        ctx.arc(x, ey + 14, 22, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      smile(30, 96, 22);
      break;
    case 'celebrate':
      for (const x of [86, 170]) {
        const r = 20 + Math.sin(t * 10) * 3;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2 + t * 2;
          const rr = i % 2 ? r * 0.45 : r;
          ctx.lineTo(x + Math.cos(a) * rr, ey + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(128, 98, 28, 14 + Math.abs(Math.sin(t * 8)) * 6, 0, 0, Math.PI);
      ctx.fill();
      break;
    case 'talk':
      eyes(38, 46);
      ctx.beginPath();
      ctx.ellipse(128, 98, 20 + mouth * 12, 4 + mouth * 15, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'scan': {
      eyes(46, 14);
      const x = 128 + Math.sin(t * 4) * 78;
      ctx.fillRect(x - 3, 20, 6, 88);
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x - 24, 20, 48, 88);
      ctx.globalAlpha = 1;
      break;
    }
    case 'think':
      eyes(34, 40, 8, -10);
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.35 + 0.65 * (Math.sin(t * 5 - i * 1.2) * 0.5 + 0.5);
        ctx.beginPath();
        ctx.arc(104 + i * 24, 100, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    case 'sleepy':
      ctx.lineWidth = 8;
      for (const x of [86, 170]) {
        ctx.beginPath();
        ctx.arc(x, ey, 20, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
      ctx.font = 'bold 28px system-ui';
      ctx.fillText('z', 206, 40 + Math.sin(t * 2) * 4);
      ctx.font = 'bold 20px system-ui';
      ctx.fillText('z', 226, 24 + Math.sin(t * 2 + 1) * 4);
      break;
    case 'wow':
      for (const x of [86, 170]) {
        ctx.beginPath();
        ctx.arc(x, ey, 26 * open, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#06191b';
        ctx.beginPath();
        ctx.arc(x + look * 8, ey, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
      }
      smile(16, 98, 10);
      break;
    case 'look':
      eyes(36, 46, look * 14, 0);
      smile(20, 98, 12);
      break;
    default:
      eyes(36, 46);
      smile(22, 98, 14);
  }
}

export function buildDrone(): Drone {
  if (!geos) {
    const g: Record<string, THREE.BufferGeometry> = {};
    g.shell = shareGeo(
      new Kit()
        .sphere(1, 0xf3eee0, 0, 0, 0, 0.32, 0.25, 0.3, 18)
        .sphere(1, 0x2a6a66, 0, 0.085, -0.02, 0.29, 0.17, 0.27, 16)
        .sphere(1, 0x1b2a2e, 0, -0.14, 0, 0.22, 0.12, 0.22, 12)
        .box(0.3, 0.018, 0.045, 0xe8b763, 0, 0.215, -0.05)
        .box(0.22, 0.018, 0.045, 0xe8b763, 0, 0.205, 0.07, 0.35, 0, 0)
        .cyl(0.012, 0.012, 0.2, 0xa8b3b6, 0.09, 0.33, -0.08, 0, 0, 0, 6)
        .box(0.12, 0.03, 0.03, 0xe8b763, 0, 0.04, -0.28)
        .build(),
    );
    g.bezel = shareGeo(new Kit().box(0.4, 0.25, 0.05, 0x0b1a1c, 0, 0, 0).box(0.43, 0.02, 0.04, 0x50c8c3, 0, 0.133, 0.0).box(0.43, 0.02, 0.04, 0x50c8c3, 0, -0.133, 0.0).build());
    g.pod = shareGeo(
      new Kit()
        .cyl(0.13, 0.13, 0.1, 0x2a4f52, 0, 0, 0, 0, 0, 0, 14)
        .cyl(0.1, 0.1, 0.12, 0x0b1a1c, 0, 0, 0, 0, 0, 0, 14)
        .torus(0.13, 0.016, 0xe8b763, 0, 0.05, 0, Math.PI / 2, 0, 0, 16)
        .box(0.3, 0.035, 0.05, 0x2a4f52, 0, 0, 0)
        .build(),
    );
    g.rotor = shareGeo(new Kit().box(0.2, 0.008, 0.026, 0x50c8c3, 0, 0, 0).box(0.026, 0.008, 0.2, 0x50c8c3, 0, 0, 0).build());
    g.ring = shareGeo(new THREE.TorusGeometry(0.325, 0.014, 6, 36).rotateX(Math.PI / 2));
    g.lens = shareGeo(new THREE.SphereGeometry(0.06, 10, 8));
    g.beam = shareGeo(new THREE.ConeGeometry(0.9, 2.4, 14, 1, true).translate(0, -1.2, 0));
    g.laser = shareGeo(new THREE.CylinderGeometry(0.012, 0.03, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2));
    g.dot = shareGeo(new THREE.SphereGeometry(0.07, 8, 6));
    geos = g;
  }
  const g = geos;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const shellMat = shareMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.15 }));
  body.add(mesh(g.shell, shellMat));

  // pantalla facial
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const bezel = mesh(g.bezel, mats.metal(), false, false);
  bezel.material = shareMat(new THREE.MeshBasicMaterial({ vertexColors: true }));
  bezel.position.set(0, 0.015, 0.29);
  bezel.scale.setScalar(0.95);
  body.add(bezel);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.18), screenMat);
  screen.position.set(0, 0.015, 0.319);
  body.add(screen);

  const eyeMat = shareMat(new THREE.MeshBasicMaterial({ color: 0x50c8c3 }));
  const ring = new THREE.Mesh(g.ring, mats.glowSoft(0x50c8c3, 0.85));
  ring.position.y = -0.04;
  body.add(ring);
  const lens = new THREE.Mesh(g.lens, eyeMat);
  lens.position.set(0, -0.2, 0.05);
  lens.scale.set(1, 0.6, 1);
  body.add(lens);
  const tip = new THREE.Mesh(g.lens, eyeMat);
  tip.scale.setScalar(0.4);
  tip.position.set(0.09, 0.44, -0.08);
  body.add(tip);

  const pods: THREE.Group[] = [];
  const rotors: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const pod = new THREE.Group();
    pod.position.set(s * 0.43, 0.03, -0.02);
    pod.add(mesh(g.pod, shellMat, false, false));
    const r = new THREE.Mesh(g.rotor, mats.glowSoft(0x50c8c3, 0.75));
    r.position.y = 0.07;
    pod.add(r);
    rotors.push(r);
    const arm = mesh(shareGeo(new Kit().box(0.16, 0.03, 0.04, 0x2a4f52, 0, 0, 0).build()), shellMat, false, false);
    arm.position.set(-s * 0.1, 0, 0);
    pod.add(arm);
    body.add(pod);
    pods.push(pod);
  }

  const beam = new THREE.Mesh(g.beam, mats.glowSoft(0xe8b763, 0.26));
  beam.position.set(0, -0.2, 0.1);
  beam.rotation.x = 0.55;
  beam.visible = false;
  body.add(beam);

  // puntero láser hacia el objeto de interés
  const laser = new THREE.Mesh(g.laser, mats.glowSoft(0xe8b763, 0.75));
  const dot = new THREE.Mesh(g.dot, mats.glow(0xe8b763));
  laser.visible = false;
  dot.visible = false;
  root.add(laser);
  root.add(dot);

  let target: THREE.Vector3 | null = null;
  const tw = new THREE.Vector3();
  const lw = new THREE.Vector3();
  const prev = new THREE.Vector3();
  let init = false;
  const vloc = new THREE.Vector3();
  let blinkT = 2;
  let blink = 1;
  let lookT = 0;
  let look = 0;
  let acc = 0;
  let sig = '';
  let tilt = new THREE.Vector2();

  const d: Drone = {
    root, eyeMat, state: 'idle', beam, face: 'neutral', speaking: false, idleFor: 0,
    pointAt(v) {
      target = v ? v.clone() : null;
    },
    update(dt, t) {
      const st = this.state;
      rotors.forEach((r, i) => (r.rotation.y += dt * (30 + i * 3)));
      // velocidad local → inclinación natural al seguir al jugador
      if (!init) {
        prev.copy(root.position);
        init = true;
      }
      vloc.copy(root.position).sub(prev).divideScalar(Math.max(dt, 1e-4));
      prev.copy(root.position);
      vloc.applyAxisAngle(new THREE.Vector3(0, 1, 0), -root.rotation.y);
      tilt.x = damp(tilt.x, Math.max(-0.35, Math.min(0.35, vloc.z * 0.05)), 5, dt);
      tilt.y = damp(tilt.y, Math.max(-0.35, Math.min(0.35, -vloc.x * 0.05)), 5, dt);
      body.rotation.x = tilt.x + Math.sin(t * 1.4) * 0.025;
      body.rotation.z = tilt.y + Math.sin(t * 1.1 + 1) * 0.04;
      body.position.y = Math.sin(t * 2.2) * 0.06;
      pods.forEach((p, i) => (p.rotation.z = Math.sin(t * 2 + i) * 0.05 + (i ? -1 : 1) * tilt.x * 0.4));
      beam.visible = st === 'scan';
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(t * 3) * 0.25;

      // expresión según estado de la misión
      let face: Face = 'neutral';
      let open = 1;
      let mouth = 0;
      let ringCol = 0x50c8c3;
      if (this.speaking || st === 'talk') {
        face = 'talk';
        mouth = Math.abs(Math.sin(t * 13)) * 0.6 + Math.abs(Math.sin(t * 7.3)) * 0.4;
        ringCol = 0xe8b763;
      } else if (st === 'scan') {
        face = 'scan';
        ringCol = 0xe8b763;
      } else if (st === 'celebrate') {
        face = 'celebrate';
        ringCol = new THREE.Color().setHSL((t * 1.5) % 1, 0.8, 0.6).getHex();
      } else if (st === 'think') face = 'think';
      else if (st === 'guide' || st === 'point') face = 'happy';
      else if (st === 'wait' || this.idleFor > 6) face = this.idleFor > 40 ? 'sleepy' : 'look';
      this.face = face;
      eyeMat.color.setHex(ringCol);
      (ring.material as THREE.MeshBasicMaterial).color.setHex(ringCol);

      blinkT -= dt;
      if (blinkT < 0) {
        blink = 0.1;
        blinkT = 2.5 + Math.random() * 2.5;
      }
      blink = damp(blink, blinkT > 2.4 ? 0.1 : 1, 30, dt);
      lookT -= dt;
      if (lookT < 0) {
        look = [-1, 0, 1][Math.floor(Math.random() * 3)];
        lookT = 1.2 + Math.random() * 1.8;
      }

      // movimiento propio del estado
      if (st === 'scan') body.rotation.y = Math.sin(t * 3) * 0.55;
      else if (st === 'celebrate') {
        body.rotation.y += dt * 8;
        body.position.y += Math.abs(Math.sin(t * 6)) * 0.3;
      } else if (st === 'wait' || this.idleFor > 6) body.rotation.y = damp(body.rotation.y, Math.sin(t * 0.8) * 0.5, 2, dt);
      else body.rotation.y = damp(body.rotation.y, 0, 5, dt);
      if (st === 'think') body.rotation.z += Math.sin(t * 2) * 0.12;

      // puntero
      if (target && (st === 'point' || st === 'guide' || st === 'talk' || st === 'idle')) {
        root.updateWorldMatrix(true, false);
        root.getWorldPosition(lw);
        lw.y += 0.0;
        tw.copy(target);
        const dist = Math.min(7, lw.distanceTo(tw));
        const dir = tw.clone().sub(lw).normalize();
        laser.visible = dot.visible = true;
        laser.position.copy(root.worldToLocal(lw.clone().addScaledVector(dir, 0.3)));
        laser.scale.set(1, 1, Math.max(0.2, dist - 0.3));
        laser.lookAt(tw);
        dot.position.copy(root.worldToLocal(lw.clone().addScaledVector(dir, dist)));
        dot.scale.setScalar(0.8 + Math.sin(t * 8) * 0.25);
      } else laser.visible = dot.visible = false;

      // textura de la pantalla (máx. ~20 Hz y solo si cambia)
      acc += dt;
      const s2 = `${face}|${Math.round(blink * 4)}|${Math.round(mouth * 6)}|${look}|${face === 'scan' || face === 'celebrate' || face === 'think' || face === 'sleepy' ? Math.round(t * 14) : 0}`;
      if (s2 !== sig && acc > 0.05) {
        sig = s2;
        acc = 0;
        drawFace(ctx, face, t, open, blink, mouth, look);
        tex.needsUpdate = true;
      }
    },
  };
  void tip;
  void lens;
  return d;
}
