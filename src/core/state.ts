import { useSyncExternalStore } from 'react';
import { OFFICIAL_CM, claimRefutation, computeStats, fmtM, fmtVar, DAYS, officialLevels } from '../data/riverData';
import { voice, type SayOpts } from '../audio/voice';
import { mistakeNudge, reinforcements, skillLevels, supportFor } from './adaptive';
import { PANEL_INTRO } from './narration';
import { LEVEL_LABEL, SKILL_NAMES, TASK_KINDS, phaseLevels, type Level, type PhaseRecord, type SkillId } from '../data/assessment';
import { emptyRubric, freshS7, mergeS7, type S7Progress } from '../data/station7';

export type Mode = 'menu' | 'loading' | 'intro' | 'driving' | 'walking' | 'interacting' | 'paused' | 'results';
export type Quality = 'high' | 'light' | 'auto';

export interface Settings {
  quality: Quality;
  music: number;
  ambience: number;
  sfx: number;
  sensitivity: number; // 0.4 – 2
  reducedMotion: boolean;
  accessible2D: boolean; // modo accesible: actividades sin conducir ni caminar
  forceTouch: boolean;
  bigText: boolean;
  voice: boolean; // narración por voz de SINU-01
  voiceVolume: number; // volumen independiente de la voz (0–1)
  subtitles: boolean;
  /** V5 · 'normal': SINU-01 acompaña; 'minimal': solo instrucciones esenciales y retroalimentación */
  narration: 'normal' | 'minimal';
}

/** V5 · registro de consulta de un tema de «Contenidos» (para no confundir conocimientos previos con material ya estudiado). */
export interface ContentRec { at: number; beforeDiag: boolean; demo: boolean; practice: boolean | null }

export interface ItemStat {
  checks: number;
  wrong: number;
  hints: number;
  done: boolean;
}

/** V4 · respuesta registrada en un punto de control del trazador (práctica, no calificada). */
export interface TracerRec { choice: number; correct: boolean; at: number }
/** V4 · bitácora del laboratorio (Estación 4): predicción, valores modificados, resultado y explicación del estudiante. */
export interface S4LogEntry { ex: string; title: string; pred: number | null; predText: string; predOk: boolean | null; values: number[]; result: string; explanation: string; at: number }
/** Versión del esquema de la partida (4 = V4 con estación 7, trazador y bitácora). Las partidas anteriores se migran sin perder datos. */
export const SCHEMA = 5;

export interface Progress {
  version: 1;
  /** V4 · esquema de datos (ausente en partidas V1–V3) */
  schema?: number;
  started: boolean;
  studiedBeforeDiag?: boolean;
  unlocked: number; // índice de la última estación desbloqueada (0-5)
  station: number; // estación donde está el jugador
  items: Record<string, ItemStat>;
  s2Points: boolean[]; // puntos correctos del taller
  s2Values: (number | null)[]; // valores colocados correctamente
  s3Seen: boolean[];
  exp: number[]; // datos experimentales (cm), separados de los oficiales
  expPred: Record<string, number>; // predicciones elegidas
  expPredOk: Record<string, boolean>;
  journal: string[];
  tutorialDone: boolean;
  claim: { verdict: string | null; evidence: string[] };
  playedMs: number;
  /* V2 */
  introDone: boolean;
  diag: { pre: PhaseRecord; post: PhaseRecord };
  /** Informe argumentado del estudiante (evidencias elegidas + explicación propia + autoevaluación). No se califica automáticamente. */
  report: { evidence: string[]; text: string; selfCheck: boolean[]; savedAt: number | null; rubric: (0 | 1 | 2 | null)[] };
  /* V4 */
  /** Estación 7 opcional: progreso FORMATIVO independiente (no entra en items, GRADED, medallas ni comparación diagnóstica). */
  s7: S7Progress;
  /** Predicciones de los puntos de control del trazador (clave `plan:punto`). */
  tracer: Record<string, TracerRec>;
  s4Log: S4LogEntry[];
  /* V5 */
  /** Temas de «Contenidos» consultados (clave = id del tema). `beforeDiag` queda fijo aunque luego se repasen. */
  contents: Record<string, ContentRec>;
  /** Bitácora de expedición: descubrimientos ambientales y hitos (ids únicos, en orden de aparición). */
  discoveries: string[];
}

