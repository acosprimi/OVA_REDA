import type { Vector3 } from 'three';
import type { Collision } from './collision';

export const PHYSICS_STEP = 1 / 60;
const RADIUS = 0.50;
type Axis = { velocity: number; derivative: number };

// Respuesta críticamente amortiguada al cambio de velocidad objetivo.
// Adapta los resortes de velocidad y orientación del controlador peatonal de Sketchbook.
function spring(axis: Axis, target: number, frequency: number) {
  const delta = axis.velocity - target;
  const coefficient = axis.derivative + frequency * delta;
  const decay = Math.exp(-frequency * PHYSICS_STEP);
  axis.velocity = target + (delta + coefficient * PHYSICS_STEP) * decay;
  axis.derivative = (axis.derivative - frequency * coefficient * PHYSICS_STEP) * decay;
}

export class Pedestrian {
  private remainder = 0;
  private lateral: Axis = { velocity: 0, derivative: 0 };
  private forward: Axis = { velocity: 0, derivative: 0 };
  private turn: Axis = { velocity: 0, derivative: 0 };
  private vertical = 0;
  speed = 0;
  grounded = true;

  reset(heading: number) {
    this.remainder = this.vertical = this.speed = 0;
    this.lateral = { velocity: 0, derivative: 0 };
    this.forward = { velocity: 0, derivative: 0 };
    this.turn = { velocity: heading, derivative: 0 };
    this.grounded = true;
  }

  update(dt: number, feet: Vector3, move: { x: number; y: number }, yaw: number,
    run: boolean, firstPerson: boolean, solid: Collision, groundAt: (x: number, z: number) => number | null) {
    const moving = Math.hypot(move.x, move.y) > 0.08;
    const pace = moving ? (run ? 6.4 : 3.3) : 0;
    const vx = (Math.sin(yaw) * move.y - Math.cos(yaw) * move.x) * pace;
    const vz = (Math.cos(yaw) * move.y + Math.sin(yaw) * move.x) * pace;
    this.remainder += Math.min(0.25, Math.max(0, dt));
    while (this.remainder + 1e-10 >= PHYSICS_STEP) {
      this.remainder -= PHYSICS_STEP;
      spring(this.lateral, vx, 19);
      spring(this.forward, vz, 19);
      const x = feet.x, z = feet.z;
      feet.x += this.lateral.velocity * PHYSICS_STEP;
      feet.z += this.forward.velocity * PHYSICS_STEP;
      solid.resolve(feet, RADIUS);
      // Sonda vertical en la posición resuelta. Rechaza huecos y escalones no transitables.
      let ground = groundAt(feet.x, feet.z);
      if (ground === null || ground - feet.y > 0.24) {
        feet.x = x; feet.z = z;
        ground = groundAt(x, z);
      }
      if (ground !== null) {
        this.vertical -= 18 * PHYSICS_STEP;
        feet.y += this.vertical * PHYSICS_STEP;
        if (feet.y <= ground || (this.grounded && feet.y - ground < 0.12)) {
          feet.y = ground;
          this.vertical = 0;
          this.grounded = true;
        } else this.grounded = false;
      }
      this.speed = Math.hypot(feet.x - x, feet.z - z) / PHYSICS_STEP;
      if (firstPerson || moving) {
        const target = firstPerson ? yaw : Math.atan2(vx, vz);
        const offset = target - this.turn.velocity;
        spring(this.turn, this.turn.velocity + Math.atan2(Math.sin(offset), Math.cos(offset)), 17);
      }
    }
    return this.turn.velocity;
  }
}
