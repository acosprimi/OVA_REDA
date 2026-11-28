import { useMemo, useState } from 'react';
import { DAYS, OFFICIAL_CM, computeStats, fmtM, fmtVar, intervalName, variations } from '../../data/riverData';
import { LEVEL_LABEL, SKILL_NAMES, TASK_KINDS, buildPhase, levelOf } from '../../data/assessment';
import { DEBUG, markDone, patchProgress, say, useStore, computeReport, type Progress } from '../../core/state';
import { audio } from '../../audio/audio';
import { Btn, Icon, LineGraph, Shell } from '../components';
import { RUBRIC4, RUBRIC_MAX, rubricTotal, s7ReportText } from '../../data/station7';
import { RubricBox } from './S7';

/** Evidencias que el estudiante puede citar, derivadas de los datos (nada codificado). */
export function evidenceCards() {
  const L = OFFICIAL_CM;
  const st = computeStats(L);
  const v = variations(L);
  const cards: { id: string; text: string }[] = [
    { id: 'max', text: `Máximo: ${fmtM(st.max)} el ${DAYS[st.maxIdx[0]].toLowerCase()}` },
    { id: 'min', text: `Mínimo: ${fmtM(st.min)} el ${DAYS[st.minIdx[0]].toLowerCase()}` },
    { id: 'net', text: `Variación neta: ${fmtVar(st.net)} (domingo − lunes)` },
    { id: 'range', text: `Rango: ${fmtM(st.range)} (máximo − mínimo)` },
  ];
  v.forEach((x, i) => cards.push({ id: `v${i}`, text: `${x > 0 ? 'Aumento' : x < 0 ? 'Disminución' : 'Sin variación'} ${intervalName(i)}: ${fmtVar(x)}` }));
  return cards;
}

export const SELF_CHECK = [
  'Respondí la pregunta con una afirmación clara (sí / no / en parte).',
  'Cité al menos dos datos con su día y su valor.',
  'Expliqué por qué esos datos respaldan mi afirmación.',
  'Tuve en cuenta los aumentos y las disminuciones, no solo el primer y el último día.',
];

export const RUBRIC = [
  ['Afirmación', 'La respuesta toma postura y se entiende sin leer la pregunta.', 'La postura es ambigua o no coincide con los datos.'],
  ['Evidencia', 'Cita días y valores concretos de la tabla o la gráfica.', 'Habla en general («subió y bajó») sin datos.'],
  ['Razonamiento', 'Conecta cada dato con la afirmación (porque…).', 'Lista datos sin explicar qué muestran.'],
  ['Tendencia', 'Considera los tramos intermedios y distingue cambio neto de variaciones.', 'Solo compara lunes con domingo.'],
] as const;

export const GUIDE_Q = '¿Fue creciente la tendencia del nivel del río (simulado) durante toda la semana? Explica con tus palabras y apóyate en evidencias.';

function buildTeacherTextBase(p: Progress) {
  const cards = evidenceCards();
  const r = computeReport(p);
  const lines: string[] = [];
  lines.push('SINÚ QUEST: LA RUTA DE LOS DATOS · Evidencia del estudiante para revisión docente');
  lines.push('Datos simulados con fines educativos; no son mediciones reales del río Sinú.');
  lines.push(`Fecha de generación: ${new Date().toLocaleString('es-CO')}`);
  lines.push('');
  lines.push(`Pregunta: ${GUIDE_Q}`);
  lines.push('');
  lines.push('Evidencias elegidas por el estudiante:');
  p.report.evidence.forEach((id) => lines.push(`- ${cards.find((c) => c.id === id)?.text ?? id}`));
  if (!p.report.evidence.length) lines.push('- (ninguna)');
  lines.push('');
  lines.push('Explicación escrita por el estudiante (texto sin modificar):');
  lines.push(p.report.text || '(sin texto)');
  lines.push('');
  lines.push('Autoevaluación del estudiante (casillas marcadas por él/ella):');
  SELF_CHECK.forEach((t, i) => lines.push(`[${p.report.selfCheck[i] ? 'x' : ' '}] ${t}`));
  lines.push('');
  lines.push('Indicadores de la sesión (calculados a partir de acciones registradas):');
  lines.push(`- Actividades completadas: ${r.doneCount}/${r.total}; cerradas sin error previo: ${r.firstTry.clean}/${r.firstTry.done}; reintentos: ${r.retries}; pistas: ${r.hints}.`);
  for (const ph of ['pre', 'post'] as const) {
    const tasks = buildPhase(ph);
    lines.push(`- ${ph === 'pre' ? 'Diagnóstico inicial' : 'Verificación final'}:`);
    for (const t of tasks) {
      const rec = p.diag[ph][t.kind];
      lines.push(`    · ${t.title}: ${rec ? `primera respuesta «${rec.firstAnswer}» (${rec.firstCorrect ? 'acierto' : 'por corregir'}), intentos ${rec.attempts}, pistas ${rec.hints}${rec.assisted ? ', con solución mostrada' : ''}` : 'sin registro'}`);
    }
  }
  lines.push('');
  lines.push('Nota: la calidad de la explicación no se evalúa automáticamente. Sugerencia de criterios: afirmación, evidencia, razonamiento y tendencia.');
  RUBRIC.forEach(([k, a]) => lines.push(`  · ${k}: ${a}`));
  lines.push('Los indicadores describen una sesión breve y no constituyen una evaluación definitiva.');
  void TASK_KINDS; void SKILL_NAMES; void LEVEL_LABEL; void levelOf;
  return lines.join('\n');
}