export const DEFAULT_SETTINGS: Settings = {
  quality: 'auto',
  music: 0.5,
  ambience: 0.6,
  sfx: 0.8,
  sensitivity: 1,
  reducedMotion: false,
  accessible2D: false,
  forceTouch: false,
  bigText: false,
  voice: true,
  voiceVolume: 0.9,
  subtitles: true,
  narration: 'minimal',
};

export const freshProgress = (): Progress => ({
  version: 1,
  schema: SCHEMA,
  started: false,
  unlocked: 0,
  station: 0,
  items: {},
  s2Points: Array(7).fill(false),
  s2Values: Array(7).fill(null),
  s3Seen: Array(6).fill(false),
  exp: officialLevels(),
  expPred: {},
  expPredOk: {},
  journal: [],
  tutorialDone: false,
  claim: { verdict: null, evidence: [] },
  playedMs: 0,
  introDone: false,
  diag: { pre: {}, post: {} },
  report: { evidence: [], text: '', selfCheck: [false, false, false, false], savedAt: null, rubric: emptyRubric() },
  s7: freshS7(),
  tracer: {},
  s4Log: [],
  contents: {},
  discoveries: [],
});

export interface GameState {
  mode: Mode;
  prevMode: Mode | null;
  panel: string | null;
  screen: string | null; // overlay: 'settings' | 'journal' | 'map' | 'credits' | 'help' | 'hub'
  camera: 'first' | 'third';
  station: number;
  docked: boolean;
  settings: Settings;
  progress: Progress;
  message: { id: number; text: string } | null;
  hasSave: boolean;
  webgl: boolean;
  perfNote: string | null;
  highlightSeg: number | null;
  loading: { pct: number; label: string };
  tutorialStep: number; // 0..TUT_STEPS-1 en curso · TUT_STEPS = terminado
}
export const TUT_STEPS = 9;

export const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).get('debug') === '1';
const KEY = DEBUG ? 'sinuquest.debug.v1' : 'sinuquest.v1';
const SKEY = DEBUG ? 'sinuquest.debug.settings.v1' : 'sinuquest.settings.v1';

function load<T>(key: string): T | null {
  try {
    const r = localStorage.getItem(key);
    return r ? (JSON.parse(r) as T) : null;
  } catch {
    return null;
  }
}

const savedProgress = load<Progress>(KEY);
/** Compatibilidad con partidas guardadas de la V1: se completan los campos nuevos sin perder nada. */
export function mergeProgress(saved: Partial<Progress>): Progress {
  const f = freshProgress();
  const p = { ...f, ...saved } as Progress;
  const mig = (r: PhaseRecord | undefined): PhaseRecord => {
    const o: PhaseRecord = {};
    for (const k of Object.keys(r ?? {}) as (keyof PhaseRecord)[]) {
      const t = r![k]!;
      o[k] = { ...t, answered: t.answered ?? (t.correct || t.attempts > 0) };
    }
    return o;
  };
  p.diag = { pre: mig(saved.diag?.pre), post: mig(saved.diag?.post) };
  p.s2Points = Array.from({ length: 7 }, (_, i) => !!saved.s2Points?.[i]);
  p.s2Values = Array.from({ length: 7 }, (_, i) => saved.s2Values?.[i] ?? null);
  p.s3Seen = Array.from({ length: 6 }, (_, i) => !!saved.s3Seen?.[i]);
  if (!Array.isArray(saved.exp) || saved.exp.length !== 7) p.exp = f.exp;
  p.report = { ...f.report, ...(saved.report ?? {}) };
  p.report.rubric = Array.from({ length: 4 }, (_, i) => { const v = saved.report?.rubric?.[i]; return v === 0 || v === 1 || v === 2 ? v : null; });
  // V4: campos nuevos (partidas V1–V3 no los tienen)
  p.s7 = mergeS7(saved.s7);
  p.tracer = saved.tracer && typeof saved.tracer === 'object' ? { ...saved.tracer } : {};
  p.s4Log = Array.isArray(saved.s4Log) ? saved.s4Log.slice(-40) : [];
  // V5: campos nuevos (las partidas V1–V4 no los tienen)
  p.contents = saved.contents && typeof saved.contents === 'object' ? { ...saved.contents } : {};
  p.discoveries = Array.isArray(saved.discoveries) ? saved.discoveries.filter((d) => typeof d === 'string').slice(0, 80) : [];
  delete (p as unknown as Record<string, unknown>).boatTrips;
  p.discoveries = p.discoveries.filter((d) => d !== 'lancha');
  p.schema = SCHEMA;
  // una partida V1 con progreso no vuelve a ver la introducción
  if (saved.introDone === undefined && (saved.started || Object.keys(saved.items ?? {}).length)) p.introDone = true;
  return p;
}
const savedSettings = load<Settings>(SKEY);

