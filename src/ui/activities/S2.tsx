import { useEffect, useState } from 'react';
import { coordinateMatches } from '../../data/fusion61';
import { DAYS, DAYS_SHORT, OFFICIAL_CM, fmtM } from '../../data/riverData';
import { getMech, setMech, useFocus, useKeys } from '../../core/mech';
import { markDone, patchProgress, recordCheck, useStore, say, isDone, closePanel } from '../../core/state';
import { audio } from '../../audio/audio';
import { Btn, Choice, DayPicker, Feedback, Hints, Icon, LineGraph, Shell, Stepper, useDone } from '../components';

export function S2Panel() {
  const axesDone = useDone('s2_axes');
  const pointsDone = useDone('s2_points');
  const [tab, setTab] = useState<'axes' | 'points'>(axesDone ? 'points' : 'axes');
  return (
    <Shell title="Taller de coordenadas" subtitle={tab === 'points' ? 'Ubica cada pieza del riel: los brazos ejecutan tu decisión' : 'Ejes, unidades y construcción de la gráfica de línea'} dock help="El primer valor corresponde al día y el segundo a la altura en metros.">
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
  const [probe, setProbe] = useState<{ day: number; cm: number }>({ day: 0, cm: 260 });
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Toca directamente sobre el eje horizontal en el plano.' });
  const prompts = [
    '1/5 · Toca el EJE HORIZONTAL en la gráfica.',
    '2/5 · Toca el EJE VERTICAL en la gráfica.',
    '3/5 · Asigna la etiqueta correcta al eje vertical:',
    '4/5 · Asigna la magnitud del eje horizontal:',
    '5/5 · Ubica directamente el punto (Mié; 3,3 m) en el plano:',
  ];
  const advance = (ok: boolean, good: string, bad: string) => {
    recordCheck('s2_axes', ok);
    audio.sfx(ok ? 'ok' : 'err');
    setFb({ ok, text: ok ? good : bad });
    if (ok) {
      if (step === 4) { markDone('s2_axes'); say('Ejes listos. Ahora ensambla los siete puntos.'); onDone(); } else setStep(step + 1);
    }
  };
  const onAxis = (a: 'x' | 'y') => {
    setAxis(a);
    if (step === 0) advance(a === 'x', 'Eje horizontal identificado: representa el tiempo.', 'Ese es el eje vertical. El horizontal corre de izquierda a derecha.');
    else if (step === 1) advance(a === 'y', 'Eje vertical identificado: mide el nivel del agua.', 'Ese es el eje horizontal. El vertical sube de abajo hacia arriba.');
  };
  return (
    <div className="space-y-3">
      <LineGraph
        levels={step < 4 ? [...OFFICIAL_CM] : Array(7).fill(null)}
        showValues={false}
        onAxis={step < 2 ? onAxis : undefined}
        axisMark={axis}
        preview={step === 4 ? probe : null}
        onPick={step === 4 ? (d, c) => setProbe({ day: d, cm: Math.max(200, Math.min(400, c)) }) : undefined}
        compact
        title="Plano cartesiano interactivo"
        textAlt
      />
      <h3 className="text-sm sm:text-base font-bold text-[#E8B763]" aria-live="polite">{prompts[step]}</h3>
      {step < 2 && <div className="flex gap-2"><Btn onClick={() => onAxis('x')}>Eje horizontal</Btn><Btn onClick={() => onAxis('y')}>Eje vertical</Btn></div>}
      {step === 2 && (
        <div className="grid grid-cols-3 gap-2">
          {[{ v: 'm', l: 'Metros (m)' }, { v: 'd', l: 'Días' }, { v: 'km', l: 'km/h' }].map((b) => (
            <Btn key={b.v} onClick={() => advance(b.v === 'm', 'Correcto: el nivel se mide en metros (m).', 'Observa la escala vertical: 2,0 · 3,0 · 4,0 metros.')}>{b.l}</Btn>
          ))}
        </div>
      )}
      {step === 3 && (
        <div className="grid grid-cols-2 gap-2">
          {[{ v: 'dias', l: 'Días de la semana' }, { v: 'nivel', l: 'Altura en metros' }].map((b) => (
            <Btn key={b.v} onClick={() => advance(b.v === 'dias', 'Exacto: Lun a Dom avanzan por el eje horizontal.', 'Los nombres Lun, Mar, Mié… están en el eje horizontal.')}>{b.l}</Btn>
          ))}
        </div>
      )}
      {step === 4 && (
        <div className="space-y-2">
          <p className="text-xs text-[#50C8C3]" style={{ fontFamily: 'var(--font-mono)' }}>Cursor: ({DAYS_SHORT[probe.day]}; {fmtM(probe.cm, { unit: false })} m)</p>
          <DayPicker value={probe.day} onChange={(day) => setProbe((p) => ({ ...p, day }))} />
          <Stepper label="Altura (metros)" value={probe.cm} min={200} max={400} step={10} onChange={(cm) => setProbe((p) => ({ ...p, cm }))} />
          <Btn kind="primary" className="w-full" onClick={() => advance(coordinateMatches(probe.day, probe.cm, 2, OFFICIAL_CM[2]), '¡Coordenada exacta! (Mié; 3,3 m).', probe.day !== 2 ? 'Revisa el día en el eje horizontal: busca Mié.' : 'El día es Mié, ajusta la altura vertical a 3,3 m.')}>Comprobar ubicación</Btn>
        </div>
      )}
      <Feedback ok={fb.ok} text={fb.text} />
      {done && <p className="text-[#7ee08a] font-semibold text-sm">Ejes y escala completados.</p>}
      <Hints id="s2_axes" hints={['Eje horizontal = días (izquierda a derecha); eje vertical = metros (abajo a arriba).', 'Una coordenada es (día; nivel).', 'En el paso 5 toca la columna Mié a la altura 3,3 m.']} />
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
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Lee el registro del sensor, mueve el cursor ámbar a su día y a su nivel y pulsa «Colocar pieza». Mira el taller: los brazos actuarán según tu decisión.' });
  useFocus(1, 'coords');
  // el escenario 3D lee el cursor en cada fotograma
  useEffect(() => { setMech('s2', { active: true }); return () => setMech('s2', { active: false }); }, []);
  useEffect(() => { setMech('s2', { day: prev.day, cm: prev.cm }); }, [prev]);
  const mv = (dd: number, dc: number) => setPrev((c) => ({ day: Math.max(0, Math.min(6, c.day + dd)), cm: Math.max(200, Math.min(400, c.cm + dc)) }));
  const nPlaced = placed.filter((v) => v !== null).length;
  const blocked = (nPlaced === 7 && !practice) || placed[tgt] !== null;
  const place = () => {
    if (blocked) return;
    const ok = prev.day === tgt && prev.cm === OFFICIAL_CM[tgt];
    if (!practice) recordCheck('s2_points', ok);
    audio.sfx(ok ? 'place' : 'err');
    setMech('s2', { attempt: { seq: (getMech('s2').attempt?.seq ?? 0) + 1, day: prev.day, cm: prev.cm, ok, target: tgt } });
    if (!ok) {
      const what = `Pusiste la pieza en (${DAYS_SHORT[prev.day]}; ${fmtM(prev.cm, { unit: false })} m)`;
      if (prev.day !== tgt) setFb({ ok, text: `${what}: la columna es la del ${DAYS[prev.day].toLowerCase()}, pero este registro es del ${DAYS[tgt].toLowerCase()}. El brazo la llevó al sitio equivocado y la retiró; el eje horizontal es el que identifica el día.` });
      else setFb({ ok, text: `${what}: el día es correcto, pero ${prev.cm > OFFICIAL_CM[tgt] ? 'quedó demasiado alta' : 'quedó demasiado baja'} (el registro es ${fmtM(OFFICIAL_CM[tgt])}). El brazo la dejó desalineada en el riel y tuvo que retirarla; mira cuántas líneas de la escala (cada 0,2 m) te separan del valor.` });
      return;
    }
    setFb({ ok, text: practice ? `Punto de ${DAYS[tgt]} bien ubicado.` : `(${DAYS_SHORT[tgt]}; ${fmtM(OFFICIAL_CM[tgt], { unit: false })} m) correcto. Un brazo robótico toma la pieza del depósito, la transporta y la ensambla en esa posición del riel.` });
    setTarget(null);
    if (practice) setLocal(local.map((v, i) => (i === tgt ? OFFICIAL_CM[tgt] : v)));
    else {
      patchProgress((pr) => ({ s2Points: pr.s2Points.map((b, i) => (i === tgt ? true : b)), s2Values: pr.s2Values.map((v, i) => (i === tgt ? OFFICIAL_CM[tgt] : v)) }));
      if (nPlaced + 1 === 7) {
        markDone('s2_points');
        say('Gráfica completa. El circuito se ensambla: la compuerta se abrirá cuando terminen los brazos.');
        window.setTimeout(() => closePanel('s2_console'), 2600);
      }
    }
  };
  useKeys({ ArrowLeft: () => mv(-1, 0), ArrowRight: () => mv(1, 0), ArrowUp: () => mv(0, 10), ArrowDown: () => mv(0, -10) });
  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-black/30 border border-[#E8B763]/40 p-3 text-sm space-y-1">
        <p className="font-bold text-[#E8B763]">Registro del sensor n.º {tgt + 1}</p>
        <p>{DAYS[tgt]} · nivel <strong>{fmtM(OFFICIAL_CM[tgt])}</strong> → se escribe como la pareja <strong>({DAYS_SHORT[tgt]}; {fmtM(OFFICIAL_CM[tgt], { unit: false })} m)</strong>.</p>
        <p className="text-[#F3EEE0]/80">Eje horizontal = día (1 división = 1 día). Eje vertical = nivel del agua en metros (m). El primer valor de la pareja se lee en el horizontal; el segundo, en el vertical. Cada pieza de riel ensambla una de estas parejas.</p>
      </div>
      <div className="rounded-xl bg-black/25 p-3 space-y-2">
        <p className="text-sm font-semibold">Cursor: ({DAYS_SHORT[prev.day]}; {fmtM(prev.cm, { unit: false })} m) <span className="font-normal text-[#F3EEE0]/70">· flechas ← → cambian el día, ↑ ↓ el nivel (±0,1 m)</span></p>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Mover el cursor de coordenadas">
          <Btn onClick={() => mv(-1, 0)} title="Día anterior"><Icon name="left" /></Btn>
          <Btn onClick={() => mv(1, 0)} title="Día siguiente"><Icon name="right" /></Btn>
          <Btn onClick={() => mv(0, 10)} title="Subir 0,1 m"><Icon name="up" /></Btn>
          <Btn onClick={() => mv(0, -10)} title="Bajar 0,1 m"><Icon name="down" /></Btn>
        </div>
        <DayPicker value={prev.day} onChange={(d) => setPrev({ ...prev, day: d })} />
        <Stepper label="Nivel del punto" value={prev.cm} min={200} max={400} step={10} onChange={(c) => setPrev({ ...prev, cm: c })} />
      </div>
      <Btn kind="primary" className="w-full" disabled={blocked} onClick={place}>Colocar pieza de {DAYS[tgt]}</Btn>
      <Feedback ok={fb.ok} text={fb.text} />
      <LineGraph levels={placed} yMin={200} yMax={400} yStep={20} showValues showVars={nPlaced > 1} compact preview={nPlaced < 7 || practice ? prev : null} onPick={(d, c) => setPrev({ day: d, cm: Math.max(200, Math.min(400, c)) })} title="Gráfica en construcción (toca para mover el cursor)" />
      <h3 className="font-bold text-[#E8B763]">Registros ({nPlaced}/7 ubicados)</h3>
      <ul className="grid grid-cols-2 gap-1.5">
        {DAYS.map((d, i) => (
          <li key={d}>
            <button type="button" disabled={placed[i] !== null} onClick={() => setTarget(i)} className={`w-full min-h-[40px] flex justify-between px-2 rounded-lg border-2 text-left text-sm ${placed[i] !== null ? 'border-[#7ee08a]/60 bg-[#1d4a2a]/40' : tgt === i ? 'border-[#E8B763] bg-[#E8B763]/20' : 'border-white/25 bg-white/5'}`}>
              <span>{d.slice(0, 3)}</span><strong className="tabular-nums">{fmtM(OFFICIAL_CM[i], { unit: false })}{placed[i] !== null ? ' ✓' : ''}</strong>
            </button>
          </li>
        ))}
      </ul>
      {done && !practice && <Btn className="w-full" onClick={() => { setPractice(true); setLocal(Array(7).fill(null)); setFb({ ok: null, text: 'Modo práctica: no modifica tu progreso.' }); }}>Practicar de nuevo</Btn>}
      {practice && <Btn className="w-full" onClick={() => setPractice(false)}>Volver a la gráfica guardada</Btn>}
      <Hints id="s2_points" hints={['Cada registro es una pareja: el día va en el eje horizontal y el nivel en el vertical.', 'Elige un registro de la lista y ubica su nivel en las líneas horizontales (cada 0,2 m; el cursor avanza de 0,1 m en 0,1 m).', `Para ${DAYS[tgt]} busca la columna "${DAYS[tgt].slice(0, 3)}" y sube hasta ${fmtM(OFFICIAL_CM[tgt])}.`]} />
    </div>
  );
}
