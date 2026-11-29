/**
 * Sistema de narración de SINU-01.
 * - Voz: Web Speech API (SpeechSynthesis) con selección de voz en español latinoamericano.
 *   No usa servicios de pago ni credenciales. Si no hay voz instalada, funciona solo con subtítulos temporizados.
 * - Cola con prioridades, temas (cancela narraciones obsoletas), antirrepetición, omitir y repetir.
 * - Los subtítulos avanzan con los eventos `boundary` de la síntesis (si existen) o con un reloj estimado.
 */
export type Priority = 0 | 1 | 2 | 3; // 0 recordatorio · 1 normal · 2 retroalimentación · 3 crítico (introducción/errores)

export interface SayOpts {
  /** clave de antirrepetición (por defecto, el propio texto) */
  key?: string;
  /** milisegundos durante los cuales no se repite la misma clave (por defecto 25 s) */
  cooldown?: number;
  priority?: Priority;
  /** una narración nueva del mismo tema reemplaza a las anteriores (actual y en cola) */
  topic?: string;
  speaker?: string;
  /** ignora la antirrepetición (botón «repetir») */
  force?: boolean;
  /** no puede ser interrumpida por mensajes de prioridad superior (p. ej. cinemática) */
  sticky?: boolean;
  /** se puede reproducir con «Repetir instrucción» */
  repeatable?: boolean;
}

interface Msg extends Required<Pick<SayOpts, 'priority' | 'speaker'>> {
  id: number;
  text: string;
  key: string;
  topic: string;
  sticky: boolean;
  repeatable: boolean;
  resolve: () => void;
}

export interface VoiceSnapshot {
  speaker: string;
  text: string;
  shown: number; // caracteres visibles (subtítulo sincronizado)
  active: boolean;
  queued: number;
  speaking: boolean; // hay sonido de voz en este momento
  supported: boolean; // el dispositivo dispone de síntesis de voz en español
  voiceName: string | null;
  enabled: boolean;
  volume: number;
  subtitles: boolean;
  id: number;
}

export const voiceConfig = {
  /** caracteres por segundo de lectura estimada cuando no hay voz */
  cps: 15,
  minHoldMs: 1400,
  tailMs: 700,
  maxQueue: 5,
  defaultCooldown: 25000,
  startWatchdogMs: 2600,
};

let snap: VoiceSnapshot = {
  speaker: 'SINU-01', text: '', shown: 0, active: false, queued: 0, speaking: false, supported: false,
  voiceName: null, enabled: true, volume: 0.9, subtitles: true, id: 0,
};
const ls = new Set<() => void>();
const emit = (p: Partial<VoiceSnapshot>) => {
  snap = { ...snap, ...p };
  ls.forEach((l) => l());
};
export const voiceSubscribe = (l: () => void) => (ls.add(l), () => ls.delete(l));
export const getVoiceSnapshot = () => snap;

/* ------------------------------ Selección de voz ------------------------------ */
const REGION_SCORE: [RegExp, number][] = [
  [/^es[-_]co/i, 12], [/^es[-_]419/i, 11], [/^es[-_]mx/i, 10], [/^es[-_]us/i, 9], [/^es[-_](ve|pe|cl|ar|ec|uy|py|bo|cr|pa|gt|hn|ni|sv|do|pr|cu)/i, 7],
  [/^es[-_]es/i, 4], [/^es/i, 3],
];
const NAME_HINT = /paulina|sabina|dalia|salome|salomé|valentina|camila|helena|elena|laura|luciana|marisol|lupe|sofia|sofía|maria|maría|google espa|natural|monica|mónica|female|mujer/i;
const NAME_AVOID = /\b(jorge|diego|juan|carlos|raul|raúl|pablo|male|hombre)\b/i;

export function pickVoice(voices: { name: string; lang: string; localService?: boolean }[], online = true) {
  let best: (typeof voices)[number] | null = null;
  let bs = -1e9;
  for (const v of voices) {
    if (!/^es/i.test(v.lang)) continue;
    let s = REGION_SCORE.find(([r]) => r.test(v.lang))?.[1] ?? 2;
    if (NAME_HINT.test(v.name)) s += 3;
    if (NAME_AVOID.test(v.name)) s -= 3;
    if (/natural|neural/i.test(v.name)) s += online ? 2 : -6;
    if (v.localService) s += online ? 0.5 : 4;
    else if (!online) s -= 8;
    if (s > bs) {
      bs = s;
      best = v;
    }
  }
  return best;
}

/* ------------------------------ Motor ------------------------------ */
const synth: SpeechSynthesis | null = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
let chosen: SpeechSynthesisVoice | null = null;
function refreshVoices() {
  if (!synth) return;
  try {
    const vs = synth.getVoices();
    chosen = pickVoice(vs, typeof navigator !== 'undefined' ? navigator.onLine !== false : true) as SpeechSynthesisVoice | null;
    emit({ supported: !!chosen, voiceName: chosen?.name ?? null });
  } catch {
    emit({ supported: false });
  }
}
if (synth) {
  refreshVoices();
  try {
    synth.addEventListener?.('voiceschanged', refreshVoices);
  } catch {
    /* noop */
  }
}

