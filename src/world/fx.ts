import * as THREE from 'three';

/** Chispas de activación (pool fijo reutilizable) y partículas ambientales (polen/luciérnagas). */
export class Sparks {
  points: THREE.Points;
  private pos: Float32Array;
  private col: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private n: number;
  private head = 0;
  constructor(n = 220) {
    this.n = n;
    this.pos = new Float32Array(n * 3).fill(-9999);
    this.col = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.28, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.points.frustumCulled = false;
  }
  burst(p: THREE.Vector3, color: number, count = 24) {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const k = this.head++ % this.n;
      this.pos[k * 3] = p.x;
      this.pos[k * 3 + 1] = p.y;
      this.pos[k * 3 + 2] = p.z;
      const a = Math.random() * Math.PI * 2;
      const u = Math.random() * 0.9 + 0.1;
      this.vel[k * 3] = Math.cos(a) * u * 3;
      this.vel[k * 3 + 1] = 2 + Math.random() * 4;
      this.vel[k * 3 + 2] = Math.sin(a) * u * 3;
      this.col[k * 3] = c.r;
      this.col[k * 3 + 1] = c.g;
      this.col[k * 3 + 2] = c.b;
      this.life[k] = 0.8 + Math.random() * 0.8;
    }
  }
  update(dt: number) {
    let any = false;
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue;
      any = true;
      this.life[k] -= dt;
      this.vel[k * 3 + 1] -= 7 * dt;
      this.pos[k * 3] += this.vel[k * 3] * dt;
      this.pos[k * 3 + 1] += this.vel[k * 3 + 1] * dt;
      this.pos[k * 3 + 2] += this.vel[k * 3 + 2] * dt;
      if (this.life[k] <= 0) this.pos[k * 3 + 1] = -9999;
    }
    if (any) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
    }
  }
  dispose() {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
    this.points.removeFromParent();
  }
}

export class Ambient {
  points: THREE.Points;
  private pos: Float32Array;
  private seed: Float32Array;
  private n: number;
  constructor(n: number) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.seed = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) this.seed[i] = Math.random() * 100;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffe9b0, size: 0.12, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.points.frustumCulled = false;
    this.points.visible = n > 0;
  }
  update(t: number, c: THREE.Vector3) {
    for (let i = 0; i < this.n; i++) {
      const s = i * 3;
      this.pos[s] = c.x + ((this.seed[s] * 7.1 + t * 0.3 + Math.sin(t * 0.5 + this.seed[s]) * 1.5) % 40) - 20;
      this.pos[s + 1] = c.y + 0.5 + ((this.seed[s + 1] * 3.3 + t * 0.15) % 9);
      this.pos[s + 2] = c.z + ((this.seed[s + 2] * 5.7 + t * 0.2 + Math.cos(t * 0.4 + this.seed[s + 2]) * 1.5) % 40) - 20;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
  dispose() {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
    this.points.removeFromParent();
  }
}