let state: GameState = {
  mode: 'menu',
  prevMode: null,
  panel: null,
  screen: null,
  camera: 'third',
  station: 0,
  docked: false,
  settings: { ...DEFAULT_SETTINGS, ...(savedSettings ?? {}) },
  progress: savedProgress && savedProgress.version === 1 ? mergeProgress(savedProgress) : freshProgress(),
  message: null,
  hasSave: !!(savedProgress && savedProgress.started),
  webgl: true,
  perfNote: null,
  highlightSeg: null,
  loading: { pct: 0, label: '' },
  tutorialStep: 0,
};

const listeners = new Set<() => void>();
let saveTimer: number | undefined;

export const getState = () => state;
export function setState(patch: Partial<GameState> | ((s: GameState) => Partial<GameState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  const prev = state;
  state = { ...state, ...p };
  if (p.progress && p.progress !== prev.progress) scheduleSave();
  if (p.settings) {
    try {
      localStorage.setItem(SKEY, JSON.stringify(state.settings));
    } catch {
      /* almacenamiento no disponible */
    }
  }
  if (p.settings) syncVoice();
  listeners.forEach((l) => l());
}
export function syncVoice() {
  const s = state.settings;
  voice.configure({ enabled: s.voice, volume: s.voiceVolume, subtitles: s.subtitles, minimal: s.narration === 'minimal' });
}
export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export function useStore<T>(sel: (s: GameState) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state));
}

function scheduleSave() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveNow, 250);
}
export function saveNow() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state.progress));
    if (!state.hasSave && state.progress.started) state = { ...state, hasSave: true };
  } catch {
    /* almacenamiento no disponible */
  }
}
export function patchProgress(fn: (p: Progress) => Partial<Progress>) {
  setState((s) => ({ progress: { ...s.progress, ...fn(s.progress) } }));
}
/** V4 · actualiza SOLO el progreso de la estación 7 (no toca items, diagnóstico ni informe). */
export function patchS7(fn: (s: S7Progress) => S7Progress) {
  patchProgress((p) => ({ s7: fn(p.s7) }));
}
export function recordTracerAnswer(key: string, choice: number, correct: boolean) {
  patchProgress((p) => (p.tracer[key] ? {} : { tracer: { ...p.tracer, [key]: { choice, correct, at: Date.now() } } }));
}
/** V5 · registra que el estudiante consultó un tema. `beforeDiag` se fija la primera vez y no se sobrescribe. */
export function recordContent(id: string, patch: Partial<Pick<ContentRec, 'demo' | 'practice'>> = {}) {
  patchProgress((p) => {
    const prev = p.contents[id];
    const before = prev ? prev.beforeDiag : !diagnosticDone(p);
    const next: ContentRec = { at: prev?.at ?? Date.now(), beforeDiag: before, demo: patch.demo ?? prev?.demo ?? false, practice: patch.practice ?? prev?.practice ?? null };
    const studied = before || p.studiedBeforeDiag ? true : undefined;
    return { contents: { ...p.contents, [id]: next }, ...(studied && !diagnosticDone(p) ? { studiedBeforeDiag: true } : {}) };
  });
}
/** V5 · añade un descubrimiento a la bitácora (idempotente). Devuelve true si es nuevo. */
export function discover(id: string): boolean {
  if (getState().progress.discoveries.includes(id)) return false;
  patchProgress((p) => ({ discoveries: [...p.discoveries, id] }));
  return true;
}
export function logS4(entry: S4LogEntry) {
  patchProgress((p) => ({ s4Log: [...p.s4Log.filter((e) => e.ex !== entry.ex), entry].slice(-40) }));
}
/* ---------------------------- V5 · herramientas de desarrollo ----------------------------
 * Solo existen en `?debug=1`, que usa un almacenamiento independiente (sinuquest.debug.v1). Fuera de ese modo no hacen nada,
 * de modo que ningún salto, reinicio o progreso simulado puede contaminar una partida normal. */
