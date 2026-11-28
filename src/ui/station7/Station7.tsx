/**
 * V4 · Estación 7 · Centro de modelación matemática (disponible tras el recorrido principal).
 *
 * Cinco desafíos progresivos (constante → lineal → por tramos → cuadrática → modelación crítica),
 * cada uno con el ciclo Predecir → Observar → Explicar → Aplicar: la predicción se registra ANTES
 * de mostrar el resultado y puede ser incorrecta; la contrastación llega con la experimentación.
 *
 * Los reguladores (deslizadores + ruedas 3D) responden a las decisiones matemáticas: riel, gráfica,
 * tabla y fórmula se actualizan conjuntamente. La geometría del riel no se modifica mientras la
 * vagoneta corre. El progreso es FORMATIVO e independiente: no altera el diagnóstico inicial/final.
 * Funciona igual en el modo accesible 2D (sin escena 3D, con la misma matemática y los mismos retos).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { DAYS, fmtM, OFFICIAL_CM } from '../../data/riverData';
import {
  L2_DEFAULT, L4_DEFAULT, RANGES, RIVER_M, S7_LEVELS, compareModel, paramsMatch, referenceFits,
  type Challenge, type LevelDef,
} from '../../data/modeling';
import {
  describeFn, evalFn, extremaOnDomain, fitLinear, fitQuadratic, fmtNum, fnConst, fnLin, fnQuad, meanRateFn, roundDisplay, slopeAt, vertex, type FnParams,
} from '../../data/functions';
import { adaptNudge } from '../../core/tutor';
import { closePanel, getState, patchProgress, say, useStore } from '../../core/state';
import { audio } from '../../audio/audio';
import { isTouchDevice } from '../../core/config';
import { Btn, Choice, Feedback, Icon, NumInput } from '../components';
import { TutorHelp } from '../TutorHelp';
import { FormulaCard, ModelGraph, ModelTable } from './ModelGraph';
import { Station7Scene } from '../../world/station7Scene';

/* ------------------------------ progreso persistente (independiente) ------------------------------ */
const emptyL = () => ({ done: [] as string[], attempts: 0, log: [] as { id: string; t: number; phase: string; text?: string }[] });
function s7Patch(levelId: string, fn: (cur: { done: string[]; attempts: number; log: { id: string; t: number; phase: string; text?: string }[] }) => { done: string[]; attempts: number; log: { id: string; t: number; phase: string; text?: string }[] }) {
  patchProgress((p) => {
    const cur = p.s7.levels[levelId] ?? emptyL();
    return { s7: { ...p.s7, levels: { ...p.s7.levels, [levelId]: fn(cur) } } };
  });
}

