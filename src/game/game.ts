import * as THREE from 'three';
import { Engine } from '../engine/engine';
import { Input } from '../engine/input';
import { CameraRig } from '../engine/cameraRig';
import { Collision } from '../engine/collision';
import { angleDiff, damp, disposeTree } from '../engine/kit';
import { QUALITY, resolveQuality, type QualityCfg } from '../core/config';
import { audio } from '../audio/audio';
import {
  getState, setState, subscribe, patchProgress, say, stationComplete, isDone, saveNow, STATION_ITEMS, closePanel, closeScreen, openScreen,
} from '../core/state';
import { CIRCUIT, ST, STATION_NAMES, ZONE_X } from '../world/layout';
import { buildRiver, buildSky, buildTerrain, terrainHeight, type RiverBuild, type TerrainBuild } from '../world/terrain';
import { buildMainTrack, buildTrackVisual, Track, type MainTrack } from '../world/track';
import { buildZoneScenery, type Fauna } from '../world/vegetation';
import { buildCharacter, buildCart, buildDrone, type Cart, type Character, type Drone } from '../world/models';
import { DataCircuit } from '../world/circuit';
import { Ambient, Sparks } from '../world/fx';
import { OFFICIAL_CM } from '../data/riverData';
import type { StationBase, StationCtx } from '../world/stations/common';
import { buildS1 } from '../world/stations/s1';
import { buildS2 } from '../world/stations/s2';
import { buildS3 } from '../world/stations/s3';
import { buildS4 } from '../world/stations/s4';
import { buildS5 } from '../world/stations/s5';
import { buildS6 } from '../world/stations/s6';
import { pushHud } from './hud';

const BUILDERS = [buildS1, buildS2, buildS3, buildS4, buildS5, buildS6];

interface Drv {
  track: Track;
  s: number;
  v: number;
  minS: number;
  maxS: number;
  obj: THREE.Object3D;
  scale: number;
  vmax: number;
  roll: number;
  prevYaw: number;
  yaw: number;
  ride: boolean;
  auto: boolean;
  autoBrakeFlag: boolean;
}

const INTRO: string[] = [
  'Bienvenido, soy SINU-01. Esta Base Sinú es parte de una expedición ficticia: los datos del río son simulados. Activa los cuatro instrumentos con E para abrir la salida ferroviaria.',
  'Taller de coordenadas: ubica los siete puntos (día, nivel) en la consola. Los brazos robóticos construirán el circuito.',
  'Circuito de variaciones: usa el escáner para analizar los seis tramos. Recuerda: variación = final − inicial.',
  'Laboratorio hidrológico: modifica los depósitos y observa cómo cambia la gráfica. Es una simulación matemática, no un modelo físico del río.',
  'Sector de calibración: cinco mecanismos esperan tu medición. Puedes pedir pistas cuando quieras.',
  'Observatorio del Sinú: es hora de argumentar con datos y revisar tu informe científico.',
];

export class Game {
  engine!: Engine;
  input = new Input();
  rig = new CameraRig();
  col = new Collision();
  camCol = new Collision();
  q!: QualityCfg;
  ready = false;
  terrain: TerrainBuild | null = null;
  river: RiverBuild | null = null;
  trackVis: THREE.Group | null = null;
  sky!: THREE.Mesh;
  mt!: MainTrack;
  mainCircuit!: DataCircuit;
  ch!: Character;
  cart!: Cart;
  drone!: Drone;
  sparks!: Sparks;
  ambient!: Ambient;
  zones = new Map<number, { st: StationBase; sc: Fauna }>();
  pos = new THREE.Vector3(0, 1.5, 4);
  heading = 0;
  main!: Drv;
  ride: Drv | null = null;
  rideParent: THREE.Object3D | null = null;
  private zoneTimer = 0;
  private droneUntil = 0;
  private lastDone = new Set<string>();
  private lastComplete: boolean[] = [];
  private lastProgress = getState().progress;
  private unsub: (() => void) | null = null;
  private intro = new Set<number>();
  private wasDocked = -1;
  private ctx!: StationCtx;
  private tmpV = new THREE.Vector3();
  private tmpD = new THREE.Vector3();
  private mouseHidden = false;
  private playedAcc = 0;