export function devResetItems(ids: string[]) {
  if (!DEBUG) return;
  patchProgress((p) => {
    const items = { ...p.items };
    ids.forEach((i) => delete items[i]);
    const diag = { ...p.diag };
    if (ids.includes('s1_diag')) diag.pre = {};
    if (ids.includes('s6_post')) diag.post = {};
    const extra: Partial<Progress> = {};
    if (ids.includes('s2_points')) { extra.s2Points = Array(7).fill(false); extra.s2Values = Array(7).fill(null); }
    const f = freshProgress();
    if (ids.some(i => i.startsWith('s3_'))) { extra.s3Seen = f.s3Seen; extra.tracer = {}; }
    if (ids.some(i => i.startsWith('s4_'))) { extra.exp = f.exp; extra.expPred = {}; extra.expPredOk = {}; extra.s4Log = []; extra.tracer = {}; }
    if (ids.includes('s6_claim')) extra.claim = f.claim;
    if (ids.includes('s6_explain') || ids.includes('s6_report')) extra.report = f.report;
    let unlocked = 0;
    while (unlocked < 5 && STATION_ITEMS[unlocked].every(id => items[id]?.done)) unlocked++;
    return { items, diag, unlocked, ...extra };
  });
}
export const devResetStation = (k: number) => {
  if (!DEBUG) return;
  if (k === 6) { patchProgress(() => ({ s7: freshS7(), tracer: {} })); return; }
  devResetItems(STATION_ITEMS[k] ?? []);
};
/** Marca como completadas las estaciones anteriores a `k` (progreso simulado). */
export function devSimulate(k: number) {
  if (!DEBUG) return;
  patchProgress((p) => {
    const items = { ...p.items };
    for (let i = 0; i < k; i++) for (const id of STATION_ITEMS[i] ?? []) items[id] = { checks: 1, wrong: 0, hints: 0, done: true };
    return { items, unlocked: Math.min(5, k), s2Points: k > 1 ? Array(7).fill(true) : p.s2Points, introDone: true, started: true };
  });
}
export function devResetAll() {
  if (!DEBUG) return;
  try { localStorage.removeItem(KEY); } catch { /* noop */ }
  setState({ progress: { ...freshProgress(), started: true }, hasSave: false });
  saveNow();
}
export function resetProgress() {
  voice.clear();
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
  setState({ progress: { ...freshProgress(), started: true }, hasSave: false, tutorialStep: 0, station: 0, highlightSeg: null });
  saveNow();
}
export function updateSettings(p: Partial<Settings>) {
  setState((s) => ({ settings: { ...s.settings, ...p } }));
}

/* ---------------------------- Mensajes del dron ---------------------------- */
let msgId = 0;
/** SINU-01 habla: subtítulos + voz (si está disponible) con cola y prioridades. */
export function say(text: string, opts?: SayOpts) {
  void voice.say(text, { priority: 2, ...opts });
}
void msgId;
export function clearMessage() {
  setState({ message: null });
}