/* ------------------------------ tarjeta de desafío (ciclo pedagógico) ------------------------------ */
function ChallengeCard({ ch, levelId, locked, onObserve, fails }: {
  ch: Challenge; levelId: string; locked: boolean; onObserve: () => void; fails: number;
}) {
  const prog = useStore((s) => s.progress);
  const cur = prog.s7.levels[levelId] ?? emptyL();
  const done = cur.done.includes(ch.id);
  const [phase, setPhase] = useState<0 | 1 | 2 | 3 | 4>(done ? 4 : 0);
  const [choice, setChoice] = useState<number | null>(null);
  const [num, setNum] = useState('');
  const [predChoice, setPredChoice] = useState<number | null>(null);
  const [predNum, setPredNum] = useState<number | null>(null);
  const [expl, setExpl] = useState('');
  const [applyChoice, setApplyChoice] = useState<number | null>(null);
  const [applyNum, setApplyNum] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: '' });
  const log = (ph: string, text?: string) => s7Patch(levelId, (c) => ({ ...c, log: [...c.log, { id: ch.id, t: Date.now(), phase: ph, text }] }));
  const finish = () => {
    setPhase(4);
    s7Patch(levelId, (c) => ({ ...c, done: c.done.includes(ch.id) ? c.done : [...c.done, ch.id] }));
    audio.sfx('medal');
    say(`Desafío «${ch.title}» completado. Guardé tu proceso como evidencia formativa; no afecta tu evaluación principal.`, { topic: 's7', priority: 2, key: 's7-done-' + ch.id, cooldown: 30000 });
  };
  const registerPred = () => {
    if (ch.predict.kind === 'choice' && choice === null) return;
    if (ch.predict.kind === 'number') {
      const v = parseFloat(num.replace(',', '.'));
      if (Number.isNaN(v)) return;
      setPredNum(v);
    } else setPredChoice(choice);
    log('predice', ch.predict.kind === 'number' ? num : ch.predict.options?.[choice ?? 0]);
    setMsg({ ok: null, text: 'Predicción registrada. Todavía no te digo si aciertas: ponla a prueba observando.' });
    setPhase(1);
  };
  const observe = () => {
    onObserve();
    log('observa');
    const pc = ch.predict.kind === 'choice' ? predChoice : predNum;
    let comp = '';
    if (ch.predict.kind === 'choice' && ch.predict.correct !== undefined) comp = pc === ch.predict.correct ? ' Tu predicción coincidió con lo observado.' : ` Tu predicción («${ch.predict.options?.[pc ?? 0]}») no coincidió, y contrastarla es justo lo que enseña.`;
    if (ch.predict.kind === 'number' && ch.predict.answer !== undefined && predNum !== null) comp = Math.abs(predNum - ch.predict.answer) <= (ch.predict.tol ?? 0.01) ? ' Tu predicción coincidió con lo observado.' : ` Predijiste ${fmtNum(predNum, 2)}${ch.predict.unit === 'm' ? ' m' : ''} y se observó ${fmtNum(ch.predict.answer, 2)}${ch.predict.unit === 'm' ? ' m' : ''}: contrastar el error también enseña.`;
    setMsg({ ok: null, text: ch.feedback + comp });
    setPhase(2);
  };
  const saveExplain = () => {
    log('explica', expl);
    setPhase(ch.apply ? 3 : 4);
    if (!ch.apply) finish();
    else setMsg({ ok: null, text: 'Explicación guardada (no se califica automáticamente). Ahora la tarea de aplicación.' });
  };
  const checkApply = () => {
    const a = ch.apply!;
    let ok = false;
    if (a.kind === 'choice') ok = applyChoice === a.correct;
    else {
      const v = parseFloat(applyNum.replace(',', '.'));
      ok = !Number.isNaN(v) && a.answer !== undefined && Math.abs(v - a.answer) <= (a.tol ?? 0.01);
    }
    if (ok) {
      log('aplica');
      setMsg({ ok: true, text: 'Aplicación correcta: transferiste la idea a una situación nueva.' });
      finish();
    } else {
      s7Patch(levelId, (c) => ({ ...c, attempts: c.attempts + 1 }));
      audio.sfx('err');
      const kind = a.kind === 'number' ? (String(a.answer).startsWith('-') ? 'signo' : 'division') : 'prediccion';
      setMsg({ ok: false, text: `Todavía no. ${adaptNudge(kind as 'signo' | 'division' | 'prediccion')}` });
    }
  };
  if (locked) return null;
  return (
    <section className={`rounded-xl border-2 p-3 space-y-2 ${done ? 'border-[#7ee08a]/60 bg-[#1d4a2a]/25' : 'border-[#E8B763]/60 bg-black/20'}`}>
      <h4 className="font-bold flex items-center gap-2">{done && <Icon name="check" size={16} />} {ch.title} {done && <span className="text-xs font-normal text-[#7ee08a]">completado</span>}</h4>
      {done ? (
        <p className="text-sm text-[#F3EEE0]/85">{ch.feedback}</p>
      ) : (
        <>
          {phase === 0 && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wide text-[#50C8C3] font-black">1 · Predecir</p>
              <p className="text-sm font-semibold">{ch.predict.q}</p>
              {ch.predict.kind === 'choice'
                ? <Choice value={choice} onChange={setChoice} options={(ch.predict.options ?? []).map((o, i) => ({ v: i, label: o }))} />
                : <NumInput label={`Tu predicción${ch.predict.unit ? ` (${ch.predict.unit})` : ''}`} value={num} onChange={setNum} unit={ch.predict.unit ?? ''} />}
              <Btn kind="primary" disabled={ch.predict.kind === 'choice' ? choice === null : !num.trim()} onClick={registerPred}>Registrar predicción (sin revelar)</Btn>
              <p className="text-xs text-[#F3EEE0]/70">Equivocarse está permitido: la predicción se guarda y luego la contrastas con el experimento.</p>
            </div>
          )}
          {phase === 1 && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wide text-[#50C8C3] font-black">2 · Observar</p>
              <p className="text-sm">{ch.observe}</p>
              <div className="flex gap-2 flex-wrap">
                <Btn kind="primary" onClick={observe}><Icon name="play" size={16} /> Ejecutar y contrastar</Btn>
              </div>
            </div>
          )}
          {phase === 2 && (
            <div className="space-y-2">
              <Feedback ok={null} text={msg.text} />
              {ch.explain ? (
                <>
                  <p className="text-xs uppercase tracking-wide text-[#50C8C3] font-black">3 · Explicar</p>
                  <label className="block text-sm">
                    {ch.explain}
                    <textarea value={expl} onChange={(e) => setExpl(e.target.value)} rows={3} className="mt-1 w-full rounded-lg bg-[#071b1d] border-2 border-white/25 focus:border-[#E8B763] p-2 text-sm outline-none" />
                  </label>
                  <Btn kind="primary" disabled={expl.trim().length < 10} onClick={saveExplain}>Guardar explicación y seguir</Btn>
                  <p className="text-xs text-[#F3EEE0]/70">Tu explicación se guarda como evidencia; nadie la puntúa con palabras clave ni por extensión.</p>
                </>
              ) : (
                <Btn kind="primary" onClick={() => (ch.apply ? setPhase(3) : finish())}>Continuar</Btn>
              )}
            </div>
          )}
          {phase === 3 && ch.apply && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wide text-[#50C8C3] font-black">4 · Aplicar</p>
              <p className="text-sm font-semibold">{ch.apply.q}</p>
              {ch.apply.kind === 'choice'
                ? <Choice value={applyChoice} onChange={setApplyChoice} options={(ch.apply.options ?? []).map((o, i) => ({ v: i, label: o }))} />
                : <NumInput label="Tu respuesta" value={applyNum} onChange={setApplyNum} unit={ch.apply.unit ?? ''} />}
              <div className="flex gap-2">
                <Btn kind="primary" onClick={checkApply}>Comprobar aplicación</Btn>
                <Btn onClick={finish}>Omitir (queda pendiente)</Btn>
              </div>
            </div>
          )}
          {msg.text && phase < 2 && <Feedback ok={msg.ok} text={msg.text} />}
        </>
      )}
      {fails > 0 && !done && <TutorHelp id={`s7_${levelId}`} fails={fails} />}
      {fails === 0 && !done && phase >= 2 && <TutorHelp id={`s7_${levelId}`} fails={fails} />}
    </section>
  );
}

