/**
 * V4 · Rúbrica de revisión de la argumentación (docente o autoevaluación).
 * Cuatro criterios × tres niveles (0, 1, 2 puntos). La aplicación NO califica el texto libre
 * (ni por longitud ni por palabras clave): esta rúbrica la aplica una persona leyendo la evidencia.
 */
import { useState } from 'react';
import { patchProgress, useStore } from '../core/state';
import { audio } from '../audio/audio';

export interface RubricCriterion {
  id: string;
  name: string;
  levels: [string, string, string]; // descripciones de 0, 1 y 2 puntos
}

export const RUBRIC_CRITERIA: RubricCriterion[] = [
  {
    id: 'exactitud',
    name: 'Exactitud de la afirmación',
    levels: [
      'Sin postura clara, o contraria a lo que muestran los datos.',
      'Toma postura, pero con imprecisiones (p. ej. confunde cambio neto con tendencia).',
      'Afirmación clara y coherente con los datos de la semana simulada.',
    ],
  },
  {
    id: 'evidencia',
    name: 'Pertinencia de la evidencia',
    levels: [
      'No cita datos, o cita datos que no corresponden a la pregunta.',
      'Cita algún dato correcto, pero falta cobertura (p. ej. omite las disminuciones).',
      'Cita días y valores concretos y pertinentes (aumentos y disminuciones).',
    ],
  },
  {
    id: 'coherencia',
    name: 'Coherencia de la explicación',
    levels: [
      'Lista datos sin conectarlos con la afirmación.',
      'Conecta algunos datos con la afirmación, con saltos o contradicciones.',
      'Cada evidencia se conecta con la afirmación mediante razones (porque…).',
    ],
  },
  {
    id: 'limites',
    name: 'Reconocimiento de los límites de los datos o del modelo',
    levels: [
      'No reconoce límites: trata la simulación como medición real o generaliza sin cautela.',
      'Menciona de paso que los datos son simulados o que hay límites.',
      'Explicita que los datos son simulados, distingue interpolación de registro y no extrapola sin cautela.',
    ],
  },
];

export const rubricTotal = (scores: number[]) => scores.reduce((a, b) => a + b, 0);

/** Texto exportable de la rúbrica (para pegar en el informe docente). */
export function rubricText(scores: number[] | null, who: string): string {
  const lines = ['RÚBRICA DE ARGUMENTACIÓN (4 criterios × niveles 0/1/2; aplicada por ' + who + '; la app no puntúa el texto automáticamente)'];
  RUBRIC_CRITERIA.forEach((c, i) => {
    const s = scores?.[i];
    lines.push(`- ${c.name}: ${s === undefined || s === null ? 'sin puntuar' : `${s}/2`}${s !== undefined && s !== null ? ` — ${c.levels[s]}` : ''}`);
  });
  lines.push(`Total: ${scores ? rubricTotal(scores) : 0}/8`);
  return lines.join('\n');
}

/** Selector de autoevaluación con rúbrica (se guarda en progress.report.rubricSelf). */
export function RubricSelf() {
  const p = useStore((s) => s.progress);
  const scores = p.report.rubricSelf;
  const [confirm, setConfirm] = useState(false);
  const set = (i: number, v: number) => {
    const cur = scores ? [...scores] : [0, 0, 0, 0];
    cur[i] = v;
    patchProgress((pr) => ({ report: { ...pr.report, rubricSelf: cur } }));
    audio.sfx('click');
  };
  return (
    <fieldset className="rounded-xl bg-black/25 p-3 space-y-2">
      <legend className="font-semibold px-1">Rúbrica de argumentación (autoevaluación: 4 criterios, niveles 0/1/2)</legend>
      {RUBRIC_CRITERIA.map((c, i) => (
        <div key={c.id} className="space-y-1">
          <p className="text-sm font-bold text-[#50C8C3]">{c.name}</p>
          <div role="radiogroup" aria-label={c.name} className="grid gap-1">
            {c.levels.map((desc, lv) => (
              <label key={lv} className={`flex gap-2 items-start rounded-lg border-2 px-2 py-1.5 min-h-[40px] cursor-pointer text-xs ${scores?.[i] === lv ? 'border-[#E8B763] bg-[#E8B763]/15' : 'border-white/20 bg-white/5'}`}>
                <input type="radio" name={`rub-${c.id}`} className="w-4 h-4 mt-0.5 accent-[#E8B763]" checked={scores?.[i] === lv} onChange={() => set(i, lv)} />
                <span><strong>{lv} pt{lv === 1 ? '' : 's'}:</strong> {desc}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      <div className="flex items-center gap-3 flex-wrap">
        <p className="text-sm">Total: <strong className="text-[#E8B763] text-lg">{scores ? rubricTotal(scores) : 0}/8</strong></p>
        {scores && rubricTotal(scores) <= 4 && !confirm && (
          <button type="button" className="underline text-sm min-h-[36px]" onClick={() => setConfirm(true)}>Mi puntaje es bajo: ¿reviso mi texto otra vez?</button>
        )}
        {confirm && <p className="text-sm text-[#9fe8e4]" role="status">Buena decisión: relee tu explicación, mejora la evidencia y vuelve a puntuarte. La rúbrica es una herramienta, no una nota.</p>}
      </div>
      <p className="text-xs text-[#F3EEE0]/70">La aplicación no puntúa tu texto automáticamente (ni por extensión ni por palabras): esta rúbrica la aplicas tú, o tu docente al revisar la evidencia descargada.</p>
    </fieldset>
  );
}