  /* ------------------------------ Inicialización ------------------------------ */
  async init(canvas: HTMLCanvasElement, progress: (pct: number, label: string) => void) {
    const tick = () => new Promise<void>((r) => setTimeout(r, 16));
    const set = async (p: number, l: string) => {
      progress(p, l);
      await tick();
    };
    await set(4, 'Iniciando motor gráfico');
    this.q = QUALITY[resolveQuality(getState().settings.quality)];
    this.engine = new Engine(canvas, this.q);
    this.engine.onLowPerf = () => this.onLowPerf();
    this.input.attach(canvas);
    this.input.onUnlock = () => {
      const m = getState().mode;
      if (m === 'walking' || m === 'driving') this.pause();
    };
    const sc = this.engine.scene;
    await set(14, 'Generando cielo y atmósfera');
    this.sky = buildSky();
    sc.add(this.sky);
    await set(26, 'Modelando terreno y sabana');
    this.buildWorldParts();
    await set(48, 'Trazando vía ferroviaria y circuito de datos');
    this.mt = this.mt ?? buildMainTrack();
    this.mainCircuit = new DataCircuit({ levels: [...OFFICIAL_CM], postDepth: 6, labels: 'day' });
    this.mainCircuit.group.position.set(CIRCUIT.x0, CIRCUIT.yBase, CIRCUIT.z);
    sc.add(this.mainCircuit.group);
    this.applyMainReveal(true);
    await set(62, 'Construyendo investigador, vagoneta y dron');
    this.ch = buildCharacter();
    sc.add(this.ch.root);
    this.cart = buildCart();
    sc.add(this.cart.root);
    this.drone = buildDrone();
    sc.add(this.drone.root);
    this.sparks = new Sparks();
    sc.add(this.sparks.points);
    this.ambient = new Ambient(Math.round(110 * this.q.particles));
    sc.add(this.ambient.points);
    this.main = this.makeDrv(this.mt.track, this.cart.root, 1, false);
    this.main.maxS = this.mt.stops[0];
    this.ctx = this.makeCtx();
    await set(80, 'Cargando la primera zona');
    const k = getState().progress.station;
    this.main.s = this.mt.stops[k];
    this.syncZones(ST[k].cx, true);
    await set(94, 'Preparando controles');
    this.engine.updaters.push((dt, t) => this.update(dt, t));
    this.unsub = subscribe(() => this.onStore());
    document.addEventListener('visibilitychange', this.onVis);
    this.engine.start();
    this.ready = true;
    await set(100, 'Listo');
  }

  private makeDrv(track: Track, obj: THREE.Object3D, scale: number, ride: boolean): Drv {
    return { track, s: 0, v: 0, minS: 0, maxS: track.length, obj, scale, vmax: ride ? 7 : 16, roll: 0, prevYaw: 0, yaw: 0, ride, auto: false, autoBrakeFlag: false };
  }

  private makeCtx(): StationCtx {
    return {
      q: this.q,
      mainCircuit: this.mainCircuit,
      setMainReveal: (pts) => {
        const segs = Array.from({ length: 6 }, (_, i) => pts[i] && pts[i + 1]);
        this.mainCircuit.setReveal(pts, segs);
      },
      sparks: (p, c, n) => this.sparks.burst(p, c, n),
      sfx: (n) => audio.sfx(n),
      startRide: (c, cart, from) => this.startRide(c, cart, from),
      droneMode: (m, s = 2) => this.droneMode(m, s),
    };
  }

  private buildWorldParts() {
    const sc = this.engine.scene;
    this.terrain = buildTerrain(this.q);
    sc.add(this.terrain.mesh);
    this.river = buildRiver(this.q);
    sc.add(this.river.mesh);
    this.mt = this.mt ?? buildMainTrack();
    this.trackVis = buildTrackVisual(this.mt, this.q.shadows);
    sc.add(this.trackVis);
  }

  /** Cambio de calidad en caliente: reconstruye lo dependiente de la calidad y libera lo anterior. */
  setQuality(id: 'high' | 'light') {
    if (!this.ready) return;
    this.q = QUALITY[id];
    this.engine.applyQuality(this.q);
    this.terrain?.dispose();
    this.river?.dispose();
    if (this.trackVis) disposeTree(this.trackVis);
    this.zones.forEach((z) => {
      z.sc.dispose();
      z.st.dispose();
    });
    this.zones.clear();
    this.buildWorldParts();
    this.ambient.dispose();
    this.ambient = new Ambient(Math.round(110 * this.q.particles));
    this.engine.scene.add(this.ambient.points);
    this.ctx = this.makeCtx();
    this.syncZones(this.refX(), true);
    if (getState().mode === 'walking' || getState().mode === 'interacting') this.activateStation(getState().station);
  }

