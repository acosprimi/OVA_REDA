import * as THREE from 'three';
import { Kit, mats, mesh, disposeTree, labelSprite, damp, shareMat, shareGeo } from '../../engine/kit';
import type { AABB } from '../../engine/collision';
import type { QualityCfg } from '../../core/config';
import { DECK, ST, STATION_NAMES, type StationDef } from '../layout';
import { getState, isDone, stationComplete } from '../../core/state';
import { lamp, markerGeo, pole } from '../props';
import { terrainHeight } from '../terrain';
import type { DataCircuit, RideSource } from '../circuit';
import type { TracerPlan } from '../../data/tracer';

export interface Interactable {
  id: string;
  label: string;
  pos: THREE.Vector3;
  r: number;
  action: () => void;
  itemId?: string;
}

export interface StationCtx {
  q: QualityCfg;
  mainCircuit: DataCircuit;
  setMainReveal(points: boolean[]): void;
  sparks(pos: THREE.Vector3, color: number, n?: number): void;
  sfx(name: 'ok' | 'err' | 'click' | 'brake' | 'arm' | 'gate' | 'scan' | 'drone' | 'step' | 'board' | 'medal' | 'place'): void;
  startRide(c: RideSource, cart: THREE.Object3D, from: THREE.Vector3, plan?: () => TracerPlan): void;
  /** V4 · viaje a otra estación (portal del Observatorio ↔ Centro de modelación) */
  travel(k: number): void;
  droneMode(m: 'idle' | 'scan' | 'celebrate' | 'talk', secs?: number): void;
}

const pendMat = () => shareMat(new THREE.MeshBasicMaterial({ color: 0xe8b763 }));
const doneMat = () => shareMat(new THREE.MeshBasicMaterial({ color: 0x7ee08a }));
let pm: THREE.Material | null = null;
let dm: THREE.Material | null = null;

export class StationBase {
  group = new THREE.Group();
  colliders: AABB[] = [];
  interactables: Interactable[] = [];
  bounds: AABB;
  updaters: ((dt: number, t: number) => void)[] = [];
  /** V3 · encuadres de cámara [x, y, z] locales de la estación para los paneles acoplados (ver core/mech.ts) */
  /** V3 · mallas que el jugador puede tocar/clicar en 3D con un panel acoplado abierto (userData.onPick) */
  pickables: THREE.Object3D[] = [];
  focusPts: Record<string, { cam: [number, number, number]; look: [number, number, number] }> = {};
  circuits: DataCircuit[] = [];
  private markers: { m: THREE.Mesh; item: string; base: number; done: boolean }[] = [];
  private gates: { pivot: THREE.Group; open: boolean; ang: number }[] = [];
  readonly st;
  disposed = false;

  constructor(public index: number, public ctx: StationCtx, def?: StationDef, public title: string = STATION_NAMES[index]) {
    this.st = def ?? ST[index];
    this.group.position.set(this.st.cx, this.st.y, this.st.cz);
    this.bounds = { minx: this.st.cx - DECK.x + 0.4, maxx: this.st.cx + DECK.x - 0.4, minz: this.st.cz + DECK.z0 + 0.2, maxz: this.st.cz + DECK.z1 - 0.8 };
    if (!pm) {
      pm = pendMat();
      dm = doneMat();
    }
  }

  /** Registra una malla como manipulable en 3D. */
  pickable<T extends THREE.Object3D>(o: T, onPick: () => void, label = ''): T {
    o.userData.onPick = onPick;
    o.userData.pickLabel = label;
    this.pickables.push(o);
    return o;
  }
  /** posición mundial desde coordenadas locales de estación */
  w(lx: number, lz: number, ly = 0) {
    return new THREE.Vector3(this.st.cx + lx, this.st.y + ly, this.st.cz + lz);
  }
  add<T extends THREE.Object3D>(o: T, lx: number, lz: number, ly = 0, ry = 0): T {
    o.position.set(lx, ly, lz);
    o.rotation.y = ry;
    this.group.add(o);
    return o;
  }
  col(lx: number, lz: number, w: number, d: number, h = 3) {
    this.colliders.push({ minx: this.st.cx + lx - w / 2, maxx: this.st.cx + lx + w / 2, minz: this.st.cz + lz - d / 2, maxz: this.st.cz + lz + d / 2, miny: this.st.y, maxy: this.st.y + h });
  }
  addCircuit(c: DataCircuit, lx: number, lz: number, ly: number, scale: number) {
    c.group.position.set(lx, ly, lz);
    c.group.scale.setScalar(scale);
    this.group.add(c.group);
    this.circuits.push(c);
  }
  interact(id: string, label: string, lx: number, lz: number, r: number, action: () => void, itemId?: string, my = 3) {
    this.interactables.push({ id, label, pos: this.w(lx, lz), r, action, itemId });
    if (itemId) {
      const mg = markerGeo();
      const m = new THREE.Mesh(mg.pending, pm!);
      m.position.set(lx, my, lz);
      this.group.add(m);
      this.markers.push({ m, item: itemId, base: my, done: false });
    }
  }

