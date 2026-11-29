import * as THREE from 'three';
import type { Collision } from './collision';
import { angleDiff, clamp, damp } from './kit';

export interface RigOpts {
  head: number; // altura del punto de mira en tercera persona
  eye: number; // altura de ojos en primera persona
  dist: number;
  collision: Collision | null;
  ground: (x: number, z: number) => number;
  base: number; // altura de la superficie actual
  autoYaw: number | null; // si se define, la cámara regresa suavemente detrás del vehículo
  reduce: boolean;
  speed01?: number;
}

/** Cámara en primera y tercera persona con evasión de obstáculos (marcha del rayo contra volúmenes). */
export class CameraRig {
  yaw = Math.PI / 2;
  pitch = 0.28;
  mode: 'first' | 'third' = 'third';
  private curDist = 4;
  private idle = 0;
  private orbitTarget = new THREE.Vector3();
  private resetTarget = true;
  private tmp = new THREE.Vector3();

  look(dx: number, dy: number) {
    if (Math.abs(dx) + Math.abs(dy) > 0) this.idle = 0;
    this.yaw -= dx;
    this.pitch = clamp(this.pitch + dy, this.mode === 'first' ? -1.2 : -0.35, this.mode === 'first' ? 1.2 : 1.25);
  }

  snap(yaw: number) {
    this.yaw = yaw;
    this.curDist = 2;
    this.resetTarget = true;
  }

  update(dt: number, cam: THREE.PerspectiveCamera, focus: THREE.Vector3, o: RigOpts) {
    this.idle += dt;
    if (o.autoYaw !== null && this.idle > 2) this.yaw += angleDiff(this.yaw, o.autoYaw) * (1 - Math.exp(-1.6 * dt));
    const fovT = o.reduce ? 62 : 62 + (o.speed01 ?? 0) * 9;
    cam.fov = damp(cam.fov, this.mode === 'first' ? Math.max(70, fovT) : fovT, 4, dt);
    cam.updateProjectionMatrix();
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    if (this.mode === 'first') {
      cam.position.set(focus.x, focus.y + o.eye, focus.z);
      const cp = Math.cos(this.pitch);
      this.tmp.set(cam.position.x + sy * cp, cam.position.y - Math.sin(this.pitch), cam.position.z + cy * cp);
      cam.lookAt(this.tmp);
      return;
    }
    const target = new THREE.Vector3(focus.x, focus.y + o.head, focus.z);
    // Objetivo orbital de Sketchbook con seguimiento independiente de los fps.
    if (this.resetTarget || this.orbitTarget.distanceToSquared(target) > 16 || o.reduce) this.orbitTarget.copy(target);
    else this.orbitTarget.lerp(target, 1 - Math.exp(-18 * dt));
    this.resetTarget = false;
    target.copy(this.orbitTarget);
    const cp = Math.cos(this.pitch);
    const dir = new THREE.Vector3(-sy * cp, Math.sin(this.pitch), -cy * cp);
    let allowed = o.dist;
    const p = new THREE.Vector3();
    for (let i = 1; i <= 12; i++) {
      const d = (o.dist * i) / 12;
      p.copy(target).addScaledVector(dir, d);
      const g = o.ground(p.x, p.z);
      if (p.y < g + 0.5 || (o.collision && o.collision.blocksPoint(p.x, p.y, p.z, o.base))) {
        allowed = Math.max(0.6, d - 0.5);
        break;
      }
    }
    this.curDist = allowed < this.curDist ? allowed : damp(this.curDist, allowed, 3, dt);
    cam.position.copy(target).addScaledVector(dir, this.curDist);
    const g = o.ground(cam.position.x, cam.position.z);
    if (cam.position.y < g + 0.5) cam.position.y = g + 0.5;
    cam.lookAt(target);
  }
}