  private onLowPerf() {
    const s = getState().settings;
    if (this.q.id === 'light') return;
    if (s.quality === 'auto') {
      this.setQuality('light');
      setState({ perfNote: 'Se detectó bajo rendimiento: se activó el modo ligero automáticamente.' });
    } else setState({ perfNote: 'Rendimiento bajo detectado. Puedes cambiar al modo ligero en Configuración.' });
  }

  private onVis = () => {
    if (document.hidden) {
      audio.suspend();
      const m = getState().mode;
      if (m === 'walking' || m === 'driving') this.pause();
    } else audio.resume();
  };

  /* ------------------------------ Zonas por carga progresiva ------------------------------ */
  private refX() {
    const m = getState().mode;
    if (m === 'driving' && !this.ride) return this.cart.root.position.x;
    return this.pos.x;
  }

  syncZones(x: number, force = false) {
    let changed = false;
    ST.forEach((st, i) => {
      const d = Math.abs(x - st.cx);
      const has = this.zones.has(i);
      if (!has && (d < 190 || force && d < 190)) {
        const station = BUILDERS[i](this.ctx);
        const scenery = buildZoneScenery(i, this.q);
        this.engine.scene.add(station.group, scenery.group);
        this.zones.set(i, { st: station, sc: scenery });
        changed = true;
      } else if (has && d > 240) {
        const z = this.zones.get(i)!;
        z.sc.dispose();
        z.st.dispose();
        this.zones.delete(i);
        changed = true;
      }
    });
    if (changed) {
      this.camCol.boxes = [...this.zones.values()].flatMap((z) => z.st.colliders);
      const s = getState();
      if (s.mode === 'walking' || s.mode === 'interacting') this.activateStation(s.station);
    }
  }

  private activateStation(k: number) {
    const z = this.zones.get(k);
    if (!z) return;
    this.col.boxes = z.st.colliders;
    this.col.bounds = z.st.bounds;
  }

  private applyMainReveal(instant: boolean) {
    const p = getState().progress.s2Points;
    const segs = Array.from({ length: 6 }, (_, i) => p[i] && p[i + 1]);
    this.mainCircuit.setReveal(p, segs);
    if (instant) {
      this.mainCircuit.postRev = [...this.mainCircuit.postTgt];
      this.mainCircuit.segRev = [...this.mainCircuit.segTgt];
    }
  }

  /* ------------------------------ Reacción al estado ------------------------------ */
  private onStore() {
    const s = getState();
    this.input.sensitivity = s.settings.sensitivity;
    const enable = s.mode === 'walking' || s.mode === 'driving';
    if (this.input.enabled !== enable) {
      this.input.setEnabled(enable);
      if (!enable) this.input.releaseLock();
    }
    if (s.progress !== this.lastProgress) {
      this.lastProgress = s.progress;
      this.onProgress();
    }
    if (s.camera !== this.rig.mode) {
      this.rig.mode = s.camera;
      this.rig.pitch = Math.max(this.rig.pitch, 0.1);
    }
  }

  private onProgress() {
    const p = getState().progress;
    const done = new Set(Object.keys(p.items).filter((k) => p.items[k].done));
    const fresh = [...done].filter((k) => !this.lastDone.has(k));
    this.lastDone = done;
    // reinicio: nada hecho
    if (done.size === 0 && this.zones.size) {
      this.zones.forEach((z) => z.st.sync(false));
      this.applyMainReveal(true);
    } else this.zones.forEach((z) => z.st.sync(true));
    if (!this.zones.has(1)) this.applyMainReveal(false);
    if (fresh.length && this.ready) {
      this.droneMode('celebrate', 2.6);
      this.sparks.burst(this.tmpV.copy(this.pos).add(new THREE.Vector3(0, 2, 0)), 0x50c8c3, 30);
      for (let k = 0; k < 6; k++) {
        const c = stationComplete(p, k);
        if (c && !this.lastComplete[k]) {
          audio.sfx('medal');
          if (k < 5) say(`Estación ${k + 1} completada. ${k === 1 ? 'El circuito quedó ensamblado.' : 'Se abrió la salida ferroviaria.'} Sube a la vagoneta con F.`);
          else say('Expedición completada. Revisa tu informe científico en la consola dorada.');
        }
        this.lastComplete[k] = c;
      }
    } else for (let k = 0; k < 6; k++) this.lastComplete[k] = stationComplete(p, k);
  }

  droneMode(m: 'idle' | 'scan' | 'celebrate' | 'talk', secs = 2) {
    this.drone.state = m;
    this.droneUntil = m === 'idle' ? 0 : this.engine.time + secs;
  }

