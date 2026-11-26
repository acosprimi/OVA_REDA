import { useSyncExternalStore } from 'react';
import { officialLevels } from '../data/riverData';

export type Mode = 'menu' | 'loading' | 'driving' | 'walking' | 'interacting' | 'paused' | 'results';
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
}

export interface ItemStat {
  checks: number;
  wrong: number;
  hints: number;
  done: boolean;
}

export interface Progress {
  version: 1;
  started: boolean;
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
};

export const freshProgress = (): Progress => ({
  version: 1,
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
  tutorialStep: number;
}

const KEY = 'sinuquest.v1';
const SKEY = 'sinuquest.settings.v1';

function load<T>(key: string): T | null {
  try {
    const r = localStorage.getItem(key);
    return r ? (JSON.parse(r) as T) : null;
  } catch {
    return null;
  }
}

const savedProgress = load<Progress>(KEY);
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
  progress: savedProgress && savedProgress.version === 1 ? { ...freshProgress(), ...savedProgress } : freshProgress(),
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
  listeners.forEach((l) => l());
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
export function resetProgress() {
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
export function say(text: string) {
  setState({ message: { id: ++msgId, text } });
}
export function clearMessage() {
  setState({ message: null });
}

/* ---------------------------- Interfaz de modo ---------------------------- */
export function openPanel(id: string) {
  const s = getState();
  if (s.screen === 'hub') {
    setState({ panel: id });
    return;
  }
  setState({ panel: id, prevMode: s.mode === 'interacting' || s.mode === 'results' ? s.prevMode : s.mode, mode: id === 's6_report' ? 'results' : 'interacting' });
}
export function closePanel() {
  const s = getState();
  if (!s.panel) return;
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
}
export const isDone = (p: Progress, id: string) => !!p.items[id]?.done;

export const STATION_ITEMS: string[][] = [
  ['s1_sensor', 's1_ruler', 's1_records', 's1_terminal'],
  ['s2_axes', 's2_points'],
  ['s3_scan', 's3_extremes', 's3_rate'],
  ['s4_e1', 's4_e2', 's4_e3', 's4_e4', 's4_e5'],
  ['s5_c1', 's5_c2', 's5_c3', 's5_c4', 's5_c5'],
  ['s6_claim', 's6_report'],
];
export const stationComplete = (p: Progress, k: number) => STATION_ITEMS[k].every((id) => isDone(p, id));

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

export function itemScore(it: ItemStat | undefined): number {
  if (!it || !it.done) return 0;
  return it.checks > 0 ? Math.max(0, (it.checks - it.wrong) / it.checks) : 1;
}

export interface Report {
  doneCount: number;
  total: number;
  performance: number; // 0-100, calculado a partir de la exactitud real de cada comprobación
  challengeFirstTry: number;
  challengeDone: number;
  retries: number;
  hints: number;
  skills: { id: string; name: string; accuracy: number | null; hints: number; reinforce: boolean }[];
  medals: { id: string; name: string; earned: boolean; why: string }[];
  rank: string;
  rankNote: string;
}

export function computeReport(p: Progress): Report {
  const doneCount = GRADED.filter((id) => isDone(p, id)).length;
  const performance = Math.round((GRADED.reduce((a, id) => a + itemScore(p.items[id]), 0) / GRADED.length) * 100);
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
  const medals = [
    { id: 'm1', name: 'Lector de niveles', earned: stationComplete(p, 0), why: 'Completaste la Base Sinú: comparación, lectura de la regla y orden cronológico.' },
    { id: 'm2', name: 'Cartógrafo de coordenadas', earned: stationComplete(p, 1), why: 'Construiste la gráfica de siete puntos con ejes y unidades correctos.' },
    { id: 'm3', name: 'Analista de variaciones', earned: stationComplete(p, 2), why: 'Calculaste variaciones, extremos y tasas medias.' },
    { id: 'm4', name: 'Hidrólogo experimental', earned: stationComplete(p, 3), why: 'Transformaste la gráfica y comprobaste tus predicciones.' },
    { id: 'm5', name: 'Calibrador del núcleo', earned: stationComplete(p, 4), why: 'Resolviste los cinco desafíos de calibración.' },
    { id: 'm6', name: 'Argumentador científico', earned: isDone(p, 's6_claim'), why: 'Refutaste una conclusión con evidencia de los datos.' },
    { id: 'm7', name: 'Precisión de calibración', earned: challengeDone === 5 && challengeFirstTry === 5, why: 'Los cinco desafíos salieron bien al primer intento.' },
    { id: 'm8', name: 'Autonomía', earned: noHints, why: 'Completaste todo sin usar pistas.' },
  ];
  let rank = 'Aprendiz de campo';
  if (doneCount === GRADED.length) {
    rank = performance >= 90 ? 'Analista experto del Sinú' : performance >= 70 ? 'Analista de datos' : performance >= 50 ? 'Explorador de datos' : 'Explorador en formación';
  } else if (doneCount > 0) rank = 'Expedición en curso';
  const rankNote =
    doneCount === GRADED.length
      ? 'El rango se calcula con la exactitud de tus comprobaciones; no considera tiempo ni velocidad de conducción.'
      : 'El rango final se asigna cuando completes todas las actividades.';
  return { doneCount, total: GRADED.length, performance, challengeFirstTry, challengeDone, retries, hints, skills, medals, rank, rankNote };
}

/** Diario científico: entradas que se desbloquean según el progreso. */
export const JOURNAL: { id: string; item: string; title: string; text: string }[] = [
  { id: 'j1', item: 's1_sensor', title: 'Comparar niveles', text: 'Para saber si el agua aumentó o disminuyó se comparan dos registros: si el segundo es mayor hubo aumento; si es menor, disminución.' },
  { id: 'j2', item: 's1_records', title: 'Orden cronológico', text: 'Los datos de una gráfica de líneas se ordenan en el tiempo: lunes, martes, miércoles… La posición horizontal siempre representa el día.' },
  { id: 'j3', item: 's2_axes', title: 'Ejes y unidades', text: 'Eje horizontal: días de la semana. Eje vertical: nivel del agua en metros (m). Cada punto es un par (día, nivel).' },
  { id: 'j4', item: 's2_points', title: 'Gráfica de líneas', text: 'Al unir con segmentos los puntos consecutivos se ve la variación entre cada par de días. No se agregan valores intermedios que no se midieron.' },
  { id: 'j5', item: 's3_scan', title: 'Variación', text: 'Variación = valor final − valor inicial. Positiva: aumento. Negativa: disminución. Cero: sin variación.' },
  { id: 'j6', item: 's3_extremes', title: 'Extremos', text: 'Mayor incremento: jueves a viernes (+0,6 m). Mayor disminución: sábado a domingo (−0,5 m). Máximo 3,6 m (viernes); mínimo 2,4 m (lunes).' },
  { id: 'j7', item: 's3_rate', title: 'Tasa media de variación', text: 'Tasa media = variación del nivel / tiempo transcurrido. Se mide en metros por día y no es lo mismo que el cambio total.' },
  { id: 'j8', item: 's4_e5', title: 'Experimentos', text: 'Un cambio neto de 0 m no significa que no hubo variaciones: pueden compensarse aumentos y disminuciones. (Simulación matemática, no un modelo físico del río.)' },
  { id: 'j9', item: 's5_c5', title: 'Rango', text: 'Rango = máximo − mínimo = 3,6 m − 2,4 m = 1,2 m. Indica qué tan dispersos están los niveles en la semana.' },
  { id: 'j10', item: 's6_claim', title: 'Argumentar con datos', text: 'Domingo > lunes solo prueba un aumento neto de 0,3 m. Hubo tres intervalos de disminución, así que la tendencia no fue creciente toda la semana.' },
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
