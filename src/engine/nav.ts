import type { AABB } from './collision';

/**
 * Navegación por cuadrícula + A* (8 vecinos, sin cortar esquinas) y suavizado por línea de visión.
 * Se construye por estación a partir de los mismos colliders que usa el jugador, inflados por su radio,
 * de modo que la ruta rodea edificios, muros, maquinaria y la vagoneta estacionada.
 */
export interface P2 {
  x: number;
  z: number;
}

class Heap {
  private a: number[] = [];
  constructor(private f: Float32Array) {}
  get size() {
    return this.a.length;
  }
  push(i: number) {
    const a = this.a;
    a.push(i);
    let c = a.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (this.f[a[p]] <= this.f[a[c]]) break;
      [a[p], a[c]] = [a[c], a[p]];
      c = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.f[a[l]] < this.f[a[m]]) m = l;
        if (r < a.length && this.f[a[r]] < this.f[a[m]]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

export class NavGrid {
  readonly w: number;
  readonly h: number;
  readonly blocked: Uint8Array;
  constructor(public bounds: AABB, boxes: AABB[], public radius = 0.6, public cell = 0.5) {
    this.w = Math.max(1, Math.ceil((bounds.maxx - bounds.minx) / cell));
    this.h = Math.max(1, Math.ceil((bounds.maxz - bounds.minz) / cell));
    this.blocked = new Uint8Array(this.w * this.h);
    for (const b of boxes) {
      const x0 = Math.max(0, Math.floor((b.minx - radius - bounds.minx) / cell));
      const x1 = Math.min(this.w - 1, Math.floor((b.maxx + radius - bounds.minx) / cell));
      const z0 = Math.max(0, Math.floor((b.minz - radius - bounds.minz) / cell));
      const z1 = Math.min(this.h - 1, Math.floor((b.maxz + radius - bounds.minz) / cell));
      for (let j = z0; j <= z1; j++)
        for (let i = x0; i <= x1; i++) {
          // distancia del centro de la celda al rectángulo (esquinas redondeadas)
          const cx = bounds.minx + (i + 0.5) * cell;
          const cz = bounds.minz + (j + 0.5) * cell;
          const dx = Math.max(b.minx - cx, 0, cx - b.maxx);
          const dz = Math.max(b.minz - cz, 0, cz - b.maxz);
          if (dx * dx + dz * dz < radius * radius) this.blocked[j * this.w + i] = 1;
        }
    }
  }
  cellOf(p: P2) {
    const i = Math.min(this.w - 1, Math.max(0, Math.floor((p.x - this.bounds.minx) / this.cell)));
    const j = Math.min(this.h - 1, Math.max(0, Math.floor((p.z - this.bounds.minz) / this.cell)));
    return j * this.w + i;
  }
  center(idx: number): P2 {
    return { x: this.bounds.minx + ((idx % this.w) + 0.5) * this.cell, z: this.bounds.minz + (Math.floor(idx / this.w) + 0.5) * this.cell };
  }
  isFree(p: P2) {
    if (p.x < this.bounds.minx || p.x > this.bounds.maxx || p.z < this.bounds.minz || p.z > this.bounds.maxz) return false;
    return !this.blocked[this.cellOf(p)];
  }
  /** Celda libre más cercana (búsqueda en anillos). */
  nearestFree(p: P2): number {
    const s = this.cellOf(p);
    if (!this.blocked[s]) return s;
    const si = s % this.w;
    const sj = Math.floor(s / this.w);
    for (let r = 1; r < Math.max(this.w, this.h); r++) {
      let best = -1;
      let bd = Infinity;
      for (let j = sj - r; j <= sj + r; j++)
        for (let i = si - r; i <= si + r; i++) {
          if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
          if (Math.max(Math.abs(i - si), Math.abs(j - sj)) !== r) continue;
          const idx = j * this.w + i;
          if (this.blocked[idx]) continue;
          const d = (i - si) ** 2 + (j - sj) ** 2;
          if (d < bd) {
            bd = d;
            best = idx;
          }
        }
      if (best >= 0) return best;
    }
    return s;
  }
  /**
   * Línea de visión libre entre dos puntos: recorrido exacto de celdas (supercover). V3: la V2 muestreaba cada media celda
   * y podía «cortar» la esquina de una celda bloqueada; ahora se examinan TODAS las celdas que toca el segmento.
   */
  los(a: P2, b: P2) {
    const { minx, minz } = this.bounds;
    const c = this.cell;
    let i = Math.floor((a.x - minx) / c);
    let j = Math.floor((a.z - minz) / c);
    const i1 = Math.floor((b.x - minx) / c);
    const j1 = Math.floor((b.z - minz) / c);
    const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < this.w && y < this.h && !this.blocked[y * this.w + x];
    if (!ok(i, j)) return false;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const sx = Math.sign(dx);
    const sz = Math.sign(dz);
    const tdx = dx !== 0 ? Math.abs(c / dx) : Infinity;
    const tdz = dz !== 0 ? Math.abs(c / dz) : Infinity;
    let tx = dx !== 0 ? (((sx > 0 ? i + 1 : i) * c + minx - a.x) / dx) : Infinity;
    let tz = dz !== 0 ? (((sz > 0 ? j + 1 : j) * c + minz - a.z) / dz) : Infinity;
    let guard = this.w + this.h + 4;
    while ((i !== i1 || j !== j1) && guard-- > 0) {
      if (Math.abs(tx - tz) < 1e-9) {
        // el segmento pasa justo por un vértice: se exigen libres ambas celdas laterales y la diagonal
        if (!ok(i + sx, j) || !ok(i, j + sz)) return false;
        i += sx; j += sz; tx += tdx; tz += tdz;
      } else if (tx < tz) {
        i += sx; tx += tdx;
      } else {
        j += sz; tz += tdz;
      }
      if (!ok(i, j)) return false;
    }
    return ok(i1, j1);
  }

  /** V3 · Comprueba TODOS los segmentos de una ruta. El primer punto es la posición real del jugador y se exime si está en zona inflada. */
  validate(path: P2[]): boolean {
    if (path.length < 2) return path.length === 1;
    for (let k = 0; k < path.length - 1; k++) {
      const a = path[k];
      const b = path[k + 1];
      if (k === 0 && !this.isFree(a)) {
        if (!this.isFree(b)) return false;
        continue; // tramo corto desde una posición pegada a un muro hasta la celda libre más próxima
      }
      if (!this.los(a, b)) return false;
    }
    return true;
  }

  /** Ruta de `from` a `to` (puntos mundiales XZ) o null si no existe ninguna celda libre. */
  find(from: P2, to: P2): P2[] | null {
    return this.findEx(from, to)?.path ?? null;
  }

  /**
   * Ruta con información de accesibilidad. Si el destino es inalcanzable (dentro de un collider o en una zona cerrada)
   * se devuelve la ruta hasta la celda ALCANZABLE más cercana al destino y `partial = true`.
   */
  findEx(from: P2, to: P2): { path: P2[]; partial: boolean } | null {
    const w = this.w;
    const n = w * this.h;
    const s = this.nearestFree(from);
    if (this.blocked[s]) return null;
    const g = this.nearestFree(to);
    const gScore = new Float32Array(n).fill(Infinity);
    const f = new Float32Array(n).fill(Infinity);
    const came = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const heap = new Heap(f);
    const hOf = (i: number, tgt: number) => {
      const dx = Math.abs((i % w) - (tgt % w));
      const dz = Math.abs(Math.floor(i / w) - Math.floor(tgt / w));
      return (Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz)) * this.cell;
    };
    gScore[s] = 0;
    f[s] = hOf(s, g);
    heap.push(s);
    let found = false;
    let best = s;
    let bestD = hOf(s, g);
    while (heap.size) {
      const c = heap.pop();
      if (closed[c]) continue;
      closed[c] = 1;
      const hd = hOf(c, g);
      if (hd < bestD - 1e-6 || (Math.abs(hd - bestD) < 1e-6 && gScore[c] < gScore[best])) {
        bestD = hd;
        best = c;
      }
      if (c === g) {
        found = true;
        break;
      }
      const ci = c % w;
      const cj = Math.floor(c / w);
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = ci + di;
          const nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= w || nj >= this.h) continue;
          const nb = nj * w + ni;
          if (this.blocked[nb] || closed[nb]) continue;
          if (di && dj && (this.blocked[cj * w + ni] || this.blocked[nj * w + ci])) continue; // no cortar esquinas
          const ng = gScore[c] + (di && dj ? Math.SQRT2 : 1) * this.cell;
          if (ng < gScore[nb]) {
            gScore[nb] = ng;
            f[nb] = ng + hOf(nb, g);
            came[nb] = c;
            heap.push(nb);
          }
        }
    }
    const end = found ? g : best; // inalcanzable: la celda alcanzable más cercana al destino
    const cells: P2[] = [];
    for (let c = end; c !== -1; c = came[c]) cells.push(this.center(c));
    cells.reverse();
    const raw: P2[] = [{ x: from.x, z: from.z }, ...cells];
    if (found && this.isFree(to) && this.cellOf(to) === g) raw.push({ x: to.x, z: to.z });
    // suavizado: cuerda tensada con línea de visión exacta
    const out: P2[] = [raw[0]];
    let i = 0;
    while (i < raw.length - 1) {
      let j = raw.length - 1;
      while (j > i + 1 && !this.los(raw[i], raw[j])) j--;
      out.push(raw[j]);
      i = j;
    }
    // validación final de todos los segmentos; si algo falla se usa la ruta de celdas sin suavizar (siempre válida en la cuadrícula)
    const path = this.validate(out) ? out : raw;
    return { path, partial: !found };
  }
}

