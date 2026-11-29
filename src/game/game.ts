import { nextUnlockedStation } from '../data/fusion61';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';
import { Engine } from '../engine/engine';
import { Input } from '../engine/input';
import { Pedestrian } from '../engine/pedestrian';
import { CameraRig } from '../engine/cameraRig';
import { Collision } from '../engine/collision';
import { angleDiff, damp, disposeTree, smooth } from '../engine/kit';
import { QUALITY, resolveQuality, type QualityCfg } from '../core/config';
import { getFocus, getMech, setMech } from '../core/mech';
import { setS7 } from '../core/s7ctl';
import { audio } from '../audio/audio';
import {
  DEBUG, getState, setState, subscribe, patchProgress, say, stationComplete, isDone, saveNow, STATION_ITEMS, closePanel, closeScreen, openScreen, TUT_STEPS, s7Open,
} from '../core/state';
import { CIRCUIT, ST, ST_ALL, STATION_NAMES, ZONE_X, stDef, riverZ } from '../world/layout';
import { buildRiver, buildSky, buildTerrain, terrainHeight, type RiverBuild, type TerrainBuild } from '../world/terrain';
import { buildMainTrack, buildTrackVisual, Track, type MainTrack } from '../world/track';
import { buildZoneScenery, type Fauna } from '../world/vegetation';
import { buildCharacter, buildCart, buildDrone, type Cart, type Character, type Drone } from '../world/models';
import { DataCircuit, type RideSource } from '../world/circuit';
import { ARRIVE, buildCheckpoints, dataPlan, dayFromLocalX, dayFromWorldX, pendingCheckpoint, type TracerPlan } from '../data/tracer';
import { Ambient, Sparks } from '../world/fx';
import { OFFICIAL_CM } from '../data/riverData';
import type { StationBase, StationCtx } from '../world/stations/common';
import { buildS1 } from '../world/stations/s1';
import { buildS2 } from '../world/stations/s2';
import { buildS3 } from '../world/stations/s3';
import { buildS4 } from '../world/stations/s4';
import { buildS5 } from '../world/stations/s5';
import { buildS6 } from '../world/stations/s6';
import { buildS7 } from '../world/stations/s7';
import { pushHud } from './hud';
import { voice, getVoiceSnapshot } from '../audio/voice';
import { NavGrid, pathLength, pointAhead, projectOnPath, type P2 } from '../engine/nav';
import { RouteVisual } from '../world/route';
import { MIRADOR, miradorFx, baseFloor } from '../world/stations/mirador';
import type { Gesture } from '../world/hero';
import { STATION_INTRO, TUTORIAL, WELCOME_BACK } from '../core/narration';

const EMPTY_FAUNA = (): Fauna => ({ group: new THREE.Group(), update() {}, dispose() {} }) as unknown as Fauna;
const BUILDERS = [buildS1, buildS2, buildS3, buildS4, buildS5, buildS6, buildS7];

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
  /** V4 · meta de posición (longitud de arco) del trazador: «avanzar un día» o recorrido automático */
  goalS: number | null;
  /** V4 · posición s de cada día entero (solo circuitos de pruebas) */
  dayS: number[] | null;
}