/* ------------------------------ regulador (instrumento) ------------------------------ */
function Reg({ label, value, onChange, min, max, step, unit, disabled }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number; unit: string; disabled?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="flex justify-between"><span>{label}</span><strong className="tabular-nums text-[#E8B763]">{fmtNum(value, 2)} {unit}</strong></span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(roundDisplay(Number(e.target.value), 3))}
        className="w-full h-8 accent-[#E8B763]" aria-valuetext={`${fmtNum(value, 2)} ${unit}`} />
    </label>
  );
}

/* ------------------------------ panel principal ------------------------------ */
export function Station7Panel() {
  const prog = useStore((s) => s.progress);
  const settings = useStore((s) => s.settings);
  const touch = isTouchDevice() || settings.forceTouch;
  const use3D = !settings.accessible2D && getState().webgl;
  const [levelId, setLevelId] = useState<'n1' | 'n2' | 'n3' | 'n4' | 'n5'>('n1');
  const level = S7_LEVELS.find((l) => l.id === levelId) as LevelDef;
  const unlocked = (i: number) => i === 0 || S7_LEVELS[i - 1].challenges.every((c) => (prog.s7.levels[S7_LEVELS[i - 1].id]?.done ?? []).includes(c.id));
  // parámetros por nivel
  const [c1, setC1] = useState(2.5);
  const [p2, setP2] = useState({ b: L2_DEFAULT.b, c: L2_DEFAULT.c });
  const [p4, setP4] = useState({ a: L4_DEFAULT.a, b: L4_DEFAULT.b, c: L4_DEFAULT.c });
  const [p5, setP5] = useState<{ kind: 'lineal' | 'cuadratica'; b: number; c: number; a: number }>({ kind: 'lineal', b: 0.2, c: 2.8, a: -0.05 });
  const [cursor, setCursor] = useState<number | null>(null);
  const [selIv, setSelIv] = useState<number | null>(null);
  const [marker, setMarker] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [showTan, setShowTan] = useState(levelId === 'n4');
  const [showMir, setShowMir] = useState(levelId === 'n4');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Station7Scene | null>(null);
  const pendingModel = useRef(false);

  const fnParams: FnParams | null = useMemo(() => {
    if (levelId === 'n1') return fnConst(c1);
    if (levelId === 'n2') return fnLin(p2.b, p2.c);
    if (levelId === 'n4') return fnQuad(p4.a, p4.b, p4.c);
    if (levelId === 'n5') return p5.kind === 'lineal' ? fnLin(p5.b, p5.c) : fnQuad(p5.a, p5.b, p5.c);
    return null;
  }, [levelId, c1, p2, p4, p5]);
  const data = levelId === 'n3' || levelId === 'n5' ? RIVER_M : null;

  useEffect(() => {
    patchProgress((p) => (p.s7.openedAt ? {} : { s7: { ...p.s7, openedAt: Date.now() } }));
    say('Centro de modelación matemática. Cinco desafíos progresivos: cada uno empieza con una predicción tuya. Lo que hagas aquí es formativo y no modifica tu evaluación principal.', { topic: 's7', priority: 2, key: 's7-open', cooldown: 300000 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!use3D || !canvasRef.current) return;
    const sc = new Station7Scene(canvasRef.current, settings.reducedMotion);
    sceneRef.current = sc;
    const ro = new ResizeObserver(() => {
      const r = canvasRef.current?.getBoundingClientRect();
      if (r) sc.resize(r.width, r.height);
    });
    if (canvasRef.current.parentElement) ro.observe(canvasRef.current.parentElement);
    return () => { ro.disconnect(); sc.dispose(); sceneRef.current = null; };
  }, [use3D, settings.reducedMotion]);
  // riel + pared holográfica: se regeneran con los parámetros, NUNCA con la vagoneta en movimiento
  useEffect(() => {
    const sc = sceneRef.current;
    if (!sc) return;
    if (sc.running) { pendingModel.current = true; return; }
    sc.setModel(fnParams, data);
    sc.setKnobs(levelId === 'n4' || levelId === 'n5' ? [(fnParams?.a ?? 0) * 2, fnParams?.b ?? 0, (fnParams?.c ?? 0) - 2] : [null, fnParams?.b ?? 0, (fnParams?.c ?? 0) - 2]);
  }, [fnParams, data, levelId]);
  const runRail = () => {
    const sc = sceneRef.current;
    setRunning(true);
    audio.sfx('board');
    const done = () => {
      setRunning(false);
      setMarker(6);
      if (pendingModel.current && sceneRef.current) {
        pendingModel.current = false;
        sceneRef.current.setModel(fnParams, data);
      }
    };
    if (sc && fnParams) {
      sc.setModel(fnParams, data);
      sc.runCart(marker !== null && marker < 6 ? 0 : 0, 6, 6.5, (d) => setMarker(d), done);
    } else {
      // modo accesible 2D: avance simulado por pasos
      let d = 0;
      const id = window.setInterval(() => {
        d += 0.2;
        setMarker(Math.min(6, d));
        if (d >= 6) { window.clearInterval(id); done(); }
      }, settings.reducedMotion ? 10 : 120);
    }
  };
  const switchLevel = (id: typeof levelId) => {
    setLevelId(id);
    setMarker(null);
    setCursor(null);
    setSelIv(null);
    setShowTan(id === 'n4');
    setShowMir(id === 'n4');
    const lv = S7_LEVELS.find((l) => l.id === id)!;
    say(lv.intro, { topic: 's7', priority: 2, key: 's7-lv-' + id, cooldown: 120000 });
  };
  const cur = prog.s7.levels[levelId] ?? emptyL();
  const doneCount = cur.done.length;
  const cmp5 = levelId === 'n5' ? compareModel(fnParams!) : null;
  const fits = levelId === 'n5' ? referenceFits() : null;
  const ext = fnParams && levelId === 'n4' ? extremaOnDomain(fnParams, 0, 6) : null;
  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#071b1d]/85 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Estación 7 · Centro de modelación matemática"
      onKeyDown={(e) => { if (e.key === 'Escape') closePanel('s7'); }}>
      <header className="flex items-center gap-3 flex-wrap px-3 sm:px-5 py-2.5 border-b border-[#50C8C3]/40 bg-[#0e2a2d]">
        <div className="mr-auto">
          <h2 className="text-lg sm:text-xl font-black text-[#E8B763] leading-tight">Estación 7 · Centro de modelación matemática</h2>
          <p className="text-xs text-[#F3EEE0]/80">Profundización formativa · no modifica la evaluación de la expedición · {fmtM(OFFICIAL_CM[0]) !== '' ? 'datos simulados' : ''}</p>
        </div>
        <div role="tablist" aria-label="Niveles" className="flex gap-1 flex-wrap">
          {S7_LEVELS.map((l, i) => {
            const un = unlocked(i);
            const dn = l.challenges.every((c) => (prog.s7.levels[l.id]?.done ?? []).includes(c.id));
            return (
              <button key={l.id} role="tab" aria-selected={levelId === l.id} disabled={!un} onClick={() => switchLevel(l.id)} title={un ? l.name : 'Completa el nivel anterior'}
                className={`min-h-[40px] px-2.5 rounded-lg border-2 text-xs font-bold ${levelId === l.id ? 'border-[#E8B763] bg-[#E8B763]/25' : dn ? 'border-[#7ee08a]/70 bg-[#1d4a2a]/40' : un ? 'border-white/30 bg-white/5' : 'border-white/10 bg-white/5 opacity-50'}`}>
                {dn ? '✓ ' : !un ? '🔒 ' : ''}{l.num} · {l.short}
              </button>
            );
          })}
        </div>
        <Btn onClick={() => closePanel('s7')} title="Cerrar (Esc)"><Icon name="close" /> <span className="hidden sm:inline">Cerrar</span></Btn>
      </header>
      <div className={`flex-1 min-h-0 grid gap-3 p-3 overflow-y-auto ${use3D ? 'lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]' : ''}`}>
        {/* Cámara de modelación */}
        {use3D && (
          <div className="space-y-2 min-h-0">
            <div className={`relative rounded-2xl overflow-hidden border border-[#50C8C3]/50 bg-black ${touch ? 'h-52' : 'h-[46vh] min-h-[16rem]'}`}>
              <canvas ref={canvasRef} className="block w-full h-full" aria-label="Cámara de modelación: riel del modelo, nodos de datos y vagoneta" />
              <div className="absolute top-2 left-2 text-[10px] leading-4 bg-black/60 rounded-lg px-2 py-1 text-[#F3EEE0]/90">
                <span className="text-[#9aa5a8]">━ gris: decorativo</span><br /><span className="text-[#50C8C3]">● cian: datos simulados</span><br /><span className="text-[#E8B763]">━ ámbar: modelo h(x)</span>
              </div>
            </div>
            <div className="rounded-2xl border border-white/20 bg-[#0e2a2d]/90 p-3 space-y-2">
              <h3 className="text-sm font-black text-[#50C8C3] uppercase tracking-wide">Reguladores de la máquina{running && <span className="text-[#ff9a6a] font-normal normal-case"> · bloqueados mientras la vagoneta corre</span>}</h3>
              {levelId === 'n1' && <Reg label="Altura inicial c" value={c1} onChange={setC1} {...RANGES.h0} unit="m" disabled={running} />}
              {levelId === 'n2' && (<>
                <Reg label="Pendiente b (m/día)" value={p2.b} onChange={(b) => setP2({ ...p2, b })} {...RANGES.slope} unit="m/día" disabled={running} />
                <Reg label="Altura inicial c" value={p2.c} onChange={(c) => setP2({ ...p2, c })} {...RANGES.h0} unit="m" disabled={running} />
              </>)}
              {(levelId === 'n4' || (levelId === 'n5' && p5.kind === 'cuadratica')) && (<>
                <Reg label="Coeficiente a (x²)" value={levelId === 'n4' ? p4.a : p5.a} onChange={(a) => (levelId === 'n4' ? setP4({ ...p4, a }) : setP5({ ...p5, a }))} {...RANGES.a} unit="" disabled={running} />
                <Reg label="Coeficiente b (x)" value={levelId === 'n4' ? p4.b : p5.b} onChange={(b) => (levelId === 'n4' ? setP4({ ...p4, b }) : setP5({ ...p5, b }))} {...RANGES.b} unit="" disabled={running} />
                <Reg label="Coeficiente c (término independiente)" value={levelId === 'n4' ? p4.c : p5.c} onChange={(c) => (levelId === 'n4' ? setP4({ ...p4, c }) : setP5({ ...p5, c }))} {...RANGES.c} unit="m" disabled={running} />
              </>)}
              {(levelId === 'n2' || (levelId === 'n5' && p5.kind === 'lineal')) && levelId !== 'n2' && (<>
                <Reg label="Pendiente b" value={p5.b} onChange={(b) => setP5({ ...p5, b })} {...RANGES.slope} unit="m/día" disabled={running} />
                <Reg label="Altura inicial c" value={p5.c} onChange={(c) => setP5({ ...p5, c })} min={1.5} max={4} step={0.1} unit="m" disabled={running} />
              </>)}
              {levelId === 'n3' && <p className="text-sm text-[#F3EEE0]/85">Este nivel usa los siete registros fijos: no hay reguladores. Selecciona intervalos en la gráfica y mueve el cursor para interpolar.</p>}
              <div className="flex gap-2 flex-wrap items-center">
                <Btn kind="primary" disabled={running || !fnParams} onClick={runRail}><Icon name="play" size={16} /> {running ? 'Recorriendo…' : 'Recorrer riel (día 0 → 6)'}</Btn>
                {fnParams && <Btn disabled={running} onClick={() => { setMarker(null); audio.sfx('click'); }}>Reiniciar recorrido</Btn>}
              </div>
            </div>
          </div>
        )}
        {/* Espacio de trabajo matemático */}
        <div className="space-y-3 min-h-0">
          {!use3D && (
            <div className="rounded-xl border border-[#50C8C3]/50 bg-[#0e2a2d] p-3 space-y-2">
              <p className="text-sm text-[#F3EEE0]/85">Modo accesible 2D: la cámara 3D está desactivada; la máquina responde aquí con gráfica, tabla y fórmula. El botón de recorrido anima la gráfica.</p>
              <div className="flex gap-2 flex-wrap">
                <Btn kind="primary" disabled={running || !fnParams} onClick={runRail}><Icon name="play" size={16} /> {running ? 'Recorriendo…' : 'Recorrer (día 0 → 6)'}</Btn>
              </div>
              {levelId === 'n1' && <Reg label="Altura inicial c" value={c1} onChange={setC1} {...RANGES.h0} unit="m" disabled={running} />}
              {levelId === 'n2' && (<>
                <Reg label="Pendiente b (m/día)" value={p2.b} onChange={(b) => setP2({ ...p2, b })} {...RANGES.slope} unit="m/día" disabled={running} />
                <Reg label="Altura inicial c" value={p2.c} onChange={(c) => setP2({ ...p2, c })} {...RANGES.h0} unit="m" disabled={running} />
              </>)}
              {levelId === 'n4' && (<>
                <Reg label="Coeficiente a (x²)" value={p4.a} onChange={(a) => setP4({ ...p4, a })} {...RANGES.a} unit="" disabled={running} />
                <Reg label="Coeficiente b (x)" value={p4.b} onChange={(b) => setP4({ ...p4, b })} {...RANGES.b} unit="" disabled={running} />
                <Reg label="Coeficiente c" value={p4.c} onChange={(c) => setP4({ ...p4, c })} {...RANGES.c} unit="m" disabled={running} />
              </>)}
              {levelId === 'n5' && (<>
                <div className="flex gap-2">
                  <Btn kind={p5.kind === 'lineal' ? 'ok' : 'ghost'} onClick={() => setP5({ ...p5, kind: 'lineal' })}>Modelo lineal</Btn>
                  <Btn kind={p5.kind === 'cuadratica' ? 'ok' : 'ghost'} onClick={() => setP5({ ...p5, kind: 'cuadratica' })}>Modelo cuadrático</Btn>
                </div>
                {p5.kind === 'cuadratica' ? (<>
                  <Reg label="Coeficiente a" value={p5.a} onChange={(a) => setP5({ ...p5, a })} {...RANGES.a} unit="" disabled={running} />
                  <Reg label="Coeficiente b" value={p5.b} onChange={(b) => setP5({ ...p5, b })} {...RANGES.b} unit="" disabled={running} />
                  <Reg label="Coeficiente c" value={p5.c} onChange={(c) => setP5({ ...p5, c })} {...RANGES.c} unit="m" disabled={running} />
                </>) : (<>
                  <Reg label="Pendiente b" value={p5.b} onChange={(b) => setP5({ ...p5, b })} {...RANGES.slope} unit="m/día" disabled={running} />
                  <Reg label="Altura inicial c" value={p5.c} onChange={(c) => setP5({ ...p5, c })} min={1.5} max={4} step={0.1} unit="m" disabled={running} />
                </>)}
              </>)}
            </div>
          )}
          <div className="rounded-2xl border border-white/20 bg-[#0e2a2d]/90 p-3 space-y-2.5">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div>
                <h3 className="font-black text-[#E8B763]">Nivel {level.num} · {level.name} <span className="text-xs text-[#7ee08a]">{doneCount}/{level.challenges.length} desafíos</span></h3>
                <p className="text-sm text-[#F3EEE0]/85">{level.intro}</p>
              </div>
              {levelId === 'n5' && use3D && (
                <div className="flex gap-1.5">
                  <Btn kind={p5.kind === 'lineal' ? 'ok' : 'ghost'} className="!min-h-[38px]" onClick={() => setP5({ ...p5, kind: 'lineal' })}>Lineal</Btn>
                  <Btn kind={p5.kind === 'cuadratica' ? 'ok' : 'ghost'} className="!min-h-[38px]" onClick={() => setP5({ ...p5, kind: 'cuadratica' })}>Cuadrático</Btn>
                </div>
              )}
              {levelId === 'n5' && use3D && (
                <div className="flex gap-1.5">
                  <Btn className="!min-h-[38px]" disabled={running} onClick={() => { const f = fitLinear(RIVER_M.map((_, i) => i), [...RIVER_M]); setP5({ kind: 'lineal', b: f.b, c: f.c, a: 0 }); }}>Ajuste lineal (mín. cuadrados)</Btn>
                  <Btn className="!min-h-[38px]" disabled={running} onClick={() => { const f = fitQuadratic(RIVER_M.map((_, i) => i), [...RIVER_M]); setP5({ kind: 'cuadratica', b: f.b, c: f.c, a: f.degenerate ? 0 : f.a }); }}>Ajuste cuadrático (mín. cuadrados)</Btn>
                </div>
              )}
            </div>
            {fnParams && <FormulaCard params={fnParams} />}
            {levelId === 'n4' && (
              <div className="flex gap-2 flex-wrap text-xs">
                <label className="flex items-center gap-1.5"><input type="checkbox" className="w-4 h-4 accent-[#7ee08a]" checked={showTan} onChange={(e) => setShowTan(e.target.checked)} /> Tangente (pendiente instantánea) en el cursor</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" className="w-4 h-4 accent-[#9fe8e4]" checked={showMir} onChange={(e) => setShowMir(e.target.checked)} /> Espejo de simetría</label>
                <input type="range" min={0} max={6} step={0.1} value={cursor ?? 3} onChange={(e) => setCursor(Number(e.target.value))} className="w-40 h-7 accent-[#7ee08a]" aria-label="Cursor de día para la tangente" />
                {cursor !== null && fnParams && <span className="tabular-nums">día {fmtNum(cursor, 1)}: pendiente instantánea = {fmtNum(slopeAt(fnParams, cursor), 2)} · h = {fmtNum(evalFn(fnParams, cursor), 2)} m</span>}
              </div>
            )}
            {levelId === 'n4' && ext && (
              <p className="text-sm text-[#F3EEE0]/85" aria-live="polite">
                Máximo del dominio: <strong>{fmtNum(ext.max.y, 2)} m</strong> en x = {ext.maxAt.map((x) => fmtNum(x, 1)).join(' y ')} ·
                Mínimo: <strong>{fmtNum(ext.min.y, 2)} m</strong> en x = {ext.minAt.map((x) => fmtNum(x, 1)).join(' y ')}.
                {fnParams && vertex(fnParams) && <> Tasa media [2,3] = {fmtNum(meanRateFn(fnParams, 2, 3), 2)}; [3,4] = {fmtNum(meanRateFn(fnParams, 3, 4), 2)} m/día, mientras la pendiente instantánea en el vértice es {fmtNum(slopeAt(fnParams, vertex(fnParams)!.x), 2)}.</>}
              </p>
            )}
            <ModelGraph
              params={fnParams}
              data={data}
              marker={marker}
              showTangent={showTan && levelId === 'n4'}
              showMirror={showMir && levelId === 'n4'}
              selInterval={selIv}
              onInterval={levelId === 'n3' ? setSelIv : undefined}
              onCursor={levelId === 'n3' ? setCursor : undefined}
              cursor={levelId === 'n3' ? cursor : null}
            />
            {selIv !== null && data && (
              <p className="text-sm rounded-lg bg-black/30 p-2" aria-live="polite">
                Intervalo día {selIv} → {selIv + 1} ({DAYS[selIv]} a {DAYS[selIv + 1].toLowerCase()}): variación {fmtNum(data[selIv + 1] - data[selIv], 2)} m en 1 día →
                tasa media <strong style={{ color: data[selIv + 1] > data[selIv] ? '#50C8C3' : '#ff9a6a' }}>{fmtNum(data[selIv + 1] - data[selIv], 2)} m/día</strong>. Los valores intermedios del segmento son interpolaciones.
              </p>
            )}
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-[#50C8C3] min-h-[32px]">Tabla de valores (riel, gráfica y tabla dicen lo mismo)</summary>
              <div className="mt-1 overflow-x-auto"><ModelTable params={fnParams} data={data} /></div>
            </details>
            {cmp5 && fits && (
              <div className="rounded-xl border border-[#50C8C3]/40 bg-black/25 p-2.5 space-y-1.5 text-sm">
                <h4 className="font-bold text-[#50C8C3]">Errores del modelo actual (modelo − dato, por día)</h4>
                <div className="flex flex-wrap gap-1.5 tabular-nums">
                  {cmp5.errors.map((e, i) => (
                    <span key={i} className={`px-1.5 py-0.5 rounded border text-xs ${Math.abs(e) < 0.05 ? 'border-[#7ee08a]/60' : Math.abs(e) < 0.2 ? 'border-[#E8B763]/60' : 'border-[#ff9a6a]/70'}`}>
                      d{i}: {e > 0 ? '+' : e < 0 ? '\u2212' : ''}{fmtNum(Math.abs(e), 2)}
                    </span>
                  ))}
                  <span className="px-1.5 py-0.5 rounded bg-[#E8B763]/20 border border-[#E8B763] text-xs font-bold">MAE = {fmtNum(cmp5.mae, 3)} m</span>
                </div>
                <p className="text-xs text-[#F3EEE0]/80">
                  Ajustes de referencia calculados por mínimos cuadrados: lineal b = {fmtNum(fits.lin.b, 3)}, c = {fmtNum(fits.lin.c, 3)} (MAE {fmtNum(fits.lin.mae, 3)} m) ·
                  cuadrático a = {fmtNum(fits.quad.a, 3)}, b = {fmtNum(fits.quad.b, 3)}, c = {fmtNum(fits.quad.c, 3)} (MAE {fmtNum(fits.quad.mae, 3)} m{fits.quad.degenerate ? ', degeneró a lineal' : ''}).
                  Verificación: residuos ortogonales a 1, x y x² (comprobado en tests/functions.test.ts).
                </p>
                <p className="text-xs text-[#9fe8e4]">Un modelo con más parámetros se ajusta más fácil, pero NO es necesariamente mejor: compara los MAE y piensa en predicciones fuera de los datos.</p>
              </div>
            )}
          </div>
          {/* Desafíos */}
          <div className="space-y-2.5">
            <h3 className="font-black text-[#50C8C3] uppercase tracking-wide text-sm">Desafíos · ciclo Predecir → Observar → Explicar → Aplicar</h3>
            {level.challenges.map((ch) => (
              <ChallengeCard key={ch.id} ch={ch} levelId={levelId} locked={false} fails={cur.attempts} onObserve={() => { if (fnParams) runRail(); }} />
            ))}
            <TutorHelp id={`s7_${levelId}`} fails={cur.attempts} />
            <p className="text-xs text-[#F3EEE0]/65">Progreso de la Estación 7: {S7_LEVELS.map((l) => `${l.num}: ${(prog.s7.levels[l.id]?.done ?? []).length}/${l.challenges.length}`).join(' · ')}. Estos resultados son formativos e independientes: la comparación diagnóstico inicial / verificación final de la expedición no se toca.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
