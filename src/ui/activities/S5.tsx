import { useEffect, useRef, useState } from 'react';
import { DAYS, DAYS_SHORT, OFFICIAL_CM, OFFICIAL_STATS, fmtM, intervalName } from '../../data/riverData';
import { closePanel, markDone, recordCheck, say, useStore } from '../../core/state';
import { audio } from '../../audio/audio';
import { getMech, setMech, useFocus, useKeys, useMech } from '../../core/mech';
import { Btn, Choice, DayPicker, Feedback, Hints, Icon, LineGraph, Shell, Stepper } from '../components';

type Fb = { ok: boolean | null; text: string };
const finish = (id: string, msg: string) => {
  markDone(id);
  audio.sfx('medal');
  say(msg);
  window.setTimeout(() => closePanel(id), 2600);
};
const DataTable = () => (
  <details className="text-sm"><summary className="cursor-pointer text-[#50C8C3] min-h-[32px] flex items-center">Tabla de datos del circuito (simulados)</summary>
    <table className="w-full mt-1"><tbody>{DAYS.map((d, i) => <tr key={d} className="border-b border-white/10"><td className="py-0.5">{d}</td><td className="text-right tabular-nums">{fmtM(OFFICIAL_CM[i])}</td></tr>)}</tbody></table>
  </details>
);
const Done = ({ id }: { id: string }) => {
  const d = useStore((s) => !!s.progress.items[id]?.done);
  return d ? <p className="text-[#7ee08a] font-semibold">Desafío completado: el mecanismo ya actúa en el escenario.</p> : null;
};


/** V3 · Publica el estado del desafío para que el 3D lo lea en cada fotograma y encuadra la cámara en el mecanismo. */
function useLive(key: string, focus: string, state: Record<string, unknown>) {
  useFocus(4, focus);
  useEffect(() => { setMech(key, { active: true }); return () => setMech(key, { active: false }); }, [key]);
  const ser = JSON.stringify(state);
  useEffect(() => { setMech(key, state); }, [ser]); // eslint-disable-line react-hooks/exhaustive-deps
}
const evt = (key: string, name: string, data: Record<string, unknown>) => setMech(key, { [name]: { seq: (getMech(key)[name]?.seq ?? 0) + 1, ...data } });