let seq = 0;
let current: (Msg & { t0: number; timer: number | undefined; boundary: boolean; done: boolean; chunks: string[]; offset: number }) | null = null;
const queue: Msg[] = [];
const lastSpoken = new Map<string, number>();
let lastRepeatable: Msg | null = null;
let tick: ReturnType<typeof setInterval> | null = null;

const clock = () => Date.now();

function splitChunks(text: string): string[] {
  const parts = text.match(/[^.!?¡¿:;]+[.!?:;]?\s*/g) ?? [text];
  const out: string[] = [];
  let buf = '';
  for (const p of parts) {
    if ((buf + p).length > 150 && buf) {
      out.push(buf);
      buf = p;
    } else buf += p;
  }
  if (buf) out.push(buf);
  return out;
}

function estimate(text: string) {
  return Math.max(voiceConfig.minHoldMs, (text.length / voiceConfig.cps) * 1000) + voiceConfig.tailMs;
}

const canSpeak = () => !!synth && !!chosen && snap.enabled && snap.volume > 0.01;

function finishCurrent(cancelSpeech: boolean) {
  const c = current;
  if (!c || c.done) return;
  c.done = true;
  if (c.timer) clearTimeout(c.timer);
  if (cancelSpeech && synth) {
    try {
      synth.cancel();
    } catch {
      /* noop */
    }
  }
  current = null;
  emit({ active: false, speaking: false, text: '', shown: 0, queued: queue.length });
  c.resolve();
  next();
}

function speakChunks(c: NonNullable<typeof current>) {
  let i = 0;
  c.offset = 0;
  const speakNext = () => {
    if (!current || current !== c || c.done) return;
    if (i >= c.chunks.length) {
      c.boundary = c.boundary && true;
      c.timer = window.setTimeout(() => finishCurrent(false), 350);
      return;
    }
    const chunk = c.chunks[i++];
    const u = new SpeechSynthesisUtterance(chunk);
    u.voice = chosen;
    u.lang = chosen?.lang ?? 'es-419';
    u.volume = snap.volume;
    u.rate = 1.02;
    u.pitch = 1.14; // timbre algo más juvenil
    const base = c.offset;
    let started = false;
    const wd = window.setTimeout(() => {
      if (!started && current === c) {
        // la síntesis no arranca (sin voz funcional o bloqueada): continuar solo con subtítulos
        try { synth!.cancel(); } catch { /* noop */ }
        c.boundary = false;
        c.timer = window.setTimeout(() => finishCurrent(false), Math.max(300, estimate(c.text) - (clock() - c.t0)));
        emit({ speaking: false });
      }
    }, voiceConfig.startWatchdogMs);
    u.onstart = () => {
      started = true;
      window.clearTimeout(wd);
      emit({ speaking: true });
    };
    u.onboundary = (e) => {
      c.boundary = true;
      const end = base + (e.charIndex ?? 0) + (e.charLength || 4);
      if (current === c) emit({ shown: Math.min(c.text.length, Math.max(snap.shown, end)) });
    };
    u.onend = () => {
      window.clearTimeout(wd);
      c.offset = base + chunk.length;
      if (current === c) emit({ shown: Math.min(c.text.length, c.offset) });
      speakNext();
    };
    u.onerror = () => {
      window.clearTimeout(wd);
      if (current !== c || c.done) return;
      c.boundary = false;
      c.timer = window.setTimeout(() => finishCurrent(false), Math.max(300, estimate(c.text) - (clock() - c.t0)));
      emit({ speaking: false });
    };
    try {
      synth!.speak(u);
    } catch {
      u.onerror?.({} as SpeechSynthesisErrorEvent);
    }
  };
  speakNext();
}

function startTick() {
  if (tick) return;
  tick = setInterval(() => {
    const c = current;
    if (!c) {
      if (tick) clearInterval(tick);
      tick = null;
      return;
    }
    if (!c.boundary) {
      const el = clock() - c.t0;
      const n = Math.min(c.text.length, Math.floor((el / 1000) * voiceConfig.cps));
      if (n > snap.shown) emit({ shown: n });
    }
  }, 60);
}

function next() {
  if (current || !queue.length) return;
  queue.sort((a, b) => b.priority - a.priority || a.id - b.id);
  const m = queue.shift()!;
  const c = Object.assign(m, { t0: clock(), timer: undefined as number | undefined, boundary: false, done: false, chunks: splitChunks(m.text), offset: 0 });
  current = c;
  lastSpoken.set(m.key, clock());
  if (m.repeatable) lastRepeatable = m;
  emit({ speaker: m.speaker, text: m.text, shown: 0, active: true, queued: queue.length, speaking: false, id: m.id });
  if (canSpeak() && !isUnavailable) {
    if (synth!.speaking || synth!.pending) {
      try { synth!.cancel(); } catch { /* noop */ }
    }
    speakChunks(c);
  } else c.timer = window.setTimeout(() => finishCurrent(false), estimate(m.text));
  startTick();
}
let isUnavailable = false;
let minimal = false;