/* ---------------------------- Interfaz de modo ---------------------------- */
/** Paneles que no requieren el diagnóstico inicial (el propio diagnóstico y la ayuda de SINU-01). */
const PRE_DIAG_OK = new Set(['s1_diag', 'drone']);
export const diagnosticDone = (p: Progress) => isDone(p, 's1_diag');
/** V4 · la Estación 7 opcional se abre al terminar el recorrido principal (seis estaciones). No bloquea nada del recorrido original. */
export const s7Open = (p: Progress) => DEBUG || [0, 1, 2, 3, 4, 5].every((k) => stationComplete(p, k));
/** ¿Puede abrirse este panel? Ninguna actividad de enseñanza se abre antes del diagnóstico inicial (3D y modo accesible). */
export const canOpenPanel = (id: string, p: Progress) => {
  const base = id.split(':')[0];
  if (DEBUG) return true;
  if (base.startsWith('s7_')) return diagnosticDone(p) && s7Open(p);
  return PRE_DIAG_OK.has(base) || diagnosticDone(p);
};
export function openPanel(id: string): boolean {
  const s = getState();
  if (!canOpenPanel(id, s.progress)) {
    void voice.say('Antes de usar este instrumento completa el diagnóstico inicial en la terminal de la Base Sinú. No tiene nota: me ayuda a saber cómo acompañarte.', { topic: 'gate', priority: 3, key: 'gate-diag', cooldown: 8000, speaker: 'SINU-01' });
    return false;
  }
  introducePanel(id);
  if (s.screen === 'hub') {
    setState({ panel: id });
    return true;
  }
  setState({ panel: id, prevMode: s.mode === 'interacting' || s.mode === 'results' ? s.prevMode : s.mode, mode: id === 's6_report' ? 'results' : 'interacting' });
  return true;
}
const PANEL_ITEM: Record<string, string> = { s2_console: 's2_points', s3_scanner: 's3_scan', s3_rates: 's3_rate', s4_lab: 's4_e1' };
/** SINU-01 presenta el panel: explicación completa si hay que reforzar; solo una frase si ya domina la habilidad. */
function introducePanel(id: string) {
  const base = id.split(':')[0];
  const pi = PANEL_INTRO[base];
  if (!pi) return;
  const item = PANEL_ITEM[base] ?? base;
  const p = getState().progress;
  const sup = supportFor(item, p);
  const seen = (p.items[item]?.checks ?? 0) > 0;
  if (sup === 'minimo' && seen) return;
  void voice.say(sup === 'minimo' ? pi.short : pi.full, { topic: 'panel', priority: 1, key: 'panel:' + base, cooldown: 120000, speaker: 'SINU-01' });
}
/** Cierra el panel actual. Con `only`, solo si sigue abierto ese panel (evita cerrar otro abierto después por un temporizador). */
export function closePanel(only?: string) {
  const s = getState();
  if (!s.panel) return;
  if (only && s.panel.split(':')[0] !== only) return;
  if (s.screen === 'hub') {
    setState({ panel: null, highlightSeg: null });
    return;
  }
  const back = s.prevMode && s.prevMode !== 'interacting' && s.prevMode !== 'results' ? s.prevMode : 'walking';
  setState({ panel: null, highlightSeg: null, mode: back, prevMode: null });
}

/* ---------------------------- Evaluación de actividades ---------------------------- */
const blank = (): ItemStat => ({ checks: 0, wrong: 0, hints: 0, done: false });

export function recordCheck(id: string, correct: boolean) {
  patchProgress((p) => {
    const it = { ...(p.items[id] ?? blank()) };
    it.checks += 1;
    if (!correct) it.wrong += 1;
    return { items: { ...p.items, [id]: it } };
  });
  if (!correct) {
    const p = getState().progress;
    const n = mistakeNudge(id, p.items[id]?.wrong ?? 1, p);
    if (n) voice.say(n, { priority: 2, topic: 'feedback', key: `nudge:${id}:${p.items[id]?.wrong}`, cooldown: 4000 });
  }
}
export function recordHint(id: string) {
  patchProgress((p) => {
    const it = { ...(p.items[id] ?? blank()) };
    it.hints += 1;
    return { items: { ...p.items, [id]: it } };
  });
}
export function markDone(id: string) {
  patchProgress((p) => {
    const it = { ...(p.items[id] ?? blank()), done: true };
    return { items: { ...p.items, [id]: it } };
  });
  afterProgress();
  saveNow(); // un hito (actividad completada) se guarda al instante: cerrar o recargar justo después no pierde nada
}
export const isDone = (p: Progress, id: string) => !!p.items[id]?.done;

export const STATION_ITEMS: string[][] = [
  ['s1_diag', 's1_sensor', 's1_ruler', 's1_records', 's1_terminal'],
  ['s2_axes', 's2_points'],
  ['s3_scan', 's3_extremes', 's3_rate'],
  ['s4_e1', 's4_e2', 's4_e3', 's4_e4', 's4_e5'],
  ['s5_c1', 's5_c2', 's5_c3', 's5_c4', 's5_c5'],
  ['s6_claim', 's6_explain', 's6_post', 's6_report'],
];
export const stationComplete = (p: Progress, k: number) => !!STATION_ITEMS[k] && STATION_ITEMS[k].every((id) => isDone(p, id));

/** Desbloquea la siguiente estación cuando la actual se completa. */
function afterProgress() {
  const p = getState().progress;
  let u = p.unlocked;
  while (u < 5 && stationComplete(p, u)) u++;
  if (u !== p.unlocked) patchProgress(() => ({ unlocked: u }));
}

export const GRADED = [
  's1_sensor', 's1_ruler', 's1_records', 's2_axes', 's2_points', 's3_scan', 's3_extremes', 's3_rate',
  's4_e1', 's4_e2', 's4_e3', 's4_e4', 's4_e5', 's5_c1', 's5_c2', 's5_c3', 's5_c4', 's5_c5', 's6_claim',
];
export const CHALLENGES = ['s5_c1', 's5_c2', 's5_c3', 's5_c4', 's5_c5'];