export class Game {
  // La API clásica sigue disponible para los consumidores y pruebas del motor V6.
  constructor(readonly expedition: 'classic' | 'pedestrian' = 'classic') {}
  private pedestrian = new Pedestrian();
  private floor = (x: number, z: number) => {
    const k = getState().station;
    return k === 0 ? baseFloor(x, z, ST[0].y) : stDef(k).y;
  };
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
  rideInfo: { src: RideSource } | null = null;
  private trAuto = false;
  private traceSeatElapsed = 0;
  private lastDay: number | null = null;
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
  /* V2: ruta luminosa, intro, tutorial, dron contextual */
  route!: RouteVisual;
  routeOn = true;
  navPts: P2[] | null = null;
  navObjId = '';
  navDist = 0;
  navRecalc = 0;
  navReached = false;
  navAhead: THREE.Vector3 | null = null;
  navTarget: THREE.Vector3 | null = null;
  private navTimer = 0;
  private navPartial = false;
  private navRetryAt = 0;
  private navGrid: { key: string; grid: NavGrid } | null = null;
  private navLastBuild = new THREE.Vector3(1e9, 0, 1e9);
  private introRun: { cancelled: boolean } | null = null;
  private introSeg = { a: { p: new THREE.Vector3(), l: new THREE.Vector3() }, b: { p: new THREE.Vector3(), l: new THREE.Vector3() }, t: 0, dur: 1 };
  private introWait: { res: () => void; remain: number } | null = null;
  private introDroneTarget = new THREE.Vector3();
  private introGesture: Gesture | null = null;
  /** V6 · secuencia contextual con el control bloqueado (activar el instrumento y anotar en la libreta). */
  private act: { t: number; end: number; steps: { at: number; fn: () => void; done?: boolean }[]; face: number } | null = null;
  private cheerUntil = 0;
  /* V6 · herramientas del modo desarrollador (?debug=1) */
  private devGestureHold: Gesture | null = null;
  private devPts: THREE.Group | null = null;
  devGesture(g: Gesture | null) { if (DEBUG) this.devGestureHold = g; }
  /** Muestra/oculta los puntos de interacción (esfera + radio) de todas las zonas cargadas. */
  devShowPoints(on: boolean) {
    if (!DEBUG) return;
    if (this.devPts) { disposeTree(this.devPts); this.devPts = null; }
    if (!on) return;
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: 0xff44aa, depthTest: false, transparent: true, opacity: 0.85 });
    this.zones.forEach((z) => z.st.interactables.forEach((it) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), m); dot.position.copy(it.pos).add(new THREE.Vector3(0, 1.2, 0)); dot.renderOrder = 999; g.add(dot);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(it.r, 0.04, 4, 40), m); ring.rotation.x = Math.PI / 2; ring.position.copy(it.pos).add(new THREE.Vector3(0, 0.15, 0)); ring.renderOrder = 999; g.add(ring);
    }));
    this.devPts = g;
    this.engine.scene.add(g);
  }
  /** Teletransporta a Ribera al punto de inicio del mirador (sin tocar el progreso). */
  devGoMirador() { if (!DEBUG) return; this.travelTo(0, true); this.pos.set(MIRADOR.spawn.x + 4.5, ST[0].y, MIRADOR.spawn.z + 1.8); this.heading = Math.PI; this.rig.snap(Math.PI); }
  private tutAnnounced = -1;
  private tutUsed = false;
  private lastAct = 0;
  private lastPos = new THREE.Vector3();
  private boardAnim: { t: number; dur: number } | null = null;
  private prevHeading = 0;
  private driveLegSaid = -2;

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
    await set(48, 'Preparando instrumentos y circuito de datos');
    this.mt = this.mt ?? buildMainTrack();
    this.mainCircuit = new DataCircuit({ levels: [...OFFICIAL_CM], postDepth: 6, labels: 'day' });
    this.mainCircuit.group.position.set(CIRCUIT.x0, CIRCUIT.yBase, CIRCUIT.z);
    sc.add(this.mainCircuit.group);
    this.applyMainReveal(true);
    await set(62, 'Cargando a Ribera y SINU-01');
    const avatarUrl = new URL('../assets/ribera.glb', import.meta.url);
    try {
      const response = await fetch(avatarUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const avatar = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
      this.ch = buildCharacter(avatar.scene, avatar.animations);
    } catch (error) {
      if (this.expedition === 'pedestrian') { this.input.detach(); this.engine.dispose(); throw error; }
      console.warn('No se pudo cargar a Ribera', error);
      this.ch = buildCharacter();
    }
    sc.add(this.ch.root);
    this.cart = buildCart();
    if (this.expedition === 'classic') sc.add(this.cart.root);
    this.drone = buildDrone();
    sc.add(this.drone.root);
    this.route = new RouteVisual();
    sc.add(this.route.group);
    this.sparks = new Sparks();
    sc.add(this.sparks.points);
    this.ambient = new Ambient(Math.round(110 * this.q.particles));
    sc.add(this.ambient.points);
    this.main = this.makeDrv(this.mt.track, this.cart.root, 1, false);
    this.main.maxS = this.mt.stops[0];
    this.ctx = this.makeCtx();
    await set(80, 'Cargando la primera zona');
    const k0 = getState().progress.station;
    const k = k0 === 6 && !s7Open(getState().progress) ? 5 : k0;
    this.main.s = this.mt.stops[Math.min(k, 5)];
    this.syncZones(stDef(k).cx, true);
    await set(94, 'Preparando controles');
    this.engine.updaters.push((dt, t) => this.update(dt, t));
    this.unsub = subscribe(() => this.onStore());
    document.addEventListener('visibilitychange', this.onVis);
    this.canvasEl = canvas;
    canvas.addEventListener('pointerdown', this.onPickDown);
    this.engine.start();
    this.ready = true;
    await set(100, 'Listo');
  }

  private makeDrv(track: Track, obj: THREE.Object3D, scale: number, ride: boolean): Drv {
    return { track, s: 0, v: 0, minS: 0, maxS: track.length, obj, scale, vmax: ride ? 7 : 16, roll: 0, prevYaw: 0, yaw: 0, ride, auto: false, autoBrakeFlag: false, goalS: null, dayS: null };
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
      startRide: (c, cart, from, plan) => this.startRide(c, cart, from, plan),
      droneMode: (m, s = 2) => this.droneMode(m, s),
      travel: (k) => this.travelPortal(k),
    };
  }

  private buildWorldParts() {
    const sc = this.engine.scene;
    this.terrain = buildTerrain(this.q);
    sc.add(this.terrain.mesh);
    this.river = buildRiver(this.q);
    sc.add(this.river.mesh);
    this.mt = this.mt ?? buildMainTrack();
    if (this.expedition === 'classic') {
      this.trackVis = buildTrackVisual(this.mt, this.q.shadows);
      sc.add(this.trackVis);
    }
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
      setState({ perfNote: 'Se detectó bajo rendimiento: se activó el modo Medio automáticamente.' });
    } else setState({ perfNote: 'Rendimiento bajo detectado. Puedes cambiar al modo Medio en Configuración.' });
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
    ST_ALL.forEach((st, i) => {
      const d = Math.abs(x - st.cx);
      const has = this.zones.has(i);
      // V4 · la estación 7 solo se carga cuando está disponible (recorrido principal completo)
      const allowed = i < 6 || s7Open(getState().progress);
      if (!has && allowed && d < 190) {
        const station = BUILDERS[i](this.ctx);
        const scenery = i < 6 ? buildZoneScenery(i, this.q) : EMPTY_FAUNA();
        this.engine.scene.add(station.group, scenery.group);
        if (i === 0 && this.q.id === 'high' && this.expedition === 'pedestrian') {
          void import('../world/miradorNature').then(({ addRiverbank }) => addRiverbank(station.group))
            .catch(error => console.error('Vegetación del mirador', error));
        }
        this.zones.set(i, { st: station, sc: scenery });
        changed = true;
      } else if (has && (d > 240 || !allowed)) {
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
      this.cheerUntil = this.engine.time + 2.2;
      this.sparks.burst(this.tmpV.copy(this.pos).add(new THREE.Vector3(0, 2, 0)), 0x50c8c3, 30);
      for (let k = 0; k < 6; k++) {
        const c = stationComplete(p, k);
        if (c && !this.lastComplete[k]) {
          audio.sfx('medal');
          if (k < 5) say(`Estación ${k + 1} completada. ${k === 1 ? 'El circuito quedó ensamblado.' : 'La siguiente estación está disponible.'} Usa el mapa o continúa desde el indicador de misión.`);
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
    const k = p.station === 6 && s7Open(p) ? 6 : Math.min(p.station, 5);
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
    this.rideInfo = null;
    this.trAuto = false;
    this.boardAnim = null;
    this.input.clearFlags();
    if (fresh) this.intro.clear();
    this.resetNav();
    voice.clear();
    this.travelTo(k, true);
    setState({ tutorialStep: p.tutorialDone ? TUT_STEPS : 0, perfNote: null });
    this.tutAnnounced = -1;
    Object.assign(this.input.used, { move: false, run: false, cam: false, look: false, throttle: false, brake: false });
    this.lastAct = this.engine.time;
    this.engine.start();
    // V6 · la cinemática solo se reproduce al iniciar una aventura nueva; «Continuar» nunca la repite
    if (!p.introDone && !fresh) patchProgress(() => ({ introDone: true }));
    if (!getState().progress.introDone && !getState().settings.accessible2D) this.startIntro();
    else if (!this.intro.has(k)) {
      this.intro.add(k);
      window.setTimeout(() => say(k === 0 ? WELCOME_BACK : STATION_INTRO[k], { topic: 'arrival', priority: 2 }), 900);
    }
  }

  travelTo(k: number, silent = false) {
    const st = stDef(k);
    this.act = null;
    this.ch.gesture(null);
    this.endRideInternal();
    this.syncZones(st.cx, true);
    this.main.s = this.mt.stops[Math.min(k, 5)];
    this.main.v = 0;
    this.pos.set(st.cx, st.y, st.cz + 6);
    this.heading = 0;
    this.pedestrian.reset(this.heading);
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
        say(STATION_INTRO[k], { topic: 'arrival' });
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
    if (this.expedition === 'pedestrian') return;
    const s = getState();
    const k = s.station;
    const p = s.progress;
    if (k === 6) {
      say('La vagoneta principal quedó en el Observatorio. Aquí usa la vagoneta trazadora de la mesa de modelación; para volver, entra al portal violeta.', { topic: 's7', key: 's7-nocart', cooldown: 8000 });
      return;
    }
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
    this.ch.root.position.set(-2.1, 0, -0.25);
    this.ch.root.rotation.set(0, Math.PI / 2, 0);
    this.boardAnim = { t: 0, dur: getState().settings.reducedMotion ? 0.01 : 0.95 };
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
    this.pedestrian.reset(this.heading);
    this.rig.snap(0);
    this.activateStation(stationIdx);
    patchProgress(() => ({ station: stationIdx }));
    this.main.auto = false;
    setState({ mode: 'walking', station: stationIdx, docked: true });
    pushHud({ driving: false, ride: false, auto: false }, true);
  }

  /* ------------------------------ Circuito experimental (Est. 4) ------------------------------ */
  private startRide(c: RideSource, cart: THREE.Object3D, _from: THREE.Vector3, planFn?: () => TracerPlan) {
    const rb = c.toRide(7);
    const d = this.makeDrv(rb.track, cart, cart.scale.x || 0.35, true);
    d.dayS = rb.dayS;
    const plan = planFn ? planFn() : dataPlan(getState().progress.exp, 's4', 'Circuito experimental (datos simulados)');
    this.rideInfo = { src: c };
    this.trAuto = false;
    setMech('tracer', { plan, cps: buildCheckpoints(plan), a: null, b: null, open: true, tab: 'grafica' });
    if (plan.id === 's7') setS7({ riding: true });
    this.rideParent = cart.parent;
    const wp = cart.getWorldPosition(new THREE.Vector3());
    cart.userData.riding = true;
    this.engine.scene.add(cart);
    cart.position.copy(wp);
    this.ride = d;
    this.traceSeatElapsed = 0;
    if (this.expedition === 'pedestrian') {
      // Ribera solo aparece a escala de la maqueta durante un trazado matemático.
      cart.add(this.ch.root);
      this.ch.root.position.set(0, 0.78, -0.25);
      this.ch.root.rotation.set(0, 0, 0);
    }
    this.ch.root.visible = this.expedition === 'pedestrian';
    audio.sfx('board');
    this.rig.snap(Math.PI / 2);
    this.rig.pitch = 0.3;
    setState({ mode: 'driving' });
    say(plan.kind === 'model' ? 'Riel de MODELO: la vagoneta traza la gráfica de la función mientras avanza. El tiempo en días depende de dónde está, no de qué tan rápido vas. Pulsa F al detenerte para salir.' : 'Recorre tu circuito experimental. La vagoneta traza la gráfica de tus datos simulados mientras avanza. Pulsa F al detenerte para salir.');
  }
  private endRideInternal() {
    if (!this.ride) return;
    const o = this.ride.obj;
    if (this.ch.root.parent === o) {
      this.engine.scene.add(this.ch.root);
      this.ch.root.position.copy(this.pos);
      this.ch.root.rotation.y = this.heading;
      this.pedestrian.reset(this.heading);
    }
    o.userData.riding = false;
    if (this.rideParent) this.rideParent.add(o);
    this.ride = null;
    this.rideInfo = null;
    this.trAuto = false;
    this.lastDay = null;
    setMech('tracer', { plan: null, cps: [] });
    setS7({ riding: false });
    this.ch.root.visible = true;
    audio.setDrive(0, false);
    pushHud({ ride: false, driving: false, trPlan: null, trAuto: false, trGoal: false }, true);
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
    else if (mode === 'intro') this.updateIntro(dt);
    else this.updateIdle(dt);

    // personaje visible solo en tercera persona
    this.ch.root.visible = (this.rig.mode === 'third' || mode === 'intro') && (!this.ride || this.expedition === 'pedestrian');
    this.placeCart(this.ride ?? this.main, dt);
    this.updateTutorial();
    this.updateRoute(dt, t);
    this.route.update(dt, t);
    this.updateDrone(dt, t);

    const focus = this.cameraFocus();
    const rz = riverZ(focus.x);
    audio.setListener(focus.x, focus.y, focus.z, this.rig.yaw);
    audio.setRiver(focus.x, 0, rz, Math.max(0.12, 1 - Math.abs(focus.z - rz) / 90));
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
      } else if (mode === 'intro') this.skipIntro();
    }
    if (this.input.take('journal') && (mode === 'walking' || mode === 'driving')) openScreen('journal');
    if (this.input.take('route') && mode === 'walking') this.showRoute();
    if (this.input.take('cam')) {
      const m = this.rig.mode === 'third' ? 'first' : 'third';
      this.rig.mode = m;
      setState({ camera: m });
    }
    if (this.input.take('help') && (mode === 'walking' || mode === 'driving')) openScreen('help');
  }

  private ray = new THREE.Raycaster();
  private canvasEl: HTMLCanvasElement | null = null;
  /** V3 · Manipulación directa en 3D: con un panel acoplado abierto, clicar/tocar válvulas, reguladores, agujas… las acciona. */
  private onPickDown = (e: PointerEvent) => {
    const f = getFocus();
    if (!f || getState().mode !== 'interacting') return;
    const z = this.zones.get(f.station);
    if (!z || !z.st.pickables.length) return;
    const r = (this.canvasEl ?? this.engine.renderer.domElement).getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.engine.camera);
    const hit = this.ray.intersectObjects(z.st.pickables, true)[0];
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && !o.userData.onPick) o = o.parent;
    if (o) {
      o.userData.onPick();
      audio.sfx('click');
    }
  };
  private focusLook = new THREE.Vector3();
  private focusOn = false;
  /** V3 · Con un panel acoplado abierto la cámara encuadra el mecanismo 3D que se manipula (sin tapar la escena con un modal). */
  private focusCamera(dt: number): boolean {
    const f = getFocus();
    const fp = f ? this.zones.get(f.station)?.st.focusPts[f.name] : undefined;
    if (!f || !fp || getState().mode !== 'interacting') {
      this.focusOn = false;
      return false;
    }
    const st = this.zones.get(f.station)!.st;
    const wp = st.w(fp.cam[0], fp.cam[2], fp.cam[1]);
    const wl = st.w(fp.look[0], fp.look[2], fp.look[1]);
    const cam = this.engine.camera;
    const k = getState().settings.reducedMotion || !this.focusOn ? (this.focusOn ? 1 : 0.35) : 1 - Math.exp(-3.2 * dt);
    if (!this.focusOn) {
      this.focusOn = true;
      this.focusLook.copy(this.pos).add(new THREE.Vector3(0, 1.5, 0));
    }
    cam.position.lerp(wp, k);
    this.focusLook.lerp(wl, k);
    cam.lookAt(this.focusLook);
    return true;
  }

  private updateIdle(dt: number) {
    const pn = getState().panel ?? '';
    const writes = /records|terminal|report|claim|explain|diag|post|s7|s6/.test(pn);
    this.ch.gesture(this.engine.time < this.cheerUntil ? 'cheer' : pn ? (writes ? 'write' : 'interact') : null);
    this.ch.pose('idle', dt, 0);
    this.ch.root.position.copy(this.pos);
    this.ch.root.rotation.y = this.heading;
    if (!this.focusCamera(dt)) this.followCamera(dt);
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
    this.updateCartBox(this.expedition === 'classic');
    if (this.act) { this.updateAct(dt); return; }
    const inp = this.input;
    const look = inp.consumeLook();
    this.rig.look(look.x, look.y);
    const mv = inp.moveVec();
    this.heading = this.pedestrian.update(dt, this.pos, mv, this.rig.yaw, inp.run, this.rig.mode === 'first', this.col, this.floor);
    const sp = this.pedestrian.speed;
    const pose = sp < 0.1 ? 'idle' : sp > 3.6 ? 'run' : 'walk';
    if (pose === 'run') inp.used.run = true;
    this.ch.root.position.copy(this.pos);
    this.ch.root.rotation.y = this.heading;
    const turnRate = dt > 0 ? angleDiff(this.prevHeading, this.heading) / dt : 0;
    this.prevHeading = this.heading;
    this.ch.gesture(pose === 'idle' ? (this.devGestureHold ?? (this.engine.time < this.cheerUntil ? 'cheer' : null)) : null);
    if (this.ch.pose(pose, dt, sp, turnRate) && pose !== 'idle') audio.step(getState().station === 0 && (this.pos.x < -26 || this.pos.z < 2.4) ? 'wood' : 'metal');
    if (pose !== 'idle' || Math.abs(look.x) + Math.abs(look.y) > 0.01) this.lastAct = this.engine.time;
    audio.setDrive(0, false);

    // interacciones contextuales
    const k = getState().station;
    const near = this.nearestInteractable();
    const cp = this.cart.root.position;
    const cartNear = this.expedition === 'classic' && Math.hypot(cp.x - this.pos.x, cp.z - this.pos.z) < 6.2;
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
      const firstMirador = near.id === 'mirador' && !getState().progress.discoveries.includes('registros');
      near.action();
      if (firstMirador) this.startActivation(near.pos);
      this.tutUsed = true;
      this.lastAct = this.engine.time;
      if (near.id === 'drone') this.droneMode('talk', 2);
    }
    if (inp.take('board') && cartNear) this.board();
    this.followCamera(dt);
  }

  /** Tutorial progresivo: cada paso se completa con la acción real del jugador. */
  private updateTutorial() {
    const s = getState();
    if (s.progress.tutorialDone || s.tutorialStep >= TUT_STEPS) return;
    if (s.mode === 'paused' || s.mode === 'intro' || s.mode === 'loading' || s.mode === 'menu') return;
    const step = s.tutorialStep;
    const T = TUTORIAL[step];
    const complete0 = stationComplete(s.progress, 0);
    if (T.needsComplete && !complete0) return;
    if (this.tutAnnounced !== step && (s.mode === 'walking' || s.mode === 'driving')) {
      this.tutAnnounced = step;
      voice.say(T.say, { topic: 'tutorial', priority: 1, key: 'tut:' + T.id, cooldown: 60000 });
    }
    const u = this.input.used;
    const walking = s.mode === 'walking';
    let ok = false;
    switch (T.id) {
      case 'move': ok = walking && u.move; break;
      case 'run': ok = walking && u.run; break;
      case 'look': ok = walking && u.look; break;
      case 'cam': ok = walking && u.cam; break;
      case 'route': ok = walking && this.navReached && this.navObjId !== ''; break;
      case 'use': ok = this.tutUsed; break;
      case 'journal': ok = s.screen === 'journal'; break;
      case 'board': ok = s.mode === 'driving' && !this.ride; break;
      case 'drive': ok = s.mode === 'driving' && !this.boardAnim && u.throttle && u.brake; break;
    }
    if (!ok) return;
    audio.sfx('ok');
    const nxt = step + 1;
    const nextId = TUTORIAL[nxt]?.id;
    // reinicia la señal del siguiente paso para exigir la acción real
    if (nextId === 'run') u.run = false;
    if (nextId === 'look') u.look = false;
    if (nextId === 'cam') u.cam = false;
    if (nextId === 'drive') { u.throttle = false; u.brake = false; }
    if (nextId === 'use') this.tutUsed = false;
    if (nxt >= (this.expedition === 'pedestrian' ? 7 : TUT_STEPS)) {
      patchProgress(() => ({ tutorialDone: true }));
      setState({ tutorialStep: TUT_STEPS });
      say('Tutorial completo. Ya sabes caminar, mirar, usar instrumentos, seguir la ruta. ¡Adelante!', { topic: 'tutorial' });
    } else setState({ tutorialStep: nxt });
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
      ground: (x, z) => Math.max(terrainHeight(x, z), this.floor(x, z) ?? -Infinity),
      base: driving ? o.obj.position.y : stDef(st).y,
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
    if (this.boardAnim && !d.ride) {
      // el investigador sube a la vagoneta y se sienta antes de poder conducir
      const b = this.boardAnim;
      b.t += dt;
      const u = Math.min(1, b.t / b.dur);
      const e = u * u * (3 - 2 * u);
      this.ch.root.position.set(-2.1 * (1 - e), 0.78 * e + Math.sin(u * Math.PI) * 0.45, -0.25);
      this.ch.root.rotation.y = (Math.PI / 2) * (1 - e);
      this.ch.pose('board', dt, 0, u);
      const lk = inp.consumeLook();
      this.rig.look(lk.x, lk.y);
      this.followCamera(dt);
      if (u >= 1) {
        this.boardAnim = null;
        this.ch.root.position.set(0, 0.78, -0.25);
        this.ch.root.rotation.set(0, 0, 0);
      }
      return;
    }
    const look = inp.consumeLook();
    this.rig.look(look.x, look.y);
    const li = this.legInfo(d);
    const a = li.a;
    const minS = li.minS;
    let maxS = li.maxS;
    // V4 · meta del trazador (avanzar un día / recorrido automático): el frenado automático existente detiene la vagoneta en la meta
    if (d.goalS !== null) {
      if ((d.s >= d.goalS - 0.04 && Math.abs(d.v) < 0.05) || inp.brake > 0.2) {
        if (inp.brake > 0.2 && this.trAuto) {
          this.trAuto = false;
          pushHud({ trAuto: false }, true);
        }
        d.goalS = null;
      } else maxS = Math.min(maxS, d.goalS);
    }
    d.minS = minS;
    d.maxS = maxS;
    const dir = d.track.dirAt(d.s, this.tmpD);
    const slope = dir.y;
    let thr = inp.throttle;
    const brk = inp.brake;
    if (d.auto) thr = d.s < maxS - 0.2 ? 0.7 : 0;
    if (d.goalS !== null) thr = d.s < d.goalS - 0.2 ? 0.7 : 0;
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
        say(STATION_INTRO[dockedAt], { topic: 'arrival' });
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
    let trPlan: string | null = null;
    let trDist = 0;
    // V4 · el DÍA sale de la posición horizontal real de la vagoneta sobre el riel (no del avance por longitud de arco ni de la velocidad)
    const here = d.track.at(d.s, this.tmpV);
    if (!d.ride) {
      const [d0, d1] = this.mt.dataRange;
      if (d.s >= d0 - 14 && d.s <= d1 + 14) {
        cd = Math.min(6, Math.max(0, dayFromWorldX(here.x, CIRCUIT.x0)));
        ct = cd / 6;
        trPlan = 's3';
        trDist = Math.max(0, d.s - d0);
      }
      this.syncTracerPlan(trPlan);
    } else if (this.rideInfo) {
      const g = this.rideInfo.src.group;
      g.updateWorldMatrix(true, false);
      const loc = g.worldToLocal(this.tmpD.copy(here));
      cd = Math.min(6, Math.max(0, dayFromLocalX(loc.x)));
      ct = cd / 6;
      trPlan = (getMech('tracer').plan as TracerPlan | null)?.id ?? null;
      trDist = Math.max(0, d.s - (d.dayS?.[0] ?? 0));
    }
    this.lastDay = cd;
    this.tracerTick(d, cd);
    const canLeave = a >= 5 || a < 0 ? true : stationComplete(getState().progress, a);
    pushHud({
      speedKmh: Math.abs(d.v) * 3.6, speed01: Math.abs(d.v) / d.vmax,
      remaining: d.ride ? Math.max(0, d.track.length - d.s) : Math.max(0, nextStop - d.s),
      legPct: Math.min(1, Math.max(0, leg)),
      nextName: d.ride ? 'Fin del circuito' : a < 5 ? STATION_NAMES[a + 1] : 'Fin de la ruta',
      docked: dockedAt >= 0 || (d.ride && atEnd), canLeave, driving: true, ride: d.ride, auto: d.auto,
      reversing: d.v < -0.2, braking: brk > 0 || autoBrake, circuitT: ct, circuitDay: cd,
      trPlan, trDist, trAuto: this.trAuto, trGoal: d.goalS !== null,
      prompt: dockedAt >= 0 ? 'Descender de la vagoneta' : d.ride && atEnd ? 'Salir de la vagoneta de pruebas' : null, promptKey: 'F',
      lockedMsg: !d.ride && dockedAt >= 0 && !canLeave && Math.abs(d.v) < 0.05 && a < 5 ? 'Completa esta estación para abrir la salida.' : null,
    });
    this.followCamera(dt);
    if (d.ride && this.expedition === 'pedestrian' && this.traceSeatElapsed < 0.8) {
      this.traceSeatElapsed += dt;
      this.ch.pose('board', dt, 0, Math.min(1, this.traceSeatElapsed / 0.8));
    } else this.ch.pose('sit', dt, 0);
  }

  /* ------------------------------ V4 · Trazador de funciones ------------------------------ */
  private syncTracerPlan(id: string | null) {
    const cur = getMech('tracer').plan as TracerPlan | null;
    if (!id) {
      if (cur && !this.ride) setMech('tracer', { plan: null, cps: [] }); // no se mantienen pistas matemáticas en memoria fuera del circuito
      return;
    }
    if (id === 's3' && cur?.id !== 's3') {
      const plan = dataPlan(OFFICIAL_CM, 's3', 'Circuito oficial (datos simulados)');
      setMech('tracer', { plan, cps: buildCheckpoints(plan), a: null, b: null, open: true, tab: 'grafica' });
    }
  }
  /** Recorrido automático: avanza día a día y se detiene en cada punto de control hasta que haya una predicción. */
  private tracerTick(d: Drv, day: number | null) {
    if (!this.trAuto || day === null || d.goalS !== null || Math.abs(d.v) > 0.08) return;
    const dayS = d.ride ? d.dayS : this.mt.dayS;
    if (!dayS) return;
    const cps = (getMech('tracer').cps ?? []) as ReturnType<typeof buildCheckpoints>;
    const pending = pendingCheckpoint(cps, day, (id) => !!getState().progress.tracer[id]);
    if (pending) return;
    if (day >= 6 - ARRIVE || d.s >= d.maxS - 0.05) {
      this.trAuto = false;
      pushHud({ trAuto: false }, true);
      return;
    }
    const next = Math.min(6, Math.floor(day + ARRIVE) + 1);
    d.goalS = Math.min(dayS[next], d.maxS);
  }
  /** «Avanzar un día»: la vagoneta conduce sola hasta el siguiente día entero (la conducción manual sigue disponible). */
  tracerStep() {
    const d = this.ride ?? this.main;
    const day = this.lastDay;
    if (getState().mode !== 'driving' || day === null) return;
    const dayS = d.ride ? d.dayS : this.mt.dayS;
    if (!dayS || day >= 6 - ARRIVE) return;
    d.auto = false;
    const next = Math.min(6, Math.floor(day + ARRIVE) + 1);
    d.goalS = Math.min(dayS[next], d.maxS);
  }
  tracerAuto(on: boolean) {
    const d = this.ride ?? this.main;
    this.trAuto = on && this.lastDay !== null;
    if (!this.trAuto && d.goalS !== null) d.goalS = Math.min(d.goalS, d.s + (d.v * d.v) / (2 * 3.4) + 0.3);
    pushHud({ trAuto: this.trAuto }, true);
  }
  /** Viaje entre el Observatorio y el Centro de modelación (estación 7 opcional). */
  advanceStation() {
    const s = getState();
    if (s.mode !== 'walking') return;
    const next = nextUnlockedStation(s.station, s.progress.unlocked, stationComplete(s.progress, s.station));
    if (next === null) return;
    this.travelTo(next);
    // Los dos últimos pasos del tutorial ferroviario son opcionales al usar el acceso directo.
    if (!s.progress.tutorialDone && s.tutorialStep >= 7) {
      patchProgress(() => ({ tutorialDone: true }));
      setState({ tutorialStep: TUT_STEPS });
    }
  }

  travelPortal(k: number) {
    if (k === 6 && !s7Open(getState().progress)) {
      say('El Centro de modelación se abre al completar las seis estaciones del recorrido principal.', { topic: 's7', key: 's7-closed', cooldown: 6000 });
      return;
    }
    setState({ panel: null });
    this.travelTo(k);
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
  /** Empuja un punto fuera de los volúmenes sólidos (el dron no atraviesa edificios ni instrumentos). */
  private pushOutOfSolids(v: THREE.Vector3, margin = 0.9) {
    const boxes = this.col.extra.length ? [...this.col.boxes, ...this.col.extra] : this.col.boxes;
    for (let it = 0; it < 2; it++)
      for (const b of boxes) {
        const hi = b.maxy ?? v.y + 9;
        const lo = b.miny ?? -1e9;
        if (v.y > hi + 0.8 || v.y < lo - 0.8) continue;
        if (v.x > b.minx - margin && v.x < b.maxx + margin && v.z > b.minz - margin && v.z < b.maxz + margin) {
          const l = v.x - (b.minx - margin);
          const r = b.maxx + margin - v.x;
          const t = v.z - (b.minz - margin);
          const bt = b.maxz + margin - v.z;
          const m = Math.min(l, r, t, bt);
          if (m === l) v.x = b.minx - margin;
          else if (m === r) v.x = b.maxx + margin;
          else if (m === t) v.z = b.minz - margin;
          else v.z = b.maxz + margin;
        }
      }
  }

  private updateDrone(dt: number, t: number) {
    const s = getState();
    const mode = s.mode;
    const r = this.drone.root;
    const D = this.drone;
    const snap = getVoiceSnapshot();
    D.speaking = snap.active;
    if (mode === 'intro') {
      r.position.x = damp(r.position.x, this.introDroneTarget.x, 2.2, dt);
      r.position.y = damp(r.position.y, this.introDroneTarget.y, 2.2, dt);
      r.position.z = damp(r.position.z, this.introDroneTarget.z, 2.2, dt);
      r.rotation.y += angleDiff(r.rotation.y, Math.PI * 0.85) * (1 - Math.exp(-3 * dt));
      D.pointAt(null);
      return;
    }
    const o = this.ride ?? this.main;
    const driving = mode === 'driving';
    const base = driving ? o.obj.position : this.pos;
    const yaw = this.rig.yaw;
    D.idleFor = mode === 'walking' ? Math.max(0, t - this.lastAct) : 0;
    const side = driving ? 2.2 : 1.8;
    let tx = base.x + -Math.cos(yaw) * side - Math.sin(yaw) * 0.3;
    let tz = base.z + Math.sin(yaw) * side - Math.cos(yaw) * 0.3;
    let ty = base.y + (driving ? 3.4 : 2.5) + Math.sin(t * 1.5) * 0.15;
    let face = yaw;
    let state: 'idle' | 'guide' | 'point' | 'wait' | 'think' = 'idle';
    // guía: se adelanta por el camino y señala el objetivo
    let pointTarget: THREE.Vector3 | null = null;
    if (!driving && mode === 'walking' && this.navPts && this.routeOn && !this.navReached && this.navDist > 5) {
      const a = pointAhead(this.navPts, { x: this.pos.x, z: this.pos.z }, 5.5);
      tx = a.x;
      tz = a.z;
      ty = base.y + 2.4 + Math.sin(t * 2) * 0.12;
      face = Math.atan2(a.x - this.pos.x, a.z - this.pos.z);
      state = 'guide';
    }
    if (!driving && mode === 'walking' && this.navTarget && !this.navReached && Math.hypot(this.navTarget.x - this.pos.x, this.navTarget.z - this.pos.z) < 16) {
      pointTarget = this.navTarget;
      state = 'point';
    } else if (!driving && mode === 'walking' && this.navTarget && this.navReached) pointTarget = this.navTarget;
    if (state === 'idle' && D.idleFor > 12) state = 'wait';
    if (s.panel && mode === 'interacting') state = 'think';
    if (this.droneUntil === 0) D.state = state;
    D.pointAt(pointTarget);
    if (pointTarget && state === 'point') face = Math.atan2(pointTarget.x - r.position.x, pointTarget.z - r.position.z);
    const tv = this.tmpV.set(tx, ty, tz);
    if (!driving) {
      // mantener distancia al investigador
      const dx = tv.x - this.pos.x;
      const dz = tv.z - this.pos.z;
      const dl = Math.hypot(dx, dz);
      if (dl < 1.5) {
        const nx = dl > 1e-3 ? dx / dl : -Math.cos(yaw);
        const nz = dl > 1e-3 ? dz / dl : Math.sin(yaw);
        tv.x = this.pos.x + nx * 1.5;
        tv.z = this.pos.z + nz * 1.5;
      }
      this.pushOutOfSolids(tv);
    }
    r.position.x = damp(r.position.x, tv.x, 3.2, dt);
    r.position.y = damp(r.position.y, tv.y, 3.2, dt);
    r.position.z = damp(r.position.z, tv.z, 3.2, dt);
    if (!driving) {
      // el movimiento amortiguado tampoco puede atravesar nada
      this.tmpD.copy(r.position);
      this.pushOutOfSolids(this.tmpD, 0.75);
      r.position.x = this.tmpD.x;
      r.position.z = this.tmpD.z;
      const dx = r.position.x - this.pos.x;
      const dz = r.position.z - this.pos.z;
      const dl = Math.hypot(dx, dz);
      if (dl < 1.2) {
        r.position.x = this.pos.x + (dl > 1e-3 ? dx / dl : 1) * 1.2;
        r.position.z = this.pos.z + (dl > 1e-3 ? dz / dl : 0) * 1.2;
      }
    }
    r.rotation.y += angleDiff(r.rotation.y, face) * (1 - Math.exp(-3.5 * dt));
    r.visible = true;
  }

  /* ------------------------------ Introducción V6 · «El misterio de los siete registros» ------------------------------ */
  /** Escenas: 1 el mirador · 2 la anomalía · 3 la misión · 4 control para el estudiante (ver finishIntro). */
  startIntro() {
    const st = ST[0];
    if (this.introRun) this.skipIntro();
    this.travelTo(0, true);
    voice.clear();
    this.pos.set(MIRADOR.spawn.x, st.y, MIRADOR.spawn.z - 5.2);
    this.heading = Math.PI;
    this.pedestrian.reset(this.heading); // mira al norte: río e instrumento
    this.rig.snap(Math.PI);
    this.ch.root.position.copy(this.pos);
    this.ch.root.rotation.y = this.heading;
    const run = { cancelled: false };
    this.introRun = run;
    this.ch.root.visible = true;
    this.ch.pose('idle', 0.016, 0);
    miradorFx.holo = 0; miradorFx.alert = 1; miradorFx.active = false;
    setState({ mode: 'intro', panel: null, screen: null, camera: 'third', tutorialStep: 0 });
    pushHud({ introScene: 1 }, true);
    this.droneUntil = 0;
    this.drone.state = 'idle';
    this.drone.idleFor = 99; // dormido hasta la escena 3
    this.drone.root.position.set(MIRADOR.instrument.x - 8, st.y + 12, MIRADOR.instrument.z + 6);
    this.introDroneTarget.copy(this.drone.root.position);
    void this.runIntro(run);
  }

  private async runIntro(run: { cancelled: boolean }) {
    const st = ST[0];
    const K = (px: number, py: number, pz: number, lx: number, ly: number, lz: number) => ({ p: new THREE.Vector3(px, py + st.y - 1.5, pz), l: new THREE.Vector3(lx, ly + st.y - 1.5, lz) });
    const ix = MIRADOR.instrument.x, iz = MIRADOR.instrument.z;
    const beats = [
      // 1 · el mirador: vista del río que desciende hasta Ribera (≈ 4 s)
      { a: K(-52, 21, -74, -90, 3, -30), b: K(-92.6, 3.5, -7.8, -84.4, 2.5, -17), dur: 4, g: 'observe' as Gesture, sp: 'Base Sinú', t: 'Río Sinú. Siete registros esperan ser interpretados.', scene: 1 },
      // 2 · la anomalía: alerta del instrumento y reacción de curiosidad (≈ 4 s)
      { a: K(-79.4, 2.6, -14.2, -84, 2.0, -19.5), b: K(-81.3, 2.3, -18.8, -84, 2.5, iz + 0.4), dur: 4, g: 'curious' as Gesture, sp: 'Base Sinú', t: 'El instrumento detectó siete registros sin ordenar.', scene: 2, alert: true },
      // 3 · la misión: SINU-01 proyecta los registros (≈ 5 s)
      { a: K(-79.6, 3.5, -12.8, -84.2, 3.7, -19.8), b: K(-80.8, 3.4, -14.8, -84.2, 3.9, -20.6), dur: 5, g: 'listen' as Gesture, sp: 'SINU-01', t: 'Tenemos siete registros del río, pero necesitamos organizarlos para entender qué ocurrió. ¿Me ayudas?', scene: 3, wake: true },
    ];
    for (let i = 0; i < beats.length && !run.cancelled; i++) {
      const bt = beats[i];
      this.introSeg = { a: bt.a, b: bt.b, t: 0, dur: bt.dur };
      if (getState().settings.reducedMotion) this.introSeg.t = bt.dur; // sin movimiento de cámara: corte directo
      this.introGesture = bt.g;
      pushHud({ introScene: bt.scene }, true);
      if (bt.alert) { audio.sfx('scan'); miradorFx.alert = 1; }
      if (bt.wake) {
        this.drone.idleFor = 0; this.droneMode('talk', bt.dur);
        this.introDroneTarget.set(ix - 2.4, st.y + 3.9, iz + 1.4);
        miradorFx.holo = 1;
        this.sparks.burst(new THREE.Vector3(ix - 2.4, st.y + 3.9, iz + 1.4), 0x50c8c3, 18);
        audio.sfx('drone');
      }
      // El ritmo visual no depende de la duración de la síntesis de voz.
      voice.clear();
      void voice.say(bt.t, { priority: 3, speaker: bt.sp, topic: 'intro', key: 'intro' + i, cooldown: 0, force: true, repeatable: false });
      await new Promise<void>((res) => (this.introWait = { res, remain: bt.dur }));
    }
    if (this.introRun === run) this.finishIntro();
  }

  private updateIntro(dt: number) {
    const sg = this.introSeg;
    sg.t = Math.min(sg.dur, sg.t + dt);
    const u = smooth(Math.min(1, sg.t / sg.dur));
    const cam = this.engine.camera;
    cam.position.lerpVectors(sg.a.p, sg.b.p, u);
    this.tmpV.lerpVectors(sg.a.l, sg.b.l, u);
    cam.lookAt(this.tmpV);
    this.ch.gesture(this.introGesture);
    this.ch.pose('idle', dt, 0);
    this.ch.root.position.copy(this.pos);
    this.ch.root.rotation.y = this.heading;
    const w = this.introWait;
    if (w) {
      w.remain -= dt;
      if (w.remain <= 0) {
        this.introWait = null;
        w.res();
      }
    }
    pushHud({ prompt: null });
    audio.setDrive(0, false);
  }

  /** Omitir la introducción (botón, Esc, o al continuar una partida). */
  skipIntro() {
    const run = this.introRun;
    if (!run) return;
    run.cancelled = true;
    voice.clear();
    this.introWait?.res();
    this.introWait = null;
    this.finishIntro(true);
  }

  /** Escena 4 · el control vuelve al estudiante, a unos pasos del instrumento (la primera acción enseña los controles). */
  private finishIntro(skipped = false) {
    this.introRun = null;
    voice.clear();
    this.introGesture = null;
    this.ch.gesture(null);
    pushHud({ introScene: 0 }, true);
    this.pos.set(MIRADOR.spawn.x + 4.5, ST[0].y, MIRADOR.spawn.z + 1.8);
    this.heading = Math.PI;
    this.pedestrian.reset(this.heading);
    this.resetNav();
    patchProgress(() => ({ introDone: true }));
    this.intro.add(0);
    this.rig.snap(Math.PI);
    this.rig.pitch = 0.3;
    this.drone.idleFor = 0;
    this.droneUntil = 0;
    miradorFx.holo = 0;
    this.lastAct = this.engine.time;
    setState({ mode: 'walking' });
    if (!skipped) window.setTimeout(() => say('Acércate al instrumento ámbar. Si te pierdes, pulsa R y verás el camino.', { topic: 'tutorial', priority: 2 }), 600);
  }

  /** V6 · Activar el instrumento: manos al aparato → anotar los siete registros en la libreta → proyección → sendero. */
  startActivation(at: THREE.Vector3) {
    const dx = MIRADOR.instrument.x - this.pos.x, dz = MIRADOR.instrument.z - this.pos.z;
    const reduce = getState().settings.reducedMotion;
    const k = reduce ? 0.5 : 1;
    this.act = {
      t: 0, end: 4.6 * k, face: Math.atan2(dx, dz),
      steps: [
        { at: 0, fn: () => { this.ch.gesture('interact'); miradorFx.active = true; miradorFx.holo = 1; audio.sfx('scan'); } },
        { at: 1.3 * k, fn: () => { this.ch.gesture('write'); audio.sfx('page'); } },
        { at: 3.6 * k, fn: () => { this.ch.gesture(null); miradorFx.holo = 0; audio.sfx('ok'); say('Siete registros en la libreta. Sigue el sendero de madera hasta la Base Sinú.', { topic: 'arrival', priority: 3, force: true }); this.showRoute(); } },
      ],
    };
    void at;
  }

  private updateAct(dt: number) {
    const a = this.act!;
    a.t += dt;
    for (const st of a.steps) if (!st.done && a.t >= st.at) { st.done = true; st.fn(); }
    this.heading += angleDiff(this.heading, a.face) * (1 - Math.exp(-6 * dt));
    this.ch.pose('idle', dt, 0);
    this.ch.root.position.copy(this.pos);
    this.ch.root.rotation.y = this.heading;
    this.followCamera(dt);
    pushHud({ prompt: null });
    audio.setDrive(0, false);
    if (a.t >= a.end) { this.act = null; this.ch.gesture(null); this.lastAct = this.engine.time; }
  }

  /* ------------------------------ Ruta luminosa ------------------------------ */
  private resetNav() {
    this.navPts = null;
    this.navObjId = '';
    this.navReached = false;
    this.navTarget = null;
    this.navAhead = null;
    this.navGrid = null;
    this.navDist = 0;
    this.navRetryAt = 0;
    this.navPartial = false;
    this.navLastBuild.set(1e9, 0, 1e9);
    this.route?.setPath(null);
    this.route?.setMarker(null);
    pushHud({ navName: null, navDist: null, navOn: false, navKind: null }, true);
  }

  /** Objetivo actual de la misión: el siguiente instrumento pendiente, o la vagoneta si la estación está completa. */
  currentObjective() {
    const s = getState();
    const k = s.station;
    const z = this.zones.get(k);
    if (!z) return null;
    const p = s.progress;
    if (k === 0 && (this.pos.x < -26 || this.pos.z < 2.4) && !p.discoveries.includes('registros')) {
      const it = z.st.interactables.find((i) => i.id === 'mirador');
      if (it) return { id: it.id, label: it.label, pos: it.pos, r: it.r, cartDist: false };
    }
    if (this.expedition === 'classic' && k < 5 && stationComplete(p, k)) {
      const cp = this.cart.root.position;
      return { id: 'cart', label: 'Vagoneta', pos: new THREE.Vector3(cp.x, ST[k].y, ST[k].cz + 3.2), r: 5.6, cartDist: true };
    }
    const FALL: Record<string, string> = { s2_axes: 'console', s3_extremes: 'scanner', s4_e1: 'holo', s4_e2: 'holo', s4_e3: 'holo', s4_e4: 'holo', s4_e5: 'holo' };
    for (const id of STATION_ITEMS[k] ?? []) {
      if (isDone(p, id)) continue;
      const it = z.st.interactables.find((i) => i.itemId === id) ?? z.st.interactables.find((i) => i.id === FALL[id]);
      if (it) return { id: it.id, label: it.label, pos: it.pos, r: it.r, cartDist: false };
    }
    return null;
  }

  private gridFor(k: number): NavGrid | null {
    const z = this.zones.get(k);
    if (!z) return null;
    const cp = this.cart.root.position;
    const key = `${k}|${Math.round(cp.x)}|${z.st.colliders.length}`;
    if (this.navGrid?.key === key) return this.navGrid.grid;
    const boxes = [...z.st.colliders];
    if (this.expedition === 'classic') boxes.push({ minx: cp.x - 1.9, maxx: cp.x + 1.9, minz: cp.z - 1.1, maxz: cp.z + 1.1 });
    const grid = new NavGrid(z.st.bounds, boxes, 0.62, 0.5);
    this.navGrid = { key, grid };
    return grid;
  }

  /** Vuelve a mostrar el camino con destello e indicación de voz. */
  showRoute() {
    this.routeOn = true;
    this.navObjId = ''; // fuerza recálculo
    this.navTimer = 0;
    this.route.flash();
    const o = this.currentObjective();
    if (o) {
      const d = Math.round(this.navDist || Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z));
      voice.say(`Sigue la línea cian hasta ${o.label}. Está a ${d} metros por el camino.`, { topic: 'nav', priority: 2, force: true, key: 'route-again' });
    }
  }

  private updateRoute(dt: number, t: number) {
    const s = getState();
    const mode = s.mode;
    this.route.animate = !s.settings.reducedMotion;
    this.navTimer -= dt;
    if (mode === 'driving') {
      this.navAhead = null;
      this.navTarget = null;
      if (this.navTimer > 0) return;
      this.navTimer = 0.25;
      const d = this.ride ?? this.main;
      if (d.ride) {
        this.route.setVisible(false);
        pushHud({ navName: null, navDist: null, navOn: false, navKind: null });
        return;
      }
      const a = this.legInfo(d).a;
      const canLeave = a >= 5 ? false : stationComplete(s.progress, a);
      if (!canLeave || a < 0 || !this.routeOn) {
        this.route.setVisible(false);
        this.route.setMarker(null);
        pushHud({ navName: null, navDist: null, navOn: false, navKind: null });
        return;
      }
      const stop = this.mt.stops[a + 1];
      const from = d.s + 1.5;
      const to = Math.min(stop, from + 90);
      const pts: THREE.Vector3[] = [];
      for (let q = from; q < to; q += 3) pts.push(this.mt.track.at(q, new THREE.Vector3()).add(new THREE.Vector3(0, 0.45, 0)));
      pts.push(this.mt.track.at(to, new THREE.Vector3()).add(new THREE.Vector3(0, 0.45, 0)));
      this.route.width = 0.7;
      this.route.setPath(pts.length > 1 ? pts : null, 2.4);
      const sp = this.mt.track.at(stop, new THREE.Vector3());
      this.route.setMarker(sp, STATION_NAMES[a + 1], 40);
      this.route.setVisible(true);
      const rem = Math.max(0, stop - d.s);
      pushHud({ navName: STATION_NAMES[a + 1], navDist: rem, navOn: true, navKind: 'rail' });
      if (this.driveLegSaid !== a && Math.abs(d.v) > 0.5) {
        this.driveLegSaid = a;
        voice.say(`Sigue los rieles hasta ${STATION_NAMES[a + 1]}. La baliza cian marca la estación, a ${Math.round(rem)} metros.`, { topic: 'nav', priority: 1, key: 'drive:' + a, cooldown: 90000 });
      }
      return;
    }
    if (mode !== 'walking') {
      this.route.setVisible(false);
      if (mode !== 'interacting') pushHud({ navOn: false });
      return;
    }
    if (this.navTimer > 0) return;
    this.navTimer = 0.3;
    const obj = this.currentObjective();
    this.route.width = 0.9;
    if (!obj || !this.routeOn) {
      this.navPts = null;
      this.navObjId = obj?.id ?? '';
      this.navTarget = obj ? obj.pos.clone().add(new THREE.Vector3(0, 2.2, 0)) : null;
      this.navReached = false;
      this.route.setVisible(false);
      this.route.setMarker(obj && this.routeOn ? obj.pos : null, obj?.label ?? '');
      pushHud({ navName: obj?.label ?? null, navDist: null, navOn: false, navKind: null });
      return;
    }
    const k = s.station;
    const y = stDef(k).y + 0.07;
    const me: P2 = { x: this.pos.x, z: this.pos.z };
    const dist = obj.cartDist ? Math.hypot(this.cart.root.position.x - me.x, this.cart.root.position.z - me.z) : Math.hypot(obj.pos.x - me.x, obj.pos.z - me.z);
    const reached = dist < obj.r * 0.85;
    this.navTarget = obj.cartDist ? this.cart.root.position.clone().add(new THREE.Vector3(0, 2.2, 0)) : obj.pos.clone().add(new THREE.Vector3(0, 2.2, 0));
    // V3 · el identificador incluye la estación: «cart» se repite en todas y antes no se recalculaba al cambiar de estación
    const oid = `${k}:${obj.id}`;
    const changed = oid !== this.navObjId;
    const grid = this.gridFor(k);
    const goal = obj.cartDist ? { x: this.cart.root.position.x, z: ST[k].cz + 3.2 } : { x: obj.pos.x, z: obj.pos.z };
    let need = changed || (!this.navPts && t >= this.navRetryAt);
    let deviated = false;
    if (!need && this.navPts) {
      const pr = projectOnPath(this.navPts, me);
      if (pr.dist > 2.6) {
        need = true;
        deviated = true;
      } else if (grid && !grid.validate(this.navPts)) {
        need = true; // la cuadrícula cambió (p. ej. la vagoneta se movió) y la ruta ya atraviesa un obstáculo
      }
    }
    if (reached) {
      if (!this.navReached) {
        this.navReached = true;
        voice.say(`Llegaste a ${obj.label}. ${this.nearHint(obj.id)}`, { topic: 'nav', priority: 1, key: 'arrive:' + oid, cooldown: 40000 });
      }
      this.navPts = null;
      this.navObjId = oid;
      this.route.setPath(null);
      this.route.setMarker(obj.pos, obj.label, 4);
      this.route.setVisible(true);
      this.navDist = 0;
      pushHud({ navName: obj.label, navDist: 0, navOn: true, navKind: 'walk' });
      return;
    }
    this.navReached = false;
    if (need) {
      const res = grid?.findEx(me, goal) ?? null;
      this.navPts = res?.path ?? null;
      this.navObjId = oid;
      this.navPartial = !!res?.partial;
      this.navRetryAt = res ? 0 : t + 1.5; // sin ruta: no se recalcula en cada fotograma
      this.navLastBuild.set(1e9, 0, 1e9);
      if (changed) {
        const len = res ? pathLength(res.path) : dist;
        voice.say(`Siguiente objetivo: ${obj.label}. Sigue la ruta luminosa; está a ${Math.round(len)} metros.${this.navPartial ? ' El acceso directo está bloqueado: te llevo hasta el punto más cercano.' : ''}`, { topic: 'nav', priority: 1, key: 'obj:' + oid, cooldown: 45000 });
      } else if (deviated) {
        this.navRecalc++;
        voice.say('Recalculando la ruta.', { topic: 'nav', priority: 0, key: 'recalc', cooldown: 15000 });
      }
    }
    if (this.navPts) {
      const pr = projectOnPath(this.navPts, me);
      this.navDist = pr.remaining;
      this.navAhead = new THREE.Vector3(0, 0, 0);
      // la cinta se recorta detrás del jugador
      if (this.navLastBuild.distanceToSquared(this.tmpV.set(me.x, 0, me.z)) > 0.25 || need) {
        this.navLastBuild.set(me.x, 0, me.z);
        const path = [new THREE.Vector3(me.x, y, me.z)];
        let previous = me;
        for (const point of this.navPts.slice(pr.index + 1)) {
          const steps = Math.max(1, Math.ceil(Math.hypot(point.x - previous.x, point.z - previous.z) / 1.5));
          for (let i = 1; i <= steps; i++) {
            const x = previous.x + (point.x - previous.x) * i / steps;
            const z = previous.z + (point.z - previous.z) * i / steps;
            path.push(new THREE.Vector3(x, (this.floor(x, z) ?? stDef(k).y) + 0.10, z));
          }
          previous = point;
        }
        path[0].y = this.pos.y + 0.10;
        this.route.setPath(path);
      }
      this.route.setMarker(obj.cartDist ? this.cart.root.position.clone().setY(ST[k].y) : obj.pos, obj.label, 4);
      this.route.setVisible(true);
      pushHud({ navName: obj.label, navDist: this.navDist, navOn: true, navKind: 'walk' });
      // recordatorio de voz si el jugador se detiene mucho tiempo
      if (t - this.lastAct > 25) {
        voice.say(`Cuando quieras, sigue la línea cian hasta ${obj.label}.`, { topic: 'nav', priority: 0, key: 'idle:' + obj.id, cooldown: 60000 });
      }
    } else {
      this.navDist = dist;
      this.navAhead = null;
      this.route.setPath(null);
      pushHud({ navName: obj.label, navDist: dist, navOn: true, navKind: 'walk' });
    }
  }

  private nearHint(id: string) {
    if (id === 'cart') return 'Pulsa F para subir.';
    return 'Pulsa E para usarlo.';
  }

  /* ------------------------------ Reinicio / destrucción ------------------------------ */
  resetExpedition() {
    this.begin(true);
  }

  destroy() {
    if (this.introRun) this.introRun.cancelled = true;
    this.introWait?.res();
    this.introWait = this.introRun = null;
    this.endRideInternal();
    saveNow();
    this.unsub?.();
    document.removeEventListener('visibilitychange', this.onVis);
    this.canvasEl?.removeEventListener('pointerdown', this.onPickDown);
    this.input.detach();
    this.zones.forEach((z) => {
      z.sc.dispose();
      z.st.dispose();
    });
    this.zones.clear();
    this.terrain?.dispose();
    this.river?.dispose();
    this.mainCircuit.dispose();
    this.route?.dispose();
    voice.clear();
    this.sparks.dispose();
    this.ambient.dispose();
    this.engine.dispose();
    this.ready = false;
  }
}

export const ZONES_X = ZONE_X;
export { game, setGame } from './session';