/* ---------- Desafío 1: dron de inspección y baliza ---------- */
export function C1() {
  const [day, setDay] = useState(2);
  const [alt, setAlt] = useState(300);
  const [placed, setPlaced] = useState(false);
  const [rd, setRd] = useState(0);
  const [rv, setRv] = useState(300);
  const [fb, setFb] = useState<Fb>({ ok: null, text: 'Controla el dron (flechas del teclado, botones o arrastrando en la gráfica). Coloca la baliza sobre el punto MÁS ALTO y a su altura exacta.' });
  useLive('s5c1', 'c1', { day, alt, placed });
  const ref = useRef<HTMLDivElement>(null);
  const drop = () => {
    const mx = OFFICIAL_STATS.maxIdx[0];
    const okDay = day === mx;
    const okAlt = alt === OFFICIAL_STATS.max;
    const ok = okDay && okAlt;
    evt('s5c1', 'drop', { day, alt, ok });
    recordCheck('s5_c1', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) { setPlaced(true); setFb({ ok, text: 'Baliza colocada sobre el punto más alto del circuito. Ahora registra el día y el valor en la bitácora.' }); }
    else if (!okDay) setFb({ ok, text: `La baliza quedó sobre ${DAYS[day]}, pero existe otro día con un nivel mayor. Compara los puntos de la gráfica.` });
    else setFb({ ok, text: alt > OFFICIAL_STATS.max ? 'El dron está demasiado alto: la baliza no toca el punto.' : 'El dron está demasiado bajo: la baliza quedó bajo el punto.' });
  };
  const report = () => {
    const ok = rd === OFFICIAL_STATS.maxIdx[0] && rv === OFFICIAL_STATS.max;
    recordCheck('s5_c1', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) { setFb({ ok, text: `Registro correcto: máximo en ${DAYS[rd].toLowerCase()} con ${fmtM(rv)}.` }); finish('s5_c1', 'Baliza de altura máxima activada. Mira el pico del circuito en la maqueta.'); }
    else setFb({ ok, text: 'Tu registro no coincide con el punto donde colocaste la baliza. Lee día y valor del punto marcado.' });
  };
  useKeys({ ArrowLeft: () => !placed && setDay((d) => Math.max(0, d - 1)), ArrowRight: () => !placed && setDay((d) => Math.min(6, d + 1)), ArrowUp: () => !placed && setAlt((a) => Math.min(400, a + 10)), ArrowDown: () => !placed && setAlt((a) => Math.max(200, a - 10)) });
  return (
    <Shell title="Desafío 1 · Baliza de altura máxima" subtitle="Dron de inspección" dock>
      <div ref={ref} className="outline-none grid gap-3">
        <LineGraph levels={[...OFFICIAL_CM]} showValues={false} compact onPick={placed ? undefined : (d, c) => { setDay(d); setAlt(Math.max(200, Math.min(400, c))); }} title="Perfil del circuito (vista lateral)">
          {({ sx, sy }) => (
            <g>
              <line x1={sx(day)} x2={sx(day)} y1={sy(alt)} y2={sy(200)} stroke="#E8B763" strokeDasharray="4 4" />
              <g transform={`translate(${sx(day)} ${sy(alt) - 14})`}>
                <rect x="-16" y="-5" width="32" height="10" rx="4" fill="#F3EEE0" /><circle cx="0" cy="0" r="4" fill="#50C8C3" />
                <line x1="-22" x2="-10" y1="-9" y2="-9" stroke="#50C8C3" strokeWidth="3" /><line x1="10" x2="22" y1="-9" y2="-9" stroke="#50C8C3" strokeWidth="3" />
              </g>
              {placed && <g transform={`translate(${sx(day)} ${sy(alt)})`}><polygon points="0,-4 -9,-22 9,-22" fill="#ff7a4a" stroke="#fff" /></g>}
            </g>
          )}
        </LineGraph>
        <div className="space-y-3">
          <p className="text-sm">Dron sobre <strong>{DAYS[day]}</strong> a <strong>{fmtM(alt)}</strong> de altura.</p>
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Mover el dron">
            <Btn disabled={placed} onClick={() => setDay(Math.max(0, day - 1))} title="Izquierda"><Icon name="left" /></Btn>
            <Btn disabled={placed} onClick={() => setDay(Math.min(6, day + 1))} title="Derecha"><Icon name="right" /></Btn>
            <Btn disabled={placed} onClick={() => setAlt(Math.min(400, alt + 10))} title="Subir"><Icon name="up" /></Btn>
            <Btn disabled={placed} onClick={() => setAlt(Math.max(200, alt - 10))} title="Bajar"><Icon name="down" /></Btn>
          </div>
          {!placed && <Btn kind="primary" className="w-full" onClick={drop}>Soltar baliza</Btn>}
          {placed && (
            <div className="space-y-2 rounded-xl bg-black/25 p-3">
              <p className="font-semibold">Bitácora: punto marcado por la baliza</p>
              <DayPicker value={rd} onChange={setRd} />
              <Stepper label="Valor del punto" value={rv} onChange={setRv} min={200} max={400} step={10} />
              <Btn kind="primary" onClick={report}>Registrar</Btn>
            </div>
          )}
        </div>
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      <DataTable />
      <Done id="s5_c1" />
      <Hints id="s5_c1" hints={['El punto más alto es el de mayor nivel de toda la semana.', 'Compara los siete valores sin quedarte con el primero que parezca alto.', 'Busca el pico de la gráfica: sucede entre el jueves y el sábado.']} />
    </Shell>
  );
}

