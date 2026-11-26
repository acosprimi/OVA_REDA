import { useState } from 'react';
import { DAYS, OFFICIAL_CM, fmtM } from '../../data/riverData';
import { markDone, patchProgress, recordCheck, useStore, say, isDone, closePanel } from '../../core/state';
import { audio } from '../../audio/audio';
import { Btn, Choice, DayPicker, Feedback, Hints, LineGraph, Shell, Stepper, useDone } from '../components';

export function S2Panel() {
  const axesDone = useDone('s2_axes');
  const pointsDone = useDone('s2_points');
  const [tab, setTab] = useState<'axes' | 'points'>(axesDone ? 'points' : 'axes');
  return (
    <Shell title="Consola de coordenadas" subtitle="Ejes, unidades y construcción de la gráfica de línea" wide>
      <div role="tablist" className="flex gap-2">
        <Btn kind={tab === 'axes' ? 'primary' : 'ghost'} onClick={() => setTab('axes')}>1 · Ejes y unidades {axesDone ? '(listo)' : ''}</Btn>
        <Btn kind={tab === 'points' ? 'primary' : 'ghost'} disabled={!axesDone} onClick={() => setTab('points')}>2 · Ubicar los 7 puntos {pointsDone ? '(listo)' : ''}</Btn>
      </div>
      {tab === 'axes' ? <Axes onDone={() => setTab('points')} /> : <Points />}
    </Shell>
  );
}

function Axes({ onDone }: { onDone: () => void }) {
  const done = useDone('s2_axes');
  const [step, setStep] = useState(0);
  const [axis, setAxis] = useState<'x' | 'y' | null>(null);
  const [ans, setAns] = useState<string | null>(null);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Toca o haz clic sobre el eje que se te pide en la gráfica de ejemplo.' });
  const prompts = [
    'Paso 1: toca el EJE HORIZONTAL (el que va de izquierda a derecha).',
    'Paso 2: toca el EJE VERTICAL (el que va de abajo hacia arriba).',
    'Paso 3: ¿qué unidad usa el eje vertical?',
    'Paso 4: ¿qué representa el eje horizontal?',
    'Paso 5: la coordenada (Miércoles; 3,3 m) significa…',
  ];
  const advance = (ok: boolean, good: string, bad: string) => {
    recordCheck('s2_axes', ok);
    audio.sfx(ok ? 'ok' : 'err');
    setFb({ ok, text: ok ? good : bad });
    if (ok) {
      setAns(null);
      if (step === 4) { markDone('s2_axes'); say('Ejes dominados. Ahora ubica los siete puntos.'); onDone(); } else setStep(step + 1);
    }
  };
  const onAxis = (a: 'x' | 'y') => {
    setAxis(a);
    if (step === 0) advance(a === 'x', 'Ese es el eje horizontal: en él se ubican los días.', 'Ese es el eje vertical. El horizontal va de izquierda a derecha.');
    else if (step === 1) advance(a === 'y', 'Ese es el eje vertical: en él se lee el nivel del agua.', 'Ese es el eje horizontal. Busca el que sube de abajo hacia arriba.');
  };
  const q: Record<number, { opts: { v: string; label: string }[]; ok: string; good: string; bad: string }> = {
    2: { opts: [{ v: 'm', label: 'Metros (m)' }, { v: 'd', label: 'Días' }, { v: 'km', label: 'Kilómetros (km)' }], ok: 'm', good: 'Sí: el nivel del agua se mide aquí en metros (m).', bad: 'Mira el título del eje vertical: es una medida de altura del agua.' },
    3: { opts: [{ v: 'dias', label: 'Los días de la semana' }, { v: 'nivel', label: 'El nivel del agua' }, { v: 'vel', label: 'La velocidad del río' }], ok: 'dias', good: 'Correcto: el eje horizontal representa el tiempo, en días.', bad: 'Los nombres Lun, Mar, Mié… aparecen sobre el eje horizontal.' },
    4: { opts: [{ v: 'a', label: 'El miércoles el nivel fue 3,3 m' }, { v: 'b', label: 'El nivel 3 fue el día 3,3' }, { v: 'c', label: 'Hay 3,3 miércoles' }], ok: 'a', good: 'Una coordenada es un par (día; nivel): primero se lee el horizontal y luego el vertical.', bad: 'Piensa: el primer valor es del eje horizontal (día) y el segundo del vertical (metros).' },
  };
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <LineGraph levels={[...OFFICIAL_CM]} showValues={false} onAxis={onAxis} axisMark={axis} compact title="Gráfica de ejemplo con los ejes" textAlt />
      <div className="space-y-3">
        <h3 className="text-lg font-bold text-[#E8B763]" aria-live="polite">{prompts[step]}</h3>
        {q[step] && (
          <>
            <Choice value={ans} onChange={setAns} options={q[step].opts} />
            <Btn kind="primary" disabled={!ans} onClick={() => advance(ans === q[step].ok, q[step].good, q[step].bad)}>Comprobar</Btn>
          </>
        )}
        <Feedback ok={fb.ok} text={fb.text} />
        {done && <p className="text-[#7ee08a] font-semibold">Parte de ejes completada.</p>}
        <Hints id="s2_axes" hints={['El eje horizontal tiene escritos los días; el vertical, números con metros.', 'Una coordenada se escribe (día; nivel).', 'Toca el texto "Día de la semana" o la línea del eje para seleccionarlo.']} />
      </div>
    </div>
  );
}