  /* ------------------------------ Flujo de partida ------------------------------ */
  /** Coloca al jugador según el progreso guardado e inicia la expedición. */
  begin(fresh: boolean) {
    const p = getState().progress;
    const k = Math.min(p.station, 5);
    if (fresh) {
      this.lastDone = new Set();
      this.lastComplete = Array(6).fill(false);
      this.zones.forEach((z) => {
        z.sc.dispose();
        z.st.dispose();
      });
      this.zones.clear();
      this.applyMainReveal(true);
    } else {
      this.lastDone = new Set(Object.keys(p.items).filter((x) => p.items[x].done));
      this.lastComplete = Array.from({ length: 6 }, (_, i) => stationComplete(p, i));
    }
    this.ride = null;
    this.input.clearFlags();
    this.travelTo(k, true);
    setState({ tutorialStep: p.tutorialDone ? 4 : 0, perfNote: null });
    if (!this.intro.has(k)) {
      this.intro.add(k);
      window.setTimeout(() => say(INTRO[k]), 900);
    }
    this.engine.start();
  }

  travelTo(k: number, silent = false) {
    const st = ST[k];
    this.endRideInternal();
    this.syncZones(st.cx, true);
    this.main.s = this.mt.stops[k];
    this.main.v = 0;
    this.pos.set(st.cx, st.y, st.cz + 6);
    this.heading = 0;
    this.ch.root.removeFromParent();
    this.engine.scene.add(this.ch.root);
    this.rig.snap(0);
    this.rig.pitch = 0.3;
    this.activateStation(k);
    patchProgress(() => ({ station: k }));
    setState({ mode: 'walking', station: k, docked: true, panel: null, screen: null, prevMode: null });
    this.wasDocked = k;
    if (!silent) {
      audio.sfx('board');
      if (!this.intro.has(k)) {
        this.intro.add(k);
        say(INTRO[k]);
      }
    }
    this.placeCart(this.main, 0);
  }

  pause() {
    const s = getState();
    if (s.mode !== 'walking' && s.mode !== 'driving') return;
    this.input.releaseLock();
    audio.setDrive(0, false);
    setState({ mode: 'paused', prevMode: s.mode });
  }
  resume() {
    const s = getState();
    if (s.mode !== 'paused') return;
    setState({ mode: s.prevMode ?? 'walking', prevMode: null, screen: null });
  }
  startLabRide() {
    const z = this.zones.get(3);
    z?.st.interactables.find((i) => i.id === 'ride')?.action();
  }
  toggleCamera() {
    this.input.pulse('cam');
  }
  toggleAuto() {
    const d = this.ride ?? this.main;
    d.auto = !d.auto;
    pushHud({ auto: d.auto }, true);
  }

  private nearestInteractable() {
    const z = this.zones.get(getState().station);
    if (!z) return null;
    let best = null as null | (typeof z.st.interactables)[number];
    let bd = 1e9;
    for (const it of z.st.interactables) {
      const d = Math.hypot(it.pos.x - this.pos.x, it.pos.z - this.pos.z);
      if (d < it.r && d < bd) {
        bd = d;
        best = it;
      }
    }
    return best;
  }

  board() {
    const s = getState();
    const k = s.station;
    const p = s.progress;
    if (!(k === 5 || stationComplete(p, k))) {
      audio.sfx('err');
      const left = STATION_ITEMS[k].filter((id) => !isDone(p, id)).length;
      pushHud({ lockedMsg: `La salida está cerrada: faltan ${left} actividad(es) en esta estación.` }, true);
      window.setTimeout(() => pushHud({ lockedMsg: null }, true), 3500);
      return;
    }
    audio.sfx('board');
    this.ch.root.removeFromParent();
    this.cart.root.add(this.ch.root);
    this.ch.root.position.set(0, 0.78, -0.25);
    this.ch.root.rotation.set(0, 0, 0);
    this.main.s = this.mt.stops[k];
    this.main.v = 0;
    this.main.autoBrakeFlag = false;
    this.rig.snap(this.main.yaw || Math.PI / 2);
    this.rig.pitch = 0.22;
    setState({ mode: 'driving', docked: true });
  }

  disembark(stationIdx: number) {
    audio.sfx('board');
    audio.setDrive(0, false);
    const st = ST[stationIdx];
    this.ch.root.removeFromParent();
    this.engine.scene.add(this.ch.root);
    this.pos.set(st.cx, st.y, st.cz + 6);
    this.heading = Math.PI;
    this.rig.snap(0);
    this.activateStation(stationIdx);
    patchProgress(() => ({ station: stationIdx }));
    this.main.auto = false;
    setState({ mode: 'walking', station: stationIdx, docked: true });
    pushHud({ driving: false, ride: false, auto: false }, true);
  }