/* ---------- Desafío 2: grúa y sensor de nivel mínimo ---------- */
export function C2() {
  const [day, setDay] = useState(3);
  const [down, setDown] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [rd, setRd] = useState(3);
  const [rv, setRv] = useState(300);
  const [fb, setFb] = useState<Fb>({ ok: null, text: 'Mueve el carro de la grúa sobre un día, baja el gancho y suelta el sensor en el punto de MENOR altura del circuito.' });
  useLive('s5c2', 'c2', { day, down, placed });
  useKeys({ ArrowLeft: () => { if (!placed) { setDay((d) => Math.max(0, d - 1)); setDown(false); } }, ArrowRight: () => { if (!placed) { setDay((d) => Math.min(6, d + 1)); setDown(false); } }, ArrowDown: () => { if (!placed) setDown(true); }, ArrowUp: () => { if (!placed) setDown(false); } });
  const drop = () => {
    const ok = day === OFFICIAL_STATS.minIdx[0];
    evt('s5c2', 'drop', { day, ok });
    recordCheck('s5_c2', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) { setPlaced(true); setFb({ ok, text: 'Sensor colocado en el punto de menor nivel. Registra el día y el valor.' }); }
    else setFb({ ok, text: `Ese punto (${DAYS[day]}, ${fmtM(OFFICIAL_CM[day])}) no es el más bajo: hay un día con menor nivel.` });
  };
  const report = () => {
    const ok = rd === OFFICIAL_STATS.minIdx[0] && rv === OFFICIAL_STATS.min;
    recordCheck('s5_c2', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) { setFb({ ok, text: `Registro correcto: mínimo en ${DAYS[rd].toLowerCase()} con ${fmtM(rv)}.` }); finish('s5_c2', 'Sensor de nivel mínimo instalado por la grúa.'); }
    else setFb({ ok, text: 'Lee de nuevo el día y el valor del punto donde está el sensor.' });
  };
  return (
    <Shell title="Desafío 2 · Sensor de nivel mínimo" subtitle="Grúa pórtico" dock>
      <div className="grid gap-3">
        <LineGraph levels={[...OFFICIAL_CM]} showValues={false} compact title="Perfil del circuito (vista lateral)" onPick={placed ? undefined : (d) => { setDay(d); setDown(false); }}>
          {({ sx, sy }) => (
            <g>
              <rect x={sx(0) - 20} y={26} width={sx(6) - sx(0) + 40} height={8} fill="#2a4f52" stroke="#E8B763" />
              <rect x={sx(day) - 14} y={22} width={28} height={16} rx={3} fill="#E8B763" />
              <line x1={sx(day)} x2={sx(day)} y1={38} y2={down ? sy(OFFICIAL_CM[day]) - 12 : 70} stroke="#9aa5a8" strokeWidth={3} />
              <rect x={sx(day) - 8} y={(down ? sy(OFFICIAL_CM[day]) - 12 : 70)} width={16} height={12} fill="#F3EEE0" />
              {placed && <circle cx={sx(day)} cy={sy(OFFICIAL_CM[day]) - 14} r={8} fill="#7ee08a" stroke="#fff" strokeWidth={2} />}
            </g>
          )}
        </LineGraph>
        <div className="space-y-3">
          <p className="text-sm">Carro sobre <strong>{DAYS[day]}</strong>. Gancho: <strong>{down ? 'abajo' : 'arriba'}</strong>. <span className="text-[#F3EEE0]/70">(← → mueven el carro, ↓ baja y ↑ sube el gancho)</span></p>
          {down && <p className="rounded-lg bg-black/30 border border-[#E8B763]/40 p-2 text-sm">Contacto del gancho con el riel: <strong>{DAYS[day]} · {fmtM(OFFICIAL_CM[day])}</strong>. Baja el gancho en otros días y compara antes de soltar el sensor.</p>}
          <div className="grid grid-cols-2 gap-2">
            <Btn disabled={placed} onClick={() => { setDay(Math.max(0, day - 1)); setDown(false); }}><Icon name="left" /> Mover</Btn>
            <Btn disabled={placed} onClick={() => { setDay(Math.min(6, day + 1)); setDown(false); }}>Mover <Icon name="right" /></Btn>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Btn disabled={placed || down} onClick={() => { setDown(true); audio.sfx('arm'); }}><Icon name="down" /> Bajar gancho</Btn>
            <Btn disabled={placed || !down} kind="primary" onClick={drop}>Soltar sensor</Btn>
          </div>
          {placed && (
            <div className="space-y-2 rounded-xl bg-black/25 p-3">
              <p className="font-semibold">Bitácora del sensor</p>
              <DayPicker value={rd} onChange={setRd} />
              <Stepper label="Valor del punto" value={rv} onChange={setRv} min={200} max={400} step={10} />
              <Btn kind="primary" onClick={report}>Registrar</Btn>
            </div>
          )}
        </div>
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      <DataTable />
      <Done id="s5_c2" />
      <Hints id="s5_c2" hints={['El punto de menor altura es el de menor nivel de la semana.', 'No siempre el último día es el más bajo: compara todos.', 'El mínimo ocurre al inicio de la semana.']} />
    </Shell>
  );
}