function Points() {
  const p = useStore((s) => s.progress);
  const done = isDone(p, 's2_points');
  const [practice, setPractice] = useState(false);
  const [local, setLocal] = useState<(number | null)[]>(Array(7).fill(null));
  const placed = practice ? local : done ? [...OFFICIAL_CM] : p.s2Values;
  const next = placed.findIndex((v) => v === null);
  const [target, setTarget] = useState<number | null>(null);
  const tgt = target ?? (next === -1 ? 0 : next);
  const [prev, setPrev] = useState<{ day: number; cm: number }>({ day: 0, cm: 300 });
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Elige un registro, toca la gráfica en el día y nivel correctos y presiona «Colocar punto».' });
  const place = () => {
    const ok = prev.day === tgt && prev.cm === OFFICIAL_CM[tgt];
    if (!practice) recordCheck('s2_points', ok);
    audio.sfx(ok ? 'place' : 'err');
    if (!ok) {
      if (prev.day !== tgt) setFb({ ok, text: `Punto en el día incorrecto: lo ubicaste sobre ${DAYS[prev.day]}, pero este registro es de ${DAYS[tgt]}.` });
      else setFb({ ok, text: prev.cm > OFFICIAL_CM[tgt] ? `Demasiado alto: ${fmtM(prev.cm)} supera el registro de ${fmtM(OFFICIAL_CM[tgt])}.` : `Demasiado bajo: ${fmtM(prev.cm)} es menor que el registro de ${fmtM(OFFICIAL_CM[tgt])}.` });
      return;
    }
    setFb({ ok, text: practice ? `Punto de ${DAYS[tgt]} bien ubicado.` : `Punto de ${DAYS[tgt]} correcto. Los brazos robóticos están ensamblando esa parte del circuito.` });
    setTarget(null);
    if (practice) setLocal(local.map((v, i) => (i === tgt ? OFFICIAL_CM[tgt] : v)));
    else {
      patchProgress((pr) => ({ s2Points: pr.s2Points.map((b, i) => (i === tgt ? true : b)), s2Values: pr.s2Values.map((v, i) => (i === tgt ? OFFICIAL_CM[tgt] : v)) }));
      const count = placed.filter((v) => v !== null).length + 1;
      if (count === 7) {
        markDone('s2_points');
        say('Gráfica completa. El circuito se ensambla: la compuerta se abrirá cuando terminen los brazos.');
        window.setTimeout(() => closePanel(), 1600);
      }
    }
  };
  const nPlaced = placed.filter((v) => v !== null).length;
  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-4">
      <div className="space-y-2">
        <LineGraph levels={placed} yMin={200} yMax={400} yStep={20} showValues showVars={nPlaced > 1} preview={nPlaced < 7 || practice ? prev : null} onPick={(d, c) => setPrev({ day: d, cm: c })} title="Gráfica en construcción" />
        <Feedback ok={fb.ok} text={fb.text} />
      </div>
      <div className="space-y-3">
        <h3 className="font-bold text-[#E8B763]">Registros ({nPlaced}/7 ubicados)</h3>
        <ul className="grid grid-cols-1 gap-1.5">
          {DAYS.map((d, i) => (
            <li key={d}>
              <button type="button" disabled={placed[i] !== null} onClick={() => setTarget(i)} className={`w-full min-h-[40px] flex justify-between px-3 rounded-lg border-2 text-left ${placed[i] !== null ? 'border-[#7ee08a]/60 bg-[#1d4a2a]/40' : tgt === i ? 'border-[#E8B763] bg-[#E8B763]/20' : 'border-white/25 bg-white/5'}`}>
                <span>{d}</span><strong className="tabular-nums">{fmtM(OFFICIAL_CM[i])} {placed[i] !== null ? '· ubicado' : ''}</strong>
              </button>
            </li>
          ))}
        </ul>
        <div className="rounded-xl bg-black/25 p-3 space-y-2">
          <p className="text-sm font-semibold">Controles alternativos (sin precisión de puntero)</p>
          <DayPicker value={prev.day} onChange={(d) => setPrev({ ...prev, day: d })} />
          <Stepper label="Nivel del punto" value={prev.cm} min={200} max={400} step={10} onChange={(c) => setPrev({ ...prev, cm: c })} />
        </div>
        <Btn kind="primary" className="w-full" disabled={(nPlaced === 7 && !practice) || placed[tgt] !== null} onClick={place}>Colocar punto de {DAYS[tgt]}</Btn>
        {done && !practice && <Btn className="w-full" onClick={() => { setPractice(true); setLocal(Array(7).fill(null)); setFb({ ok: null, text: 'Modo práctica: no modifica tu progreso.' }); }}>Practicar de nuevo</Btn>}
        {practice && <Btn className="w-full" onClick={() => setPractice(false)}>Volver a la gráfica guardada</Btn>}
        <Hints id="s2_points" hints={['Cada registro es una pareja: el día va en el eje horizontal y el nivel en el vertical.', 'Elige un registro de la lista y ubica su nivel en las líneas horizontales (cada 0,2 m; el control ajusta 0,1 m).', `Para ${DAYS[tgt]} busca la columna "${DAYS[tgt].slice(0, 3)}" y sube hasta ${fmtM(OFFICIAL_CM[tgt])}.`]} />
      </div>
    </div>
  );
}