  /* ------------------------------ Circuito experimental (Est. 4) ------------------------------ */
  private startRide(c: DataCircuit, cart: THREE.Object3D, _from: THREE.Vector3) {
    const track = c.toTrack(7);
    const d = this.makeDrv(track, cart, 0.35, true);
    this.rideParent = cart.parent;
    const wp = cart.getWorldPosition(new THREE.Vector3());
    cart.userData.riding = true;
    this.engine.scene.add(cart);
    cart.position.copy(wp);
    this.ride = d;
    this.ch.root.visible = false;
    audio.sfx('board');
    this.rig.snap(Math.PI / 2);
    this.rig.pitch = 0.3;
    setState({ mode: 'driving' });
    say('Recorre tu circuito experimental. Las pendientes reflejan tus datos simulados. Pulsa F al detenerte para salir.');
  }
  private endRideInternal() {
    if (!this.ride) return;
    const o = this.ride.obj;
    o.userData.riding = false;
    if (this.rideParent) this.rideParent.add(o);
    this.ride = null;
    this.ch.root.visible = true;
    audio.setDrive(0, false);
    pushHud({ ride: false, driving: false }, true);
  }
  endRide() {
    this.endRideInternal();
    this.rig.snap(0);
    setState({ mode: 'walking' });
  }

  /* ------------------------------ Bucle principal ------------------------------ */
  private update(dt: number, t: number) {
    if (!this.ready) return;
    const s = getState();
    this.handleKeys(s.mode);
    if (s.mode === 'paused') {
      pushHud({ fps: this.engine.fps });
      return;
    }
    const mode = s.mode;
    if (mode === 'walking' || mode === 'driving') {
      this.playedAcc += dt;
      if (this.playedAcc > 15) {
        this.playedAcc = 0;
        patchProgress((p) => ({ playedMs: p.playedMs + 15000 }));
      }
    }
    this.river?.update(t);
    this.mainCircuit.update(dt, t);
    this.zones.forEach((z) => {
      z.st.update(dt, t);
      z.sc.update(dt, t);
    });
    this.sparks.update(dt);
    this.drone.update(dt, t);
    if (this.droneUntil && t > this.droneUntil) {
      this.drone.state = 'idle';
      this.droneUntil = 0;
    }
    this.zoneTimer -= dt;
    if (this.zoneTimer <= 0) {
      this.zoneTimer = 0.5;
      this.syncZones(this.refX());
    }

    if (mode !== 'walking' && mode !== 'interacting') this.updateCartBox(false);
    if (mode === 'driving') this.updateDriving(dt);
    else if (mode === 'walking') this.updateWalking(dt);
    else this.updateIdle(dt);

    // personaje visible solo en tercera persona
    this.ch.root.visible = this.rig.mode === 'third' && !this.ride;
    this.placeCart(this.ride ?? this.main, dt);
    this.updateDrone(dt, t);

    const focus = this.cameraFocus();
    this.ambient.update(t, focus);
    this.engine.setSunTarget(focus);
    this.sky.position.copy(this.engine.camera.position);
    this.sky.scale.setScalar(this.q.far * 0.8);
    pushHud({ fps: this.engine.fps });
    // movimiento reducido
    void t;
  }

  private cameraFocus(): THREE.Vector3 {
    if (getState().mode === 'driving') return (this.ride ?? this.main).obj.position;
    return this.pos;
  }

  private handleKeys(mode: string) {
    if (this.input.take('pause')) {
      const s = getState();
      if (mode === 'walking' || mode === 'driving') this.pause();
      else if (mode === 'paused') {
        if (s.screen) closeScreen();
        else this.resume();
      } else if (mode === 'interacting' || mode === 'results') {
        if (s.panel) closePanel();
        else if (s.screen) closeScreen();
      }
    }
    if (this.input.take('cam')) {
      const m = this.rig.mode === 'third' ? 'first' : 'third';
      this.rig.mode = m;
      setState({ camera: m });
    }
    if (this.input.take('help') && (mode === 'walking' || mode === 'driving')) openScreen('help');
  }

  private updateIdle(dt: number) {
    this.ch.pose('idle', dt, 0);
    this.ch.root.position.copy(this.pos);
    this.ch.root.rotation.y = this.heading;
    this.followCamera(dt);
    pushHud({ prompt: null });
    audio.setDrive(0, false);
  }