/* ---------- Desafío 3: cambio de vía ---------- */
export function C3() {
  const m3 = useMech('s5c3', { seg: 0 });
  const seg: number = m3.seg ?? 0;
  const setSeg = (i: number) => setMech('s5c3', { seg: i });
  const [switched, setSwitched] = useState(false);
  const [val, setVal] = useState(0);
  const [fb, setFb] = useState<Fb>({ ok: null, text: 'Selecciona con la palanca el intervalo de MAYOR INCREMENTO y luego calcula su variación.' });
  useLive('s5c3', 'c3', { switched });
  useKeys({ ArrowLeft: () => !switched && setSeg(Math.max(0, seg - 1)), ArrowRight: () => !switched && setSeg(Math.min(5, seg + 1)) });
  const pull = () => {
    const ok = seg === OFFICIAL_STATS.maxIncIdx;
    evt('s5c3', 'pull', { seg, ok });
    recordCheck('s5_c3', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) { setSwitched(true); setFb({ ok, text: `Vía cambiada al intervalo ${intervalName(seg)}. Calcula su variación (final − inicial).` }); }
    else {
      const v = OFFICIAL_CM[seg + 1] - OFFICIAL_CM[seg];
      setFb({ ok, text: `El intervalo ${intervalName(seg)} tiene variación ${fmtM(v, { sign: true })}. ${v <= 0 ? 'No es un incremento.' : 'Hay un incremento mayor.'}` });
    }
  };
  const calc = () => {
    const ok = val === OFFICIAL_STATS.maxIncVal;
    recordCheck('s5_c3', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) { setFb({ ok, text: `Jueves a viernes: ${fmtM(OFFICIAL_CM[4])} − ${fmtM(OFFICIAL_CM[3])} = +0,6 m.` }); finish('s5_c3', 'Cambio de vía accionado: el intervalo de mayor incremento quedó señalado.'); }
    else setFb({ ok, text: 'Recuerda: variación = valor final − valor inicial, con su signo.' });
  };
  return (
    <Shell title="Desafío 3 · Cambio de vía" subtitle="Palanca ferroviaria" dock>
      <div className="grid gap-3">
        <LineGraph levels={[...OFFICIAL_CM]} showValues compact highlight={seg} title="Seis vías posibles (tramos del circuito)" />
        <div className="space-y-3">
          <p className="font-semibold">Vía seleccionada: {intervalName(seg)}</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Seleccionar vía">
            {Array.from({ length: 6 }, (_, i) => (
              <button key={i} type="button" role="radio" aria-checked={seg === i} disabled={switched} onClick={() => { setSeg(i); audio.sfx('click'); }} className={`min-h-[48px] rounded-lg border-2 font-semibold ${seg === i ? 'border-[#E8B763] bg-[#E8B763]/25' : 'border-white/25 bg-white/5'} disabled:opacity-50`}>{DAYS_SHORT[i]}→{DAYS_SHORT[i + 1]}</button>
            ))}
          </div>
          {!switched && <Btn kind="primary" className="w-full" onClick={pull}>Accionar palanca</Btn>}
          {switched && (
            <div className="space-y-2 rounded-xl bg-black/25 p-3">
              <Stepper label="Variación del intervalo seleccionado" value={val} onChange={setVal} min={-100} max={100} step={10} signed />
              <Btn kind="primary" onClick={calc}>Comprobar variación</Btn>
            </div>
          )}
        </div>
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      <Done id="s5_c3" />
      <Hints id="s5_c3" hints={['Un incremento es una variación positiva. Busca la mayor.', 'Calcula (final − inicial) de los intervalos que suben y compáralas.', 'Dos intervalos suben mucho; uno de ellos tiene +0,5 m y otro más. Mira cerca del viernes.']} />
    </Shell>
  );
}