  gate(lx: number, trackHalf = 1.9) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 1.35, -trackHalf);
    const bar = mesh(shareGeo(new Kit().box(0.14, 0.14, trackHalf * 2, 0xf3eee0, 0, 0, trackHalf).box(0.16, 0.16, 0.5, 0xe8b763, 0, 0, 0.6).box(0.16, 0.16, 0.5, 0xe8b763, 0, 0, 1.8).box(0.16, 0.16, 0.5, 0xe8b763, 0, 0, 3).build()), mats.metal());
    pivot.add(bar);
    this.group.add(pivot);
    for (const s of [-1, 1]) {
      const p = pole(1.6, 0x2a4f52, 0.14);
      p.position.set(lx, -0.2, s * trackHalf);
      this.group.add(p);
    }
    const lampM = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7a4a }));
    lampM.position.set(lx, 1.8, -trackHalf);
    this.group.add(lampM);
    const g = { pivot, open: false, ang: 0 };
    this.gates.push(g);
    return {
      set: (open: boolean, animated: boolean) => {
        if (open && !g.open && animated) this.ctx.sfx('gate');
        g.open = open;
        (lampM.material as THREE.MeshBasicMaterial).color.setHex(open ? 0x7ee08a : 0xff7a4a);
        if (!animated) {
          g.ang = open ? 1 : 0;
          pivot.rotation.x = -g.ang * 1.45;
        }
      },
    };
  }

  /** Cubierta de la plataforma: losa, barandas, lámparas, rótulo y soportes. */
  deck(elevated = false) {
    const k = new Kit();
    const cz = (DECK.z0 + DECK.z1) / 2;
    const dw = DECK.z1 - DECK.z0;
    k.box(DECK.x * 2, 1.2, dw, 0x6e6a58, 0, -0.6, cz);
    for (let i = -12; i <= 12; i++) k.box(0.05, 0.02, dw, 0x5a5444, i * 2, 0.0, cz, 0, 0, 0);
    k.box(DECK.x * 2, 0.04, 0.3, 0xe8b763, 0, 0.02, DECK.z0 + 0.15);
    k.box(DECK.x * 2, 0.5, 0.2, 0x2a4f52, 0, -0.1, DECK.z0 - 0.1);
    for (let x = -DECK.x + 1; x <= DECK.x - 1; x += 4) k.box(0.1, 1.1, 0.1, 0x9aa5a8, x, 0.55, DECK.z1 - 0.3);
    k.box(DECK.x * 2, 0.07, 0.07, 0x50c8c3, 0, 1.1, DECK.z1 - 0.3);
    k.box(DECK.x * 2, 0.05, 0.05, 0x9aa5a8, 0, 0.6, DECK.z1 - 0.3);
    for (const sx of (this.index === 0 ? [1] : [-1, 1])) {
      for (let z = DECK.z0 + 4; z <= DECK.z1 - 0.3; z += 4) k.box(0.1, 1.1, 0.1, 0x9aa5a8, sx * (DECK.x - 0.3), 0.55, z);
      k.box(0.07, 0.07, dw, 0x50c8c3, sx * (DECK.x - 0.3), 1.1, cz);
    }
    if (elevated) {
      for (const sx of [-1, 1])
        for (const lz of [4, 15, 27]) {
          const gx = this.st.cx + sx * 20;
          const gz = this.st.cz + lz;
          const depth = this.st.y - terrainHeight(gx, gz) + 0.6;
          k.cyl(0.55, 0.8, depth, 0x4a5a5c, sx * 20, -1.2 - depth / 2 + 0.6, lz, 0, 0, 0, 8);
        }
    }
    this.group.add(mesh(shareGeoLocal(k.build()), mats.metal(), this.ctx.q.shadows, true));
    // lámparas
    for (const lx of [-20, -6, 8, 22]) {
      const l = lamp(3.6);
      this.add(l, lx, DECK.z0 + 0.8, 0, 0);
    }
    const sign = labelSprite(`${this.index + 1} · ${this.title}`, 9, undefined, 512, 96);
    sign.scale.set(9, (9 * 96) / 512, 1);
    this.add(sign, 0, DECK.z1 - 0.6, 6.4);
    // postes del rótulo
    for (const sx of [-1, 1]) this.add(pole(5.8, 0x2a4f52, 0.1), sx * 4.8, DECK.z1 - 0.6);
  }

  /** Actualiza marcadores y compuertas. Las subclases llaman a super.update */
  update(dt: number, t: number) {
    for (const u of this.updaters) u(dt, t);
    for (const g of this.gates) {
      g.ang = damp(g.ang, g.open ? 1 : 0, 2.2, dt);
      g.pivot.rotation.x = -g.ang * 1.45;
    }
    const p = getState().progress;
    for (const mk of this.markers) {
      const d = isDone(p, mk.item);
      if (d !== mk.done) {
        mk.done = d;
        const mg = markerGeo();
        mk.m.geometry = d ? mg.done : mg.pending;
        mk.m.material = d ? dm! : pm!;
        mk.m.rotation.set(d ? Math.PI / 2 : 0, 0, 0);
      }
      mk.m.position.y = mk.base + Math.sin(t * 2 + mk.base) * 0.12;
      if (!d) mk.m.rotation.y = t * 1.5;
    }
    for (const c of this.circuits) c.update(dt, t);
  }

  complete() {
    return stationComplete(getState().progress, this.index);
  }

  sync(_animated: boolean) {}

  dispose() {
    this.disposed = true;
    this.circuits.forEach((c) => c.dispose());
    disposeTree(this.group);
  }
}

function shareGeoLocal(g: THREE.BufferGeometry) {
  return g;
}