  private updateCartBox(on: boolean) {
    const c = this.cart.root.position;
    const box = on ? [{ minx: c.x - 1.9, maxx: c.x + 1.9, minz: c.z - 1.1, maxz: c.z + 1.1, miny: c.y, maxy: c.y + 2.5 }] : [];
    this.col.extra = box;
    this.camCol.extra = box;
  }

  private updateWalking(dt: number) {
    this.updateCartBox(true);
    const inp = this.input;
    const look = inp.consumeLook();
    this.rig.look(look.x, look.y);
    const mv = inp.moveVec();
    const len = Math.hypot(mv.x, mv.y);
    const yaw = this.rig.yaw;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = -Math.cos(yaw);
    const rz = Math.sin(yaw);
    let pose: 'idle' | 'walk' | 'run' = 'idle';
    let sp = 0;
    if (len > 0.08) {
      const running = inp.run;
      sp = (running ? 6.4 : 3.3) * Math.min(1, len);
      if (running) inp.used.run = true;
      const dx = fx * mv.y + rx * mv.x;
      const dz = fz * mv.y + rz * mv.x;
      const l = Math.hypot(dx, dz) || 1;
      this.pos.x += (dx / l) * sp * dt;
      this.pos.z += (dz / l) * sp * dt;
      const target = Math.atan2(dx, dz);
      if (this.rig.mode === 'third') this.heading += angleDiff(this.heading, target) * (1 - Math.exp(-12 * dt));
      pose = running ? 'run' : 'walk';
    }
    if (this.rig.mode === 'first') this.heading += angleDiff(this.heading, yaw) * (1 - Math.exp(-14 * dt));
    this.col.resolve(this.pos, 0.5);
    this.pos.y = ST[getState().station].y;
    this.ch.root.position.copy(this.pos);
    this.ch.root.rotation.y = this.heading;
    if (this.ch.pose(pose, dt, sp) && pose !== 'idle') audio.sfx('step');
    audio.setDrive(0, false);

    // interacciones contextuales
    const k = getState().station;
    const near = this.nearestInteractable();
    const cp = this.cart.root.position;
    const cartNear = Math.hypot(cp.x - this.pos.x, cp.z - this.pos.z) < 6.2;
    let prompt: string | null = null;
    let key = 'E';
    if (near) prompt = near.label;
    else if (cartNear) {
      prompt = 'Subir a la vagoneta';
      key = 'F';
    }
    pushHud({
      prompt, promptKey: key, driving: false, ride: false, docked: true,
      canLeave: k === 5 || stationComplete(getState().progress, k), speedKmh: 0, speed01: 0,
    });
    if (inp.take('interact') && near) {
      audio.sfx('click');
      near.action();
      if (near.id === 'drone') this.droneMode('talk', 2);
    }
    if (inp.take('board') && cartNear) this.board();
    this.updateTutorial();
    this.followCamera(dt);
  }

  private updateTutorial() {
    const s = getState();
    if (s.progress.tutorialDone || s.tutorialStep >= 4) return;
    const u = this.input.used;
    const step = s.tutorialStep;
    if (step === 0 && u.move) setState({ tutorialStep: 1 });
    else if (step === 1 && u.run) setState({ tutorialStep: 2 });
    else if (step === 2 && u.cam) setState({ tutorialStep: 3 });
    else if (step === 3 && s.panel === 'drone') {
      setState({ tutorialStep: 4 });
      patchProgress(() => ({ tutorialDone: true }));
    }
  }

  private followCamera(dt: number) {
    const mode = getState().mode;
    const driving = mode === 'driving';
    const o = this.ride ?? this.main;
    const focus = driving ? o.obj.position : this.pos;
    const st = getState().station;
    this.rig.mode = getState().camera;
    this.rig.update(dt, this.engine.camera, focus, {
      head: driving ? (this.ride ? 0.5 : 1.9) : 1.55,
      eye: driving ? (this.ride ? 0.6 : 2.0) : 1.62,
      dist: driving ? (this.ride ? 3.2 : 7.2) : 4.1,
      collision: driving ? null : this.camCol,
      ground: terrainHeight,
      base: driving ? o.obj.position.y : ST[st].y,
      autoYaw: driving ? o.yaw : null,
      reduce: getState().settings.reducedMotion,
      speed01: driving ? Math.abs(o.v) / o.vmax : 0,
    });
  }

  /* ------------------------------ Conducción ------------------------------ */
  private legInfo(d: Drv) {
    if (d.ride) return { a: -1, minS: 0, maxS: d.track.length };
    const stops = this.mt.stops;
    let a = 0;
    for (let i = 0; i < stops.length; i++) if (stops[i] <= d.s + 0.05) a = i;
    const complete = a >= 5 ? false : stationComplete(getState().progress, a);
    return { a, minS: stops[a], maxS: a >= 5 ? stops[5] : complete ? stops[a + 1] : stops[a] };
  }