export const pathLength = (p: P2[]) => p.reduce((a, q, i) => (i ? a + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0);

/** Proyección del punto sobre la polilínea: distancia lateral y longitud restante hasta el final. */
export function projectOnPath(path: P2[], p: P2) {
  let bd = Infinity;
  let bi = 0;
  let bt = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
    const d = Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
    if (d < bd) {
      bd = d;
      bi = i;
      bt = t;
    }
  }
  let remaining = 0;
  if (path.length > 1) {
    const a = path[bi];
    const b = path[bi + 1];
    remaining += (1 - bt) * Math.hypot(b.x - a.x, b.z - a.z);
    for (let i = bi + 1; i < path.length - 1; i++) remaining += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z);
  }
  return { dist: bd, index: bi, t: bt, remaining };
}

/** Punto a `ahead` metros por delante de la proyección del jugador. */
export function pointAhead(path: P2[], p: P2, ahead: number): P2 {
  const pr = projectOnPath(path, p);
  let i = pr.index;
  const a = path[i];
  const b = path[i + 1] ?? a;
  let cur = { x: a.x + (b.x - a.x) * pr.t, z: a.z + (b.z - a.z) * pr.t };
  let left = ahead;
  while (i < path.length - 1) {
    const nx = path[i + 1];
    const d = Math.hypot(nx.x - cur.x, nx.z - cur.z);
    if (d >= left) return { x: cur.x + ((nx.x - cur.x) / (d || 1)) * left, z: cur.z + ((nx.z - cur.z) / (d || 1)) * left };
    left -= d;
    cur = nx;
    i++;
  }
  return cur;
}