/* ---------- Desafío 4: puente hidráulico ---------- */
export function C4() {
  const [ext, setExt] = useState(320);
  const [fixed, setFixed] = useState(false);
  const [kind, setKind] = useState<string | null>(null);
  const [val, setVal] = useState(0);
  const [fb, setFb] = useState<Fb>({ ok: null, text: 'El tramo entre sábado y domingo está roto. Ajusta el pistón hasta que el extremo del puente quede en el nivel del domingo (consulta los datos).' });
  useLive('s5c4', 'c4', { ext, fixed });
  useKeys({ ArrowUp: () => !fixed && setExt((e) => Math.min(400, e + 10)), ArrowDown: () => !fixed && setExt((e) => Math.max(200, e - 10)) });
  const apply = () => {
    const ok = ext === OFFICIAL_CM[6];
    evt('s5c4', 'roll', { ok, ext });
    recordCheck('s5_c4', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) { setFixed(true); setFb({ ok, text: 'Pistón calibrado: el puente conecta con el nivel del domingo. Ahora interpreta el tramo reparado.' }); }
    else setFb({ ok, text: ext > OFFICIAL_CM[6] ? `El extremo (${fmtM(ext)}) queda más alto que el nivel del domingo.` : `El extremo (${fmtM(ext)}) queda más bajo que el nivel del domingo.` });
  };
  const verify = () => {
    const ok = kind === 'disminucion' && val === OFFICIAL_CM[6] - OFFICIAL_CM[5];
    recordCheck('s5_c4', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) { setFb({ ok, text: 'El tramo descendente tiene una disminución de 0,5 m; su variación es −0,5 m (2,7 − 3,2).' }); finish('s5_c4', 'Puente hidráulico reparado: el tramo sábado–domingo vuelve a estar en servicio.'); }
    else setFb({ ok, text: kind !== 'disminucion' ? 'El tramo baja de sábado a domingo: es una disminución.' : 'Calcula 2,7 − 3,2 y conserva el signo negativo.' });
  };
  const lv: (number | null)[] = [...OFFICIAL_CM.slice(0, 6), null];
  return (
    <Shell title="Desafío 4 · Puente hidráulico" subtitle="Pistón del segmento sábado–domingo" dock>
      <div className="grid gap-3">
        <LineGraph levels={lv} showValues compact title="Perfil con el puente roto" yMin={200} yMax={400}>
          {({ sx, sy }) => (
            <g>
              <line x1={sx(5)} y1={sy(OFFICIAL_CM[5])} x2={sx(6)} y2={sy(ext)} stroke={fixed ? '#7ee08a' : '#ff9a6a'} strokeWidth={5} strokeDasharray={fixed ? undefined : '8 6'} />
              <circle cx={sx(6)} cy={sy(ext)} r={8} fill={fixed ? '#7ee08a' : '#ff9a6a'} stroke="#071b1d" strokeWidth={2} />
              <rect x={sx(6) - 8} y={sy(ext) + 8} width={16} height={Math.max(0, sy(200) - sy(ext) - 8)} fill="#9aa5a8" opacity={0.7} />
            </g>
          )}
        </LineGraph>
        <div className="space-y-3">
          <Stepper label="Extensión del pistón (altura del extremo)" value={ext} onChange={setExt} min={200} max={400} step={10} disabled={fixed} />
          {!fixed && <Btn kind="primary" className="w-full" onClick={apply}>Aplicar presión hidráulica</Btn>}
          {fixed && (
            <div className="space-y-2 rounded-xl bg-black/25 p-3">
              <Choice value={kind} onChange={setKind} label="El tramo reparado representa una…" options={[{ v: 'aumento', label: 'Aumento' }, { v: 'disminucion', label: 'Disminución' }, { v: 'sin', label: 'Sin variación' }]} />
              <Stepper label="Variación del tramo (domingo − sábado)" value={val} onChange={setVal} min={-100} max={100} step={10} signed />
              <Btn kind="primary" onClick={verify} disabled={!kind}>Comprobar</Btn>
            </div>
          )}
        </div>
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      <DataTable />
      <Done id="s5_c4" />
      <Hints id="s5_c4" hints={['El pistón debe llevar el extremo hasta el valor que tiene el domingo en la tabla.', 'Domingo = 2,7 m. El sábado era 3,2 m.', 'Variación = 2,7 − 3,2 = −0,5 m: el signo negativo indica disminución.']} />
    </Shell>
  );
}