export const SKILLS: { id: string; name: string; items: string[] }[] = [
  { id: 'orden', name: 'Ordenar y leer registros cronológicos', items: ['s1_records', 's1_ruler'] },
  { id: 'signo', name: 'Reconocer aumentos, disminuciones y signo de la variación', items: ['s1_sensor', 's3_scan'] },
  { id: 'ejes', name: 'Ejes, unidades y ubicación de coordenadas', items: ['s2_axes', 's2_points'] },
  { id: 'extremos', name: 'Identificar máximos, mínimos y variaciones extremas', items: ['s3_extremes', 's5_c1', 's5_c2', 's5_c3'] },
  { id: 'tasa', name: 'Tasa media de variación frente al cambio total', items: ['s3_rate'] },
  { id: 'calculo', name: 'Calcular variaciones y rango', items: ['s5_c4', 's5_c5'] },
  { id: 'explorar', name: 'Explorar propiedades de una gráfica y predecir', items: ['s4_e1', 's4_e2', 's4_e3', 's4_e4', 's4_e5'] },
  { id: 'argumentar', name: 'Argumentar con datos', items: ['s6_claim'] },
];

export interface DiagRow { skill: SkillId; name: string; pre: Level | null; post: Level | null; change: string }
export interface Report {
  doneCount: number;
  total: number;
  complete: boolean;
  /** actividades cerradas sin ningún error previo / actividades cerradas (indicador de primer intento, NO de dominio) */
  firstTry: { clean: number; done: number };
  challengeFirstTry: number;
  challengeDone: number;
  retries: number;
  hints: number;
  diag: {
    preDone: boolean;
    postDone: boolean;
    preFirst: number; // tareas diagnósticas acertadas al primer intento (de 4)
    postFirst: number;
    rows: DiagRow[];
  };
  /** exactitud de las comprobaciones por habilidad (descriptiva; no equivale al dominio final) */
  skills: { id: string; name: string; accuracy: number | null; hints: number; reinforce: boolean }[];
  /** V3 · indicadores SEPARADOS (ninguno equivale por sí solo al dominio matemático). */
  breakdown: {
    diagnosticPre: { done: boolean; firstCorrect: number; total: number };
    firstAttemptPractice: { clean: number; done: number };
    incorrectAnswers: number;
    activitiesRetried: number;
    hintsUsed: number;
    finalVerification: { done: boolean; firstCorrect: number; total: number };
    improved: string[];
    kept: string[];
    toReview: string[];
  };
  reinforce: { skill: SkillId; name: string; reason: string }[];
  medals: { id: string; name: string; earned: boolean; why: string }[];
  status: string;
  statusNote: string;
}

export const phaseDone = (p: Progress, ph: 'pre' | 'post') => TASK_KINDS.every((k) => p.diag?.[ph]?.[k]?.answered);

function changeText(a: Level | null, b: Level | null): string {
  if (!a || !b) return '—';
  const r = { apoyo: 0, desarrollo: 1, seguro: 2 };
  if (r[b] > r[a]) return 'Avanzó respecto al inicio';
  if (r[b] < r[a]) return 'Conviene repasar';
  return 'Se mantuvo';
}