/* ------------------------------ API pública ------------------------------ */
export const voice = {
  /** Encola una narración. La promesa se resuelve al terminar, omitirse o descartarse. */
  say(text: string, o: SayOpts = {}): Promise<void> {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return Promise.resolve();
    const key = o.key ?? clean;
    const priority = o.priority ?? 1;
    // V5 · narración mínima: solo instrucciones esenciales (prioridad 3) y retroalimentación/pistas; el resto queda en la pantalla
    if (minimal && !o.force && priority < 3 && o.topic !== 'feedback' && o.topic !== 'hint' && o.topic !== 'gate') return Promise.resolve();
    const now = clock();
    if (!o.force) {
      const t = lastSpoken.get(key);
      if (t !== undefined && now - t < (o.cooldown ?? voiceConfig.defaultCooldown)) return Promise.resolve();
      if (current?.key === key || queue.some((q) => q.key === key)) return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const m: Msg = {
        id: ++seq, text: clean, key, priority, topic: o.topic ?? '', speaker: o.speaker ?? 'SINU-01',
        sticky: !!o.sticky, repeatable: o.repeatable ?? priority >= 1, resolve,
      };
      // temas: lo nuevo reemplaza a lo obsoleto
      if (m.topic) {
        for (let i = queue.length - 1; i >= 0; i--) if (queue[i].topic === m.topic) queue.splice(i, 1)[0].resolve();
        if (current && current.topic === m.topic && !current.sticky) finishCurrent(true);
      }
      // las de prioridad menor que la entrante y que esperan se descartan por obsoletas si hay saturación
      queue.push(m);
      while (queue.length > voiceConfig.maxQueue) {
        let wi = 0;
        queue.forEach((q, i) => {
          if (q.priority < queue[wi].priority || (q.priority === queue[wi].priority && q.id < queue[wi].id)) wi = i;
        });
        queue.splice(wi, 1)[0].resolve();
      }
      // interrupción por prioridad
      if (current && !current.sticky && priority > current.priority) {
        // descarta recordatorios de menor prioridad que quedaron en cola
        for (let i = queue.length - 1; i >= 0; i--) if (queue[i].priority < priority && queue[i] !== m) queue.splice(i, 1)[0].resolve();
        finishCurrent(true);
      } else emit({ queued: queue.length });
      next();
    });
  },
  /** Omite la narración actual y pasa a la siguiente. */
  skip() {
    finishCurrent(true);
  },
  /** Omite todo: actual y cola. */
  clear(keepSticky = false) {
    queue.splice(0).forEach((q) => q.resolve());
    if (current && !(keepSticky && current.sticky)) finishCurrent(true);
    emit({ queued: queue.length });
  },
  /** Vuelve a decir la última instrucción repetible (botón «repetir»). */
  repeat(): Promise<void> {
    const m = lastRepeatable;
    if (!m) return Promise.resolve();
    return voice.say(m.text, { key: m.key, priority: 2, topic: 'repeat', speaker: m.speaker, force: true, repeatable: true });
  },
  configure(p: { enabled?: boolean; volume?: number; subtitles?: boolean; minimal?: boolean }) {
    if (p.minimal !== undefined) minimal = p.minimal;
    const wasOn = snap.enabled;
    const patch: Partial<VoiceSnapshot> = {};
    if (p.enabled !== undefined) patch.enabled = p.enabled;
    if (p.volume !== undefined) patch.volume = Math.min(1, Math.max(0, p.volume));
    if (p.subtitles !== undefined) patch.subtitles = p.subtitles;
    emit(patch);
    if (wasOn && p.enabled === false && synth) {
      try { synth.cancel(); } catch { /* noop */ }
      if (current) {
        // continúa como subtítulo temporizado
        const c = current;
        c.boundary = false;
        if (c.timer) clearTimeout(c.timer);
        c.timer = window.setTimeout(() => finishCurrent(false), Math.max(300, estimate(c.text) - (clock() - c.t0)));
        emit({ speaking: false });
      }
    }
  },
  /** Primer gesto del usuario: algunos navegadores solo permiten voz tras una interacción. */
  unlock() {
    refreshVoices();
    if (!synth) return;
    try {
      synth.resume();
    } catch {
      /* noop */
    }
  },
  /** Para pruebas automáticas. */
  _reset() {
    queue.splice(0).forEach((q) => q.resolve());
    if (current) finishCurrent(false);
    lastSpoken.clear();
    lastRepeatable = null;
  },
  _forceUnavailable(v: boolean) {
    isUnavailable = v;
  },
  get supported() {
    return snap.supported;
  },
  get busy() {
    return !!current || queue.length > 0;
  },
};
