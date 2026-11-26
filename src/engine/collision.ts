import * as THREE from 'three';

export interface AABB {
  minx: number;
  maxx: number;
  minz: number;
  maxz: number;
  miny?: number;
  maxy?: number;
}

/** Colisiones 2D (círculo del jugador vs. rectángulos) + límites de la estación. */
export class Collision {
  boxes: AABB[] = [];
  bounds: AABB | null = null;
  /** obstáculos dinámicos (p. ej. la vagoneta estacionada) */
  extra: AABB[] = [];

  setStationColliders(list: AABB[]) {
    this.boxes = list;
  }

  private all(): AABB[] {
    return this.extra.length ? [...this.boxes, ...this.extra] : this.boxes;
  }

  /** Resuelve la posición XZ del jugador. */
  resolve(p: THREE.Vector3, radius: number) {
    if (this.bounds) {
      const b = this.bounds;
      p.x = Math.min(b.maxx - radius, Math.max(b.minx + radius, p.x));
      p.z = Math.min(b.maxz - radius, Math.max(b.minz + radius, p.z));
    }
    for (let it = 0; it < 2; it++) {
      for (const b of this.all()) {
        const cx = Math.min(b.maxx, Math.max(b.minx, p.x));
        const cz = Math.min(b.maxz, Math.max(b.minz, p.z));
        const dx = p.x - cx;
        const dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < radius * radius) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            p.x = cx + (dx / d) * radius;
            p.z = cz + (dz / d) * radius;
          } else {
            // centro dentro de la caja: empujar por el eje de menor penetración
            const l = p.x - b.minx, r = b.maxx - p.x, t = p.z - b.minz, bt = b.maxz - p.z;
            const m = Math.min(l, r, t, bt);
            if (m === l) p.x = b.minx - radius;
            else if (m === r) p.x = b.maxx + radius;
            else if (m === t) p.z = b.minz - radius;
            else p.z = b.maxz + radius;
          }
        }
      }
    }
  }

  /** ¿El punto 3D de la cámara está dentro de algún volumen sólido? */
  blocksPoint(x: number, y: number, z: number, base: number): boolean {
    for (const b of this.all()) {
      if (x > b.minx - 0.1 && x < b.maxx + 0.1 && z > b.minz - 0.1 && z < b.maxz + 0.1) {
        const lo = b.miny ?? base;
        const hi = b.maxy ?? base + 3;
        if (y > lo - 0.1 && y < hi + 0.1) return true;
      }
    }
    return false;
  }
}