export function computeReport(p: Progress): Report {
  const doneCount = GRADED.filter((id) => isDone(p, id)).length;
  const closed = GRADED.filter((id) => isDone(p, id));
  const clean = closed.filter((id) => (p.items[id]?.wrong ?? 0) === 0).length;
  const ch = CHALLENGES.map((id) => p.items[id]);
  const challengeDone = ch.filter((c) => c?.done).length;
  const challengeFirstTry = ch.filter((c) => c?.done && c.wrong === 0).length;
  const retries = GRADED.reduce((a, id) => a + (p.items[id]?.wrong ?? 0), 0);
  const hints = GRADED.reduce((a, id) => a + (p.items[id]?.hints ?? 0), 0);
  const skills = SKILLS.map((s) => {
    const its = s.items.map((id) => p.items[id]);
    const checks = its.reduce((a, i) => a + (i?.checks ?? 0), 0);
    const wrong = its.reduce((a, i) => a + (i?.wrong ?? 0), 0);
    const h = its.reduce((a, i) => a + (i?.hints ?? 0), 0);
    const allDone = s.items.every((id) => isDone(p, id));
    const accuracy = checks > 0 ? Math.round(((checks - wrong) / checks) * 100) : null;
    return { id: s.id, name: s.name, accuracy, hints: h, reinforce: allDone && ((accuracy ?? 100) < 75 || h >= 3) };
  });
  const noHints = GRADED.every((id) => isDone(p, id)) && hints === 0;
  const pre = phaseLevels(p.diag?.pre);
  const post = phaseLevels(p.diag?.post);
  const rows: DiagRow[] = (Object.keys(SKILL_NAMES) as SkillId[])
    .filter((k) => pre[k] || post[k])
    .map((k) => ({ skill: k, name: SKILL_NAMES[k], pre: pre[k] ?? null, post: post[k] ?? null, change: changeText(pre[k] ?? null, post[k] ?? null) }));
  const firstCount = (ph: 'pre' | 'post') => TASK_KINDS.filter((k) => p.diag?.[ph]?.[k]?.firstCorrect).length;
  const complete = doneCount === GRADED.length && isDone(p, 's6_post') && isDone(p, 's1_diag');
  const incorrectAnswers = GRADED.reduce((a, id) => a + (p.items[id]?.wrong ?? 0), 0);
  const activitiesRetried = GRADED.filter((id) => (p.items[id]?.wrong ?? 0) > 0).length;
  const improved = rows.filter((r) => r.change.startsWith('Avanzó')).map((r) => r.name);
  const kept = rows.filter((r) => r.change === 'Se mantuvo').map((r) => r.name);
  const toReview = rows.filter((r) => r.change === 'Conviene repasar' || (r.post === 'apoyo')).map((r) => r.name);
  const breakdown = {
    diagnosticPre: { done: phaseDone(p, 'pre'), firstCorrect: firstCount('pre'), total: TASK_KINDS.length },
    firstAttemptPractice: { clean, done: closed.length },
    incorrectAnswers, activitiesRetried, hintsUsed: hints,
    finalVerification: { done: phaseDone(p, 'post'), firstCorrect: firstCount('post'), total: TASK_KINDS.length },
    improved, kept, toReview,
  };
  const medals = [
    { id: 'm1', name: 'Lector de niveles', earned: stationComplete(p, 0), why: 'Completaste la Base Sinú: diagnóstico, comparación, lectura de la regla y orden cronológico.' },
    { id: 'm2', name: 'Cartógrafo de coordenadas', earned: stationComplete(p, 1), why: 'Construiste la gráfica de siete puntos con ejes y unidades correctos.' },
    { id: 'm3', name: 'Analista de variaciones', earned: stationComplete(p, 2), why: 'Calculaste variaciones, extremos y tasas medias.' },
    { id: 'm4', name: 'Hidrólogo experimental', earned: stationComplete(p, 3), why: 'Transformaste la gráfica y comprobaste tus predicciones.' },
    { id: 'm5', name: 'Calibrador del núcleo', earned: stationComplete(p, 4), why: 'Resolviste los cinco desafíos de calibración.' },
    { id: 'm6', name: 'Argumentador científico', earned: isDone(p, 's6_claim') && isDone(p, 's6_explain'), why: 'Refutaste una conclusión y redactaste tu explicación con evidencias.' },
    { id: 'm7', name: 'Precisión de calibración', earned: challengeDone === 5 && challengeFirstTry === 5, why: 'Los cinco desafíos salieron bien al primer intento.' },
    { id: 'm8', name: 'Autonomía', earned: noHints, why: 'Completaste todo sin usar pistas.' },
  ];
  const status = complete ? 'Expedición completa' : doneCount > 0 ? 'Expedición en curso' : 'Aprendiz de campo';
  const statusNote = (DEBUG ? 'MODO DESARROLLADOR: resultados sin validez académica. ' : p.studiedBeforeDiag ? 'Se consultaron materiales antes del diagnóstico: no representa conocimientos previos independientes. ' : '') + (complete
    ? 'Estos indicadores describen lo que hiciste en esta sesión. No miden velocidad de conducción y no son una evaluación definitiva de tus capacidades.'
    : 'Los indicadores se completan cuando termines las actividades y la verificación final.');
  return {
    doneCount, total: GRADED.length, complete, firstTry: { clean, done: closed.length }, challengeFirstTry, challengeDone, retries, hints,
    diag: { preDone: phaseDone(p, 'pre'), postDone: phaseDone(p, 'post'), preFirst: firstCount('pre'), postFirst: firstCount('post'), rows },
    skills, breakdown, reinforce: reinforcements(p), medals, status, statusNote,
  };
}
export { LEVEL_LABEL, skillLevels };