  private updateDriving(dt: number) {
    const d = this.ride ?? this.main;
    const inp = this.input;
    const look = inp.consumeLook();
    this.rig.look(look.x, look.y);
    const { a, minS, maxS } = this.legInfo(d);
    d.minS = minS;
    d.maxS = maxS;
    const dir = d.track.dirAt(d.s, this.tmpD);
    const slope = dir.y;
    let thr = inp.throttle;
    const brk = inp.brake;
    if (d.auto) thr = d.s < maxS - 0.2 ? 0.7 : 0;
    let acc = 0;
    if (thr > 0) acc += (d.v < -0.1 ? 8 : 4.2) * thr * (d.ride ? 0.7 : 1);
    if (brk > 0) {
      if (d.v > 0.15) acc -= 8 * brk;
      else if (thr === 0) acc -= 3 * brk; // retroceso controlado
    }
    const moving = Math.abs(d.v) > 0.35;
    if (moving) acc -= slope * 4.5 * (d.ride ? 0.5 : 1);
    acc -= d.v * 0.12 + Math.sign(d.v) * (moving ? 0.35 : 0);
    if (!thr && !brk && !moving) d.v = 0;
    else d.v += acc * dt;
    const vmax = d.vmax;
    const vmin = d.ride ? -3 : -5;
    d.v = Math.min(vmax, Math.max(vmin, d.v));
    // frenado automático antes del límite de avance / retroceso
    const remF = maxS - d.s;
    const remB = d.s - minS;
    const decel = d.ride ? 2.4 : 3.4;
    const vAllowedF = Math.sqrt(2 * decel * Math.max(0, remF)) + 0.15;
    const vAllowedB = -(Math.sqrt(2 * decel * Math.max(0, remB)) + 0.15);
    let autoBrake = false;
    if (d.v > vAllowedF) {
      d.v = Math.max(vAllowedF, d.v - (d.v - vAllowedF) * Math.min(1, 7 * dt) - 0.3 * dt);
      autoBrake = true;
    }
    if (d.v < vAllowedB) {
      d.v = Math.min(vAllowedB, d.v - (d.v - vAllowedB) * Math.min(1, 7 * dt));
      autoBrake = true;
    }
    if (autoBrake && d.v > 3 && !d.autoBrakeFlag) {
      d.autoBrakeFlag = true;
      audio.sfx('brake');
    }
    if (!autoBrake && Math.abs(d.v) < 2) d.autoBrakeFlag = false;
    d.s += d.v * dt;
    if (d.s >= maxS - 0.03 && d.v >= 0) {
      d.s = maxS;
      d.v = 0;
    }
    if (d.s <= minS + 0.03 && d.v <= 0) {
      d.s = minS;
      d.v = 0;
    }
    // ruedas y sonido
    if (!d.ride) this.cart.spin(d.v * dt);
    else (d.obj.userData.spin as ((x: number) => void) | undefined)?.(d.v * dt / 0.35);
    audio.setDrive(Math.abs(d.v) / d.vmax, true);

    // estado de parada
    const stops = this.mt.stops;
    let dockedAt = -1;
    if (!d.ride && Math.abs(d.v) < 0.05) for (let i = 0; i < stops.length; i++) if (Math.abs(d.s - stops[i]) < 0.35) dockedAt = i;
    const atEnd = d.ride && Math.abs(d.v) < 0.3;
    if (dockedAt >= 0 && dockedAt !== this.wasDocked) {
      this.wasDocked = dockedAt;
      patchProgress(() => ({ station: dockedAt }));
      setState({ station: dockedAt, docked: true });
      if (!this.intro.has(dockedAt)) {
        this.intro.add(dockedAt);
        say(INTRO[dockedAt]);
      }
    } else if (dockedAt < 0 && this.wasDocked >= 0 && Math.abs(d.v) > 0.2) {
      this.wasDocked = -1;
      setState({ docked: false });
    }
    if (inp.take('board')) {
      if (d.ride && atEnd) this.endRide();
      else if (dockedAt >= 0) this.disembark(dockedAt);
    }
    // HUD
    const nextStop = !d.ride && a < 5 ? stops[a + 1] : maxS;
    const leg = !d.ride && a < 5 ? (d.s - stops[a]) / (stops[a + 1] - stops[a]) : d.s / Math.max(1, d.track.length);
    let ct: number | null = null;
    let cd: number | null = null;
    if (!d.ride) {
      const [d0, d1] = this.mt.dataRange;
      if (d.s >= d0 - 14 && d.s <= d1 + 14) {
        ct = Math.min(1, Math.max(0, (d.s - d0) / (d1 - d0)));
        cd = ct * 6;
      }
    } else {
      const c = d.s / d.track.length;
      ct = Math.min(1, Math.max(0, (c * d.track.length - 7 * 1) / Math.max(1, d.track.length - 14)));
      cd = ct * 6;
    }
    const canLeave = a >= 5 || a < 0 ? true : stationComplete(getState().progress, a);
    pushHud({
      speedKmh: Math.abs(d.v) * 3.6, speed01: Math.abs(d.v) / d.vmax,
      remaining: d.ride ? Math.max(0, d.track.length - d.s) : Math.max(0, nextStop - d.s),
      legPct: Math.min(1, Math.max(0, leg)),
      nextName: d.ride ? 'Fin del circuito' : a < 5 ? STATION_NAMES[a + 1] : 'Fin de la ruta',
      docked: dockedAt >= 0 || (d.ride && atEnd), canLeave, driving: true, ride: d.ride, auto: d.auto,
      reversing: d.v < -0.2, braking: brk > 0 || autoBrake, circuitT: ct, circuitDay: cd,
      prompt: dockedAt >= 0 ? 'Descender de la vagoneta' : d.ride && atEnd ? 'Salir de la vagoneta de pruebas' : null, promptKey: 'F',
      lockedMsg: !d.ride && dockedAt >= 0 && !canLeave && Math.abs(d.v) < 0.05 && a < 5 ? 'Completa esta estación para abrir la salida.' : null,
    });
    this.followCamera(dt);
    // el personaje sentado
    this.ch.pose('sit', dt, 0);
  }