/* ---------- Desafío 5: núcleo ---------- */
export function C5() {
  const [a, setA] = useState(300);
  const [b, setB] = useState(300);
  const [set, setSet] = useState(false);
  const [diff, setDiff] = useState(0);
  const [interp, setInterp] = useState<string | null>(null);
  const [fb, setFb] = useState<Fb>({ ok: null, text: 'Lleva el regulador A al nivel MÁXIMO y el regulador B al nivel MÍNIMO de la semana. Después calcula su diferencia.' });
  useLive('s5c5', 'c5', { a, b, set });
  const cal = () => {
    const okA = a === OFFICIAL_STATS.max;
    const okB = b === OFFICIAL_STATS.min;
    const ok = okA && okB;
    recordCheck('s5_c5', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) { setSet(true); setFb({ ok, text: 'Reguladores calibrados en el máximo y el mínimo. Ahora determina la diferencia e interprétala.' }); }
    else setFb({ ok, text: `${okA ? '' : `El regulador A (${fmtM(a)}) no está en el nivel máximo. `}${okB ? '' : `El regulador B (${fmtM(b)}) no está en el nivel mínimo.`}` });
  };
  const verify = () => {
    const ok = diff === OFFICIAL_STATS.range && interp === 'rango';
    recordCheck('s5_c5', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) { setFb({ ok, text: 'Rango = máximo − mínimo = 3,6 m − 2,4 m = 1,2 m: el nivel más alto superó al más bajo en 1,2 m durante la semana.' }); finish('s5_c5', 'Núcleo calibrado. El rango semanal es de 1,2 metros.'); }
    else setFb({ ok, text: diff !== OFFICIAL_STATS.range ? 'La diferencia es máximo − mínimo.' : 'Piensa qué compara la diferencia entre máximo y mínimo: no es un cambio día a día ni un promedio.' });
  };
  return (
    <Shell title="Desafío 5 · Calibración del núcleo" subtitle="Dos reguladores: máximo y mínimo" dock>
      <div className="grid gap-3">
        <LineGraph levels={[...OFFICIAL_CM]} showValues compact title="Perfil del circuito">
          {({ sx, sy, W }) => (
            <g>
              <line x1={sx(0)} x2={W - 20} y1={sy(a)} y2={sy(a)} stroke="#ff9a6a" strokeWidth={3} strokeDasharray="8 5" />
              <line x1={sx(0)} x2={W - 20} y1={sy(b)} y2={sy(b)} stroke="#9fe8e4" strokeWidth={3} strokeDasharray="8 5" />
              <text x={W - 24} y={sy(a) - 6} textAnchor="end" fontSize="13" fill="#ff9a6a" fontWeight={700}>A · {fmtM(a)}</text>
              <text x={W - 24} y={sy(b) + 16} textAnchor="end" fontSize="13" fill="#9fe8e4" fontWeight={700}>B · {fmtM(b)}</text>
            </g>
          )}
        </LineGraph>
        <div className="space-y-3">
          <Stepper label="Regulador A (nivel máximo)" value={a} onChange={setA} min={200} max={400} step={10} disabled={set} />
          <Stepper label="Regulador B (nivel mínimo)" value={b} onChange={setB} min={200} max={400} step={10} disabled={set} />
          {!set && <Btn kind="primary" className="w-full" onClick={cal}>Calibrar reguladores</Btn>}
          {set && (
            <div className="space-y-2 rounded-xl bg-black/25 p-3">
              <Stepper label="Diferencia A − B" value={diff} onChange={setDiff} min={0} max={200} step={10} />
              <Choice value={interp} onChange={setInterp} label="Interpretación" options={[
                { v: 'rango', label: 'El nivel más alto superó al más bajo en esa cantidad durante la semana' },
                { v: 'subio', label: 'El río subió esa cantidad en toda la semana' },
                { v: 'prom', label: 'Ese es el nivel promedio del río' },
              ]} />
              <Btn kind="primary" disabled={!interp} onClick={verify}>Comprobar</Btn>
            </div>
          )}
        </div>
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      <DataTable />
      <Done id="s5_c5" />
      <Hints id="s5_c5" hints={['Primero identifica el mayor y el menor de los siete valores.', 'El mayor es de viernes y el menor de lunes.', 'Diferencia = 3,6 − 2,4. Esa cantidad se llama rango.']} />
    </Shell>
  );
}