/** Diario científico: entradas que se desbloquean según el progreso. */
const OFF = computeStats(OFFICIAL_CM);
export const JOURNAL: { id: string; item: string; title: string; text: string }[] = [
  { id: 'j0', item: 's1_diag', title: 'Punto de partida', text: 'El diagnóstico inicial no tiene nota: sirve para que SINU-01 sepa en qué habilidades ofrecerte más ejemplos y en cuáles ir más rápido.' },
  { id: 'j1', item: 's1_sensor', title: 'Comparar niveles', text: 'Para saber si el agua aumentó o disminuyó se comparan dos registros: si el segundo es mayor hubo aumento; si es menor, disminución.' },
  { id: 'j2', item: 's1_records', title: 'Orden cronológico', text: 'Los datos de una gráfica de líneas se ordenan en el tiempo: lunes, martes, miércoles… La posición horizontal siempre representa el día.' },
  { id: 'j3', item: 's2_axes', title: 'Ejes y unidades', text: 'Eje horizontal: días de la semana. Eje vertical: nivel del agua en metros (m). Cada punto es un par (día, nivel).' },
  { id: 'j4', item: 's2_points', title: 'Gráfica de líneas', text: 'Al unir con segmentos los puntos consecutivos se ve la variación entre cada par de días. No se agregan valores intermedios que no se midieron.' },
  { id: 'j5', item: 's3_scan', title: 'Variación', text: 'Variación = valor final − valor inicial. Positiva: aumento. Negativa: disminución. Cero: sin variación.' },
  { id: 'j6', item: 's3_extremes', title: 'Extremos', text: `Mayor incremento: ${DAYS[OFF.maxIncIdx!].toLowerCase()} a ${DAYS[OFF.maxIncIdx! + 1].toLowerCase()} (${fmtVar(OFF.maxIncVal)}). Mayor disminución: ${DAYS[OFF.maxDecIdx!].toLowerCase()} a ${DAYS[OFF.maxDecIdx! + 1].toLowerCase()} (${fmtVar(OFF.maxDecVal)}). Máximo ${fmtM(OFF.max)} (${DAYS[OFF.maxIdx[0]].toLowerCase()}); mínimo ${fmtM(OFF.min)} (${DAYS[OFF.minIdx[0]].toLowerCase()}).` },
  { id: 'j7', item: 's3_rate', title: 'Tasa media de variación', text: 'Tasa media = variación del nivel / tiempo transcurrido. Se mide en metros por día y no es lo mismo que el cambio total.' },
  { id: 'j8', item: 's4_e5', title: 'Experimentos', text: 'Un cambio neto de 0 m no significa que no hubo variaciones: pueden compensarse aumentos y disminuciones. (Simulación matemática, no un modelo físico del río.)' },
  { id: 'j9', item: 's5_c5', title: 'Rango', text: `Rango = máximo − mínimo = ${fmtM(OFF.max)} − ${fmtM(OFF.min)} = ${fmtM(OFF.range)}. Indica qué tan dispersos están los niveles en la semana.` },
  { id: 'j10', item: 's6_claim', title: 'Argumentar con datos', text: claimRefutation() },
];

/* ---------------------------- Pantallas superpuestas (diario, mapa, ajustes…) ---------------------------- */
const screenStack: string[] = [];
export function openScreen(name: string) {
  const s = getState();
  if (s.screen) screenStack.push(s.screen);
  else if (s.mode === 'walking' || s.mode === 'driving') setState({ prevMode: s.mode, mode: 'interacting' });
  setState({ screen: name });
}
export function closeScreen() {
  const s = getState();
  const back = screenStack.pop();
  if (back) {
    setState({ screen: back });
    return;
  }
  setState({ screen: null });
  if (s.mode === 'interacting' && !s.panel) setState({ mode: s.prevMode ?? 'walking', prevMode: null });
}
export function clearScreens() {
  screenStack.length = 0;
}

/* ---------------------------- Guardado robusto ---------------------------- */
// El guardado normal está retrasado 250 ms: se fuerza al ocultar/cerrar/recargar la página para no perder progreso.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  const flush = () => {
    window.clearTimeout(saveTimer);
    saveNow();
  };
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
  document.addEventListener?.('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
}