  /** Posiciona y orienta la vagoneta sobre los rieles (inclinación según pendiente y curvatura). */
  private placeCart(d: Drv, dt: number) {
    const p = d.track.at(d.s, this.tmpV);
    const dir = d.track.dirAt(d.s, this.tmpD);
    d.obj.position.copy(p);
    const tgt = new THREE.Vector3().copy(p).add(dir);
    d.obj.lookAt(tgt);
    const yaw = Math.atan2(dir.x, dir.z);
    if (dt > 0) {
      const rate = angleDiff(d.prevYaw, yaw) / dt;
      d.roll = damp(d.roll, Math.max(-0.14, Math.min(0.14, -rate * Math.abs(d.v) * 0.012)), 4, dt);
    }
    d.prevYaw = yaw;
    d.yaw = yaw;
    d.obj.rotateZ(d.roll);
  }

  /* ------------------------------ Dron ------------------------------ */
  private updateDrone(dt: number, t: number) {
    const mode = getState().mode;
    const o = this.ride ?? this.main;
    const base = mode === 'driving' ? o.obj.position : this.pos;
    const yaw = this.rig.yaw;
    const side = mode === 'driving' ? 2.2 : 1.5;
    const tx = base.x + -Math.cos(yaw) * side - Math.sin(yaw) * 0.3;
    const tz = base.z + Math.sin(yaw) * side - Math.cos(yaw) * 0.3;
    const ty = base.y + (mode === 'driving' ? 3.4 : 2.5) + Math.sin(t * 1.5) * 0.15;
    const r = this.drone.root;
    r.position.x = damp(r.position.x, tx, 3, dt);
    r.position.y = damp(r.position.y, ty, 3, dt);
    r.position.z = damp(r.position.z, tz, 3, dt);
    r.rotation.y += angleDiff(r.rotation.y, yaw) * (1 - Math.exp(-3 * dt));
    r.visible = !(this.rig.mode === 'first' && false);
  }

  /* ------------------------------ Reinicio / destrucción ------------------------------ */
  resetExpedition() {
    this.begin(true);
  }

  destroy() {
    saveNow();
    this.unsub?.();
    document.removeEventListener('visibilitychange', this.onVis);
    this.input.detach();
    this.zones.forEach((z) => {
      z.sc.dispose();
      z.st.dispose();
    });
    this.zones.clear();
    this.terrain?.dispose();
    this.river?.dispose();
    this.mainCircuit.dispose();
    this.sparks.dispose();
    this.ambient.dispose();
    this.engine.dispose();
    this.ready = false;
  }
}

export const ZONES_X = ZONE_X;
export let game: Game | null = null;
export function setGame(g: Game | null) {
  game = g;
}