function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function ExplainPanel() {
  const p = useStore((s) => s.progress);
  const cards = useMemo(evidenceCards, []);
  const [text, setText] = useState(p.report.text);
  const [msg, setMsg] = useState('');
  const done = !!p.items.s6_explain?.done;
  const ev = p.report.evidence;
  const toggle = (id: string) => patchProgress((pr) => ({ report: { ...pr.report, evidence: pr.report.evidence.includes(id) ? pr.report.evidence.filter((x) => x !== id) : [...pr.report.evidence, id] } }));
  const save = (t = text) => patchProgress((pr) => ({ report: { ...pr.report, text: t, savedAt: Date.now() } }));
  const checks = p.report.selfCheck;
  const canFinish = ev.length >= 2 && text.trim().length >= 40 && checks.some(Boolean);
  const teacherText = () => buildTeacherText(p);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(teacherText());
      setMsg('Copiado al portapapeles. Pégalo en un documento o en la plataforma de tu docente.');
    } catch {
      setMsg('No se pudo copiar automáticamente: usa «Descargar» y envía el archivo.');
    }
  };
  return (
    <Shell title="Mesa de informe argumentado" subtitle="Tu explicación, con tus palabras. Nadie la califica automáticamente." wide>
      <div className="grid lg:grid-cols-[1fr_1fr] gap-4">
        <div className="space-y-3">
          <p className="rounded-xl bg-black/25 p-3"><strong className="text-[#E8B763]">Pregunta guía:</strong> {GUIDE_Q}</p>
          <LineGraph levels={[...OFFICIAL_CM]} yMin={200} yMax={400} yStep={50} showVars compact title="Datos simulados de la semana" />
          <fieldset>
            <legend className="font-semibold mb-1">1. Elige tus evidencias (mínimo 2) <span className="text-[#E8B763] text-sm">· {ev.length} elegidas</span></legend>
            <div className="grid sm:grid-cols-2 gap-1.5">
              {cards.map((c) => (
                <label key={c.id} className={`flex gap-2 items-start rounded-lg border-2 px-2 py-2 min-h-[44px] cursor-pointer text-sm ${ev.includes(c.id) ? 'border-[#E8B763] bg-[#E8B763]/15' : 'border-white/20 bg-white/5'}`}>
                  <input type="checkbox" className="w-5 h-5 mt-0.5 accent-[#E8B763]" checked={ev.includes(c.id)} onChange={() => toggle(c.id)} />
                  <span>{c.text}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="space-y-3">
          <label className="block">
            <span className="font-semibold">2. Escribe tu explicación</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} onBlur={() => save()} maxLength={900} rows={7}
              placeholder="Mi conclusión es… porque los datos muestran que…" className="mt-1 w-full rounded-xl bg-[#071b1d] border-2 border-white/25 focus:border-[#E8B763] p-3 text-[16px] outline-none" />
            <span className="text-xs text-[#F3EEE0]/70">{text.length}/900 · Se guarda en este dispositivo. Mínimo 40 caracteres para marcarla como lista.</span>
          </label>
          <fieldset className="rounded-xl bg-black/25 p-3 space-y-1">
            <legend className="font-semibold px-1">3. Autoevaluación (tú decides qué marcar)</legend>
            {SELF_CHECK.map((t, i) => (
              <label key={t} className="flex gap-2 items-start min-h-[40px] cursor-pointer text-sm">
                <input type="checkbox" className="w-5 h-5 mt-0.5 accent-[#7ee08a]" checked={!!checks[i]} onChange={() => patchProgress((pr) => ({ report: { ...pr.report, selfCheck: pr.report.selfCheck.map((v, k) => (k === i ? !v : v)) } }))} />
                <span>{t}</span>
              </label>
            ))}
            <p className="text-xs text-[#F3EEE0]/70">Si alguna casilla queda sin marcar, vuelve a leer tu texto y mejóralo antes de entregarlo.</p>
          </fieldset>
          <RubricBox value={p.report.rubric} onChange={(i, v) => patchProgress((pr) => ({ report: { ...pr.report, rubric: pr.report.rubric.map((x, k) => (k === i ? v : x)) } }))} title="4. Rúbrica de la argumentación (0 · 1 · 2 puntos por criterio)" />
          <details className="rounded-xl bg-black/25 p-3 text-sm">
            <summary className="cursor-pointer font-semibold min-h-[32px]">Guía de revisión para el docente (criterios orientadores)</summary>
            <table className="w-full mt-2 text-left border-collapse">
              <thead><tr className="border-b border-white/30"><th className="py-1">Criterio</th><th>Se observa…</th><th>Conviene retroalimentar si…</th></tr></thead>
              <tbody>{RUBRIC.map(([a, b, c]) => <tr key={a} className="border-b border-white/10 align-top"><td className="py-1 pr-2 font-semibold">{a}</td><td className="pr-2">{b}</td><td>{c}</td></tr>)}</tbody>
            </table>
            <p className="mt-2 text-[#F3EEE0]/75">La aplicación no puntúa el texto: el docente lee la evidencia y decide.</p>
          </details>
          <div className="flex gap-2 flex-wrap">
            <Btn kind="primary" disabled={!canFinish} onClick={() => { save(); markDone('s6_explain'); audio.sfx('medal'); say('Explicación guardada. Cuando quieras, puedes copiarla o descargarla para tu docente.', { topic: 'explain' }); }}>{done ? 'Actualizar explicación' : 'Marcar como lista'}</Btn>
            <Btn onClick={copy}><Icon name="check" size={16} /> Copiar evidencia</Btn>
            <Btn onClick={() => { download('SinuQuest-evidencia.txt', teacherText()); setMsg('Archivo descargado: SinuQuest-evidencia.txt'); }}>Descargar .txt</Btn>
          </div>
          {!canFinish && <p className="text-sm text-[#ff9a6a]">Para marcarla como lista: 2 evidencias, al menos 40 caracteres y revisar tu autoevaluación.</p>}
          {msg && <p role="status" className="text-sm text-[#7ee08a]">{msg}</p>}
        </div>
      </div>
    </Shell>
  );
}

/** V3 · el texto descargable añade los indicadores por separado antes de la explicación libre del estudiante. */
export function buildTeacherText(p: Progress): string {
  const r = computeReport(p);
  const b = r.breakdown;
  const extra = [
    '', 'INDICADORES POR SEPARADO (ninguno equivale por sí solo al dominio matemático)',
    `- Diagnóstico inicial: ${b.diagnosticPre.done ? `${b.diagnosticPre.firstCorrect}/${b.diagnosticPre.total} retos acertados (primera respuesta, sin ayuda)` : 'sin completar'}`,
    `- Precisión al primer intento (práctica): ${b.firstAttemptPractice.clean}/${b.firstAttemptPractice.done}`,
    `- Respuestas incorrectas: ${b.incorrectAnswers}; actividades con reintento: ${b.activitiesRetried}`,
    `- Pistas utilizadas: ${b.hintsUsed}`,
    `- Desempeño final (verificación equivalente): ${b.finalVerification.done ? `${b.finalVerification.firstCorrect}/${b.finalVerification.total}` : 'sin completar'}`,
    `- Avanzó en: ${b.improved.join(', ') || '—'}; por repasar: ${b.toReview.join(', ') || '—'}`,
    '- La argumentación libre del estudiante (abajo) no se evalúa automáticamente: requiere revisión docente.',
  ].join('\n');
  const tot = rubricTotal(p.report.rubric);
  const rub = ['', 'RÚBRICA DE LA ARGUMENTACIÓN (revisión docente o autoevaluación; no se calcula a partir del texto)', ...RUBRIC4.map((c, i) => `- ${c.name}: ${p.report.rubric?.[i] ?? 'sin valorar'}${p.report.rubric?.[i] != null ? ` — ${c.levels[p.report.rubric[i] as number]}` : ''}`), `- Total: ${tot === null ? 'sin completar' : `${tot}/${RUBRIC_MAX}`}`].join('\n');
  const s7 = p.s7.visited ? '\n\n' + s7ReportText(p.s7) + '\n(La estación 7 es formativa e independiente: no modifica la comparación diagnóstica inicial/final.)' : '';
  return (DEBUG ? 'MODO DESARROLLADOR — SIN VALIDEZ ACADÉMICA\n' : p.studiedBeforeDiag ? 'Consulta de contenidos antes del diagnóstico: línea de base no independiente.\n' : '') + buildTeacherTextBase(p) + '\n' + extra + '\n' + rub + s7 + '\n';
}
