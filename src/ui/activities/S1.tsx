import { useRef, useState } from 'react';
import { RULER_HEIGHT, recordsInOrder, rulerCmAtY, rulerYAtCm } from '../../data/fusion61';
import { DAYS, OFFICIAL_CM, fmtM, trendOf, trendLabel, variation } from '../../data/riverData';
import { markDone, recordCheck, useStore, say, getState, isDone, STATION_ITEMS, closePanel } from '../../core/state';
import { audio } from '../../audio/audio';
import { useFocus } from '../../core/mech';
import { Btn, Feedback, Hints, Shell, Stepper, Icon, useDone } from '../components';
import { game } from '../../game/session';

function Column({ cm, label, tone }: { cm: number; label: string; tone: string }) {
  const H = 190;
  const h = (cm / 450) * H;
  return (
    <svg viewBox="0 0 130 245" className="min-w-0 w-24 sm:w-36" role="img" aria-label={`${label}: ${fmtM(cm)}`}>
      <rect x="28" y="10" width="72" height={H} rx="6" fill="#071b1d" stroke="#9fe8e4" strokeWidth="2" />
      <rect x="30" y={10 + H - h} width="68" height={h} fill={tone} opacity="0.88" />
      {[1, 2, 3, 4].map((m) => (
        <g key={m}><line x1="28" x2="38" y1={10 + H - (m * 100 / 450) * H} y2={10 + H - (m * 100 / 450) * H} stroke="#F3EEE0" /><text x="24" y={14 + H - (m * 100 / 450) * H} fontSize="11" textAnchor="end" fill="#F3EEE0">{m}</text></g>
      ))}
      <text x="64" y="224" textAnchor="middle" fontSize="14" fontWeight="700" fill="#F3EEE0">{label}</text>
      <text x="64" y="241" textAnchor="middle" fontSize="13" fill="#E8B763">{fmtM(cm)}</text>
    </svg>
  );
}

const PAIRS: [number, number][] = [[0, 1], [2, 3], [5, 6]];

export function SensorPanel() {
  const done = useDone('s1_sensor');
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<'aumento' | 'disminucion' | 'sin-variacion' | null>(null);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Inclina la aguja comparadora según la altura de las dos columnas.' });
  const [finished, setFinished] = useState(false);
  useFocus(0, 'sensor');
  const [a, b] = PAIRS[i];
  const v = variation(OFFICIAL_CM[a], OFFICIAL_CM[b]);
  const check = () => {
    if (!ans) return;
    const ok = ans === trendOf(v);
    recordCheck('s1_sensor', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) {
      setFb({ ok, text: `${fmtM(OFFICIAL_CM[a])} → ${fmtM(OFFICIAL_CM[b])}: ${trendLabel(trendOf(v)).toLowerCase()} de ${fmtM(Math.abs(v))}.` });
      if (i === PAIRS.length - 1) {
        markDone('s1_sensor');
        setFinished(true);
        say('Sensor calibrado.');
      }
    } else setFb({ ok, text: 'Mira el nivel de la segunda columna respecto a la primera.' });
  };
  const tilts: { v: 'aumento' | 'disminucion' | 'sin-variacion'; sym: string; label: string }[] = [
    { v: 'aumento', sym: '↗', label: 'Subió' },
    { v: 'sin-variacion', sym: '→', label: 'Igual' },
    { v: 'disminucion', sym: '↘', label: 'Bajó' },
  ];
  return (
    <Shell title="Sensor de nivel" subtitle={`Comparación ${i + 1} de ${PAIRS.length}`} dock theme="terminal" help="Compara la columna izquierda (día inicial) con la derecha (día final) moviendo el selector de pendiente.">
      <div className="flex items-center justify-center gap-3 sm:gap-6 bg-black/30 rounded-lg p-3">
        <Column cm={OFFICIAL_CM[a]} label={DAYS[a]} tone="#50C8C3" />
        <div className="flex flex-col items-center gap-1">
          <span className="text-2xl font-black text-[#E8B763]" aria-hidden="true">{ans === 'aumento' ? '↗' : ans === 'disminucion' ? '↘' : '→'}</span>
          <span className="text-[11px] text-[#F3EEE0]/75">sonda</span>
        </div>
        <Column cm={OFFICIAL_CM[b]} label={DAYS[b]} tone="#E8B763" />
      </div>
      <div role="radiogroup" aria-label={`Cambio del ${DAYS[a]} al ${DAYS[b]}`} className="grid grid-cols-3 gap-2">
        {tilts.map((t) => (
          <button key={t.v} type="button" role="radio" aria-checked={ans === t.v} disabled={finished || fb.ok === true} onClick={() => { audio.sfx('click'); setAns(t.v); }}
            className={`min-h-[52px] rounded-lg border-2 font-bold flex flex-col items-center justify-center transition ${ans === t.v ? 'border-[#E8B763] bg-[#E8B763]/20 text-[#E8B763]' : 'border-white/25 bg-white/5 hover:bg-white/10'}`}>
            <span className="text-xl leading-none">{t.sym}</span>
            <span className="text-xs mt-1">{t.label}</span>
          </button>
        ))}
      </div>
      <div className="flex gap-2 flex-wrap">
        <Btn kind="primary" disabled={!ans || finished || fb.ok === true} onClick={check}>Validar lectura</Btn>
        {fb.ok && i < PAIRS.length - 1 && <Btn kind="ok" onClick={() => { setI(i + 1); setAns(null); setFb({ ok: null, text: 'Siguiente par.' }); }}>Siguiente <Icon name="right" /></Btn>}
        {(finished || done) && <Btn onClick={() => { setI(0); setAns(null); setFinished(false); setFb({ ok: null, text: 'Práctica reiniciada.' }); }}>Repetir</Btn>}
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      {(finished || done) && <p className="text-[#7ee08a] font-semibold text-sm">Sensor calibrado.</p>}
      <Hints id="s1_sensor" hints={['Compara el valor final (derecha) con el inicial (izquierda).', `Inicial: ${fmtM(OFFICIAL_CM[a])} · Final: ${fmtM(OFFICIAL_CM[b])}.`, 'Mayor = subió; menor = bajó.']} />
    </Shell>
  );
}

const READS = [3, 5];
export function RulerPanel() {
  const done = useDone('s1_ruler');
  const [k, setK] = useState(0);
  const [val, setVal] = useState(200);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Toca o arrastra sobre la regla graduada para alinear tu marca con el nivel del agua.' });
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState(false);
  useFocus(0, 'ruler');
  const idx = READS[k];
  const target = OFFICIAL_CM[idx];
  const H = RULER_HEIGHT;
  const y = rulerYAtCm;
  const pickY = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return;
    const pt = svg.createSVGPoint(); pt.x = clientX; pt.y = clientY;
    const sy = pt.matrixTransform(matrix.inverse()).y;
    const cm = rulerCmAtY(sy);
    setVal(cm); setFb({ ok: null, text: "Ajusta y registra tu lectura." });
  };
  const check = () => {
    const ok = val === target;
    recordCheck('s1_ruler', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) {
      setFb({ ok, text: `Lectura exacta: ${DAYS[idx]} = ${fmtM(target)}.` });
      if (k === READS.length - 1) markDone('s1_ruler');
    } else setFb({ ok, text: val > target ? 'Tu mira está por encima del agua. Baja 0,1 m por marca.' : 'Tu mira está por debajo del agua. Sube hasta el borde blanco.' });
  };
  return (
    <Shell title="Regla graduada" subtitle={`Lectura ${k + 1}/${READS.length} · ${DAYS[idx]}`} dock theme="notebook" help="Las marcas largas indican metros o medios metros; cada marca corta vale 0,1 m. Puedes tocar la regla directamente o usar los botones + y −.">
      <div className="grid grid-cols-1 min-[390px]:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-3 items-center">
        <svg ref={svgRef} viewBox="0 0 220 340" className="w-full max-h-[260px] bg-black/30 rounded-lg cursor-ns-resize touch-none" role="img" aria-label={`Regla con agua en ${fmtM(target)}`}
          onPointerDown={(e) => { setDrag(true); e.currentTarget.setPointerCapture?.(e.pointerId); pickY(e.clientX, e.clientY); }}
          onPointerMove={(e) => drag && pickY(e.clientX, e.clientY)} onPointerUp={() => setDrag(false)} onPointerCancel={() => setDrag(false)}>
          <rect x="78" y="20" width="54" height={H} fill="#f3eee0" />
          {Array.from({ length: 31 }, (_, i) => 150 + i * 10).map((cm) => (
            <g key={cm}>
              <line x1="78" x2={cm % 100 === 0 ? 114 : cm % 50 === 0 ? 104 : 94} y1={y(cm)} y2={y(cm)} stroke="#122d30" strokeWidth={cm % 100 === 0 ? 3 : 1.5} />
              {cm % 50 === 0 && <text x="72" y={y(cm) + 5} textAnchor="end" fontSize="13" fill="#F3EEE0">{(cm / 100).toFixed(1).replace('.', ',')}</text>}
            </g>
          ))}
          <rect x="132" y={y(target)} width="62" height={20 + H - y(target)} fill="#50C8C3" opacity="0.72" />
          <line x1="132" x2="198" y1={y(target)} y2={y(target)} stroke="#fff" strokeWidth="3" />
          <line x1="30" x2="132" y1={y(val)} y2={y(val)} stroke="#E8B763" strokeWidth="3" strokeDasharray="5 3" />
          <circle cx="30" cy={y(val)} r="6" fill="#E8B763" />
        </svg>
        <div className="space-y-3">
          <Stepper label="Mira (metros)" value={val} onChange={(v) => { setVal(v); setFb({ ok: null, text: "Ajusta y registra tu lectura." }); }} min={150} max={450} step={10} />
          <div className="flex gap-2 flex-wrap">
            <Btn kind="primary" className="w-full" disabled={fb.ok === true} onClick={check}>Registrar</Btn>
            {fb.ok && k < READS.length - 1 && <Btn kind="ok" className="w-full" onClick={() => { setK(k + 1); setVal(200); setFb({ ok: null, text: 'Siguiente medición.' }); }}>Siguiente <Icon name="right" /></Btn>}
          </div>
        </div>
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      {done && <p className="text-[#7ee08a] font-semibold text-sm">Regla completada.</p>}
      <Hints id="s1_ruler" hints={['Alinea la línea punteada dorada con el borde blanco del agua.', 'Cada marca corta equivale a 0,1 m.', `El agua está entre ${(Math.floor(target / 50) * 0.5).toFixed(1).replace('.', ',')} m y ${((Math.floor(target / 50) + 1) * 0.5).toFixed(1).replace('.', ',')} m.`]} />
    </Shell>
  );
}

const SHUFFLE = [4, 0, 6, 2, 5, 1, 3];
export function RecordsPanel() {
  const done = useDone('s1_records');
  const [slots, setSlots] = useState<number[]>([]);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Toca cada tarjeta desordenada para armar la tabla semanal en orden cronológico.' });
  useFocus(0, 'records');
  const rest = SHUFFLE.filter((i) => !slots.includes(i));
  const check = () => {
    const bad = slots.findIndex((d, p) => d !== p);
    const ok = recordsInOrder(slots);
    recordCheck('s1_records', ok);
    audio.sfx(ok ? 'page' : 'err');
    if (ok) {
      setFb({ ok, text: 'Tabla semanal ordenada: de lunes a domingo (tiempo de izquierda a derecha).' });
      markDone('s1_records');
    } else setFb({ ok, text: `Revisa la fila ${bad + 1}: ahí debe ir el día ${bad + 1} de la semana.` });
  };
  const card = (i: number, onClick: () => void, label: string) => (
    <button key={i} type="button" onClick={() => { audio.sfx('click'); onClick(); }} aria-label={label} className="min-h-[46px] text-left px-2.5 py-1.5 rounded-lg border-2 border-[#E8B763]/60 bg-[#E8B763]/10 hover:bg-[#E8B763]/25 flex justify-between items-center gap-2 text-sm">
      <span className="font-bold">{DAYS[i].slice(0, 3)}</span><span className="tabular-nums text-[#50C8C3] font-semibold">{fmtM(OFFICIAL_CM[i])}</span>
    </button>
  );
  return (
    <Shell title="Libreta de registros" subtitle="Construye la tabla semanal cronológica" dock theme="notebook" help="Toca las tarjetas desordenadas para ubicarlas de lunes (1) a domingo (7). Toca una fila ocupada para retirarla.">
      <div className="grid grid-cols-1 min-[390px]:grid-cols-2 gap-3">
        <div>
          <h3 className="text-xs uppercase tracking-wider text-[#E8B763] mb-1.5">Sin ordenar</h3>
          <div className="grid gap-1.5">{rest.map((i) => card(i, () => { setSlots([...slots, i]); setFb({ ok: null, text: "Revisa el orden de los días." }); }, `Añadir ${DAYS[i]} ${fmtM(OFFICIAL_CM[i])}`))}{rest.length === 0 && <p className="text-xs text-white/60">Todas colocadas.</p>}</div>
        </div>
        <div>
          <h3 className="text-xs uppercase tracking-wider text-[#50C8C3] mb-1.5">Tabla semanal</h3>
          <ol className="grid gap-1.5">
            {Array.from({ length: 7 }, (_, p) => (
              <li key={p} className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded bg-white/15 grid place-items-center font-bold text-xs">{p + 1}</span>
                {slots[p] !== undefined ? <div className="flex-1">{card(slots[p], () => { setSlots(slots.filter((_, pos) => pos !== p)); setFb({ ok: null, text: "Revisa el orden de los días." }); }, `Quitar ${DAYS[slots[p]]}`)}</div> : <div className="flex-1 min-h-[46px] rounded-lg border border-dashed border-white/25 grid place-items-center text-white/40 text-xs">vacío</div>}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="flex gap-2 flex-wrap">
        <Btn kind="primary" disabled={slots.length < 7 || fb.ok === true} onClick={check}>Validar tabla</Btn>
        <Btn onClick={() => { setSlots([]); setFb({ ok: null, text: 'Tabla reiniciada.' }); }}>Reiniciar</Btn>
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      {done && <p className="text-[#7ee08a] font-semibold text-sm">Tabla registrada en la libreta.</p>}
      <Hints id="s1_records" hints={['Empieza por el lunes.', 'Sigue día tras día hasta el domingo.', 'Orden: Lun, Mar, Mié, Jue, Vie, Sáb, Dom.']} />
    </Shell>
  );
}

export function TerminalPanel() {
  const p = useStore((s) => s.progress);
  const done = isDone(p, 's1_terminal');
  const [sel, setSel] = useState<string[]>([]);
  const [knows, setKnows] = useState(done);
  const [loadedRows, setLoadedRows] = useState(done ? 7 : 0);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Conecta los 3 campos indispensables de telemetría para cargar los datos.' });
  useFocus(0, 'terminal');
  const opts = [
    { v: 'val', label: 'Nivel medido', ok: true },
    { v: 'tiempo', label: 'Día / tiempo', ok: true },
    { v: 'unid', label: 'Unidad (m)', ok: true },
    { v: 'color', label: 'Color de camisa', ok: false },
    { v: 'azar', label: 'Número al azar', ok: false },
  ];
  const toggle = (v: string) => { audio.sfx('click'); setSel(sel.includes(v) ? sel.filter((x) => x !== v) : [...sel, v]); };
  const check = () => {
    const ok = opts.every((o) => o.ok === sel.includes(o.v));
    recordCheck('s1_terminal', ok);
    audio.sfx(ok ? 'ok' : 'err');
    setFb({ ok, text: ok ? 'Estructura válida: valor + tiempo + unidad. Ahora incorpora los 7 registros a la terminal.' : 'Marca solo los 3 datos matemáticos necesarios para estudiar variaciones.' });
    if (ok) setKnows(true);
  };
  const prereq = ['s1_sensor', 's1_ruler', 's1_records'].map((id) => ({ id, ok: isDone(p, id) }));
  const names: Record<string, string> = { s1_sensor: 'Sensor', s1_ruler: 'Regla', s1_records: 'Libreta' };
  const allPre = prereq.every((x) => x.ok);
  const uploadNext = () => {
    audio.sfx('place');
    const next = Math.min(7, loadedRows + 1);
    setLoadedRows(next);
    if (next === 7 && allPre && !done) {
      markDone('s1_terminal');
      audio.sfx('ok');
      say('Registros cargados. La siguiente estación está disponible.');
      game?.droneMode('celebrate', 3);
      window.setTimeout(() => closePanel('s1_terminal'), 1400);
    }
  };
  return (
    <Shell title="Terminal científica" subtitle="Incorporación de datos" dock theme="terminal" help="Conecta los campos reales de medición y luego carga los 7 registros en la terminal.">
      <div className="flex gap-2 flex-wrap text-xs">
        {prereq.map((x) => (
          <span key={x.id} className={`px-2 py-1 rounded border flex items-center gap-1 ${x.ok ? 'border-[#7ee08a]/60 bg-[#1d4a2a]/40 text-[#7ee08a]' : 'border-[#ff9a6a]/50 bg-black/30 text-[#ff9a6a]'}`}>
            <Icon name={x.ok ? 'check' : 'lock'} size={13} /> {names[x.id]}
          </span>
        ))}
      </div>
      {!knows && (
        <div className="space-y-2.5">
          <p className="text-sm font-semibold">Módulos de telemetría requeridos:</p>
          <div className="flex flex-wrap gap-2">
            {opts.map((o) => (
              <button key={o.v} type="button" aria-pressed={sel.includes(o.v)} onClick={() => toggle(o.v)}
                className={`min-h-[42px] px-3 rounded-lg border-2 text-sm font-semibold ${sel.includes(o.v) ? 'border-[#50C8C3] bg-[#50C8C3]/25 text-[#fff]' : 'border-white/25 bg-white/5'}`}>
                {o.label}
              </button>
            ))}
          </div>
          <Btn kind="primary" onClick={check} disabled={sel.length === 0}>Verificar módulos</Btn>
          <Feedback ok={fb.ok} text={fb.text} />
          <Hints id="s1_terminal" hints={['¿Cuánto?, ¿cuándo? y ¿en qué unidad?', 'Necesitas valor medido, día y unidad en metros.']} />
        </div>
      )}
      {knows && (
        <div className="space-y-2.5">
          <table className="w-full text-left text-sm border-collapse">
            <thead><tr className="border-b border-white/30 text-[#E8B763]"><th className="py-1">Día</th><th className="text-right">Nivel (m)</th></tr></thead>
            <tbody>{DAYS.map((d, i) => (
              <tr key={d} className={`border-b border-white/10 ${i < loadedRows ? 'text-[#50C8C3]' : 'text-white/35'}`}>
                <td className="py-1">{d}</td>
                <td className="text-right tabular-nums">{i < loadedRows ? fmtM(OFFICIAL_CM[i], { unit: false }) : '—'}</td>
              </tr>
            ))}</tbody>
          </table>
          {done ? <p className="text-[#7ee08a] font-semibold text-sm">Registros cargados. Continúa a la siguiente estación.</p> : (
            <div className="flex gap-2 flex-wrap">
              {loadedRows < 7 && <Btn kind="ok" disabled={!allPre} onClick={uploadNext}>Incorporar {DAYS[loadedRows]} ({loadedRows + 1}/7)</Btn>}
              {loadedRows < 7 && <Btn kind="primary" disabled={!allPre} onClick={() => { setLoadedRows(7); markDone('s1_terminal'); audio.sfx('ok'); say('Registros cargados. La siguiente estación está disponible.'); game?.droneMode('celebrate', 3); closePanel('s1_terminal'); }}>Cargar todos</Btn>}
            </div>
          )}
          {!allPre && !done && <p className="text-xs text-[#ff9a6a]">Completa primero Sensor, Regla y Libreta para habilitar la carga.</p>}
        </div>
      )}
    </Shell>
  );
}

export function DronePanel() {
  const s = useStore((st) => st.progress);
  const k = useStore((st) => st.station);
  const pend = STATION_ITEMS[k].filter((id) => !isDone(s, id));
  const labels: Record<string, string> = {
    s1_sensor: 'Sensor de nivel', s1_ruler: 'Regla graduada', s1_records: 'Libreta de registros', s1_terminal: 'Terminal científica', s2_axes: 'Ejes de la consola', s2_points: 'Construir la gráfica',
    s3_scan: 'Escáner de variaciones', s3_extremes: 'Intervalos extremos', s3_rate: 'Tablero de tasas', s4_e1: 'Experimento 1', s4_e2: 'Experimento 2', s4_e3: 'Experimento 3', s4_e4: 'Experimento 4', s4_e5: 'Experimento 5',
    s5_c1: 'Baliza de altura máxima', s5_c2: 'Sensor de nivel mínimo', s5_c3: 'Cambio de vía', s5_c4: 'Puente hidráulico', s5_c5: 'Calibración del núcleo', s6_claim: 'Argumentación', s6_report: 'Informe final',
  };
  return (
    <Shell title="SINU-01 · Compañero de expedición" subtitle="Estado de la estación" dock theme="terminal">
      <div className="rounded-lg bg-black/25 p-3">
        <h3 className="font-bold text-[#E8B763] text-sm mb-1">Pendientes aquí</h3>
        {pend.length === 0 ? <p className="text-sm">Todo listo. Usa el mapa para continuar.</p> : <ul className="list-disc pl-5 text-sm">{pend.map((id) => <li key={id}>{labels[id]}</li>)}</ul>}
      </div>
      <div className="flex gap-2 flex-wrap">
        <Btn kind="ok" onClick={() => { game?.droneMode('scan', 3); audio.sfx('scan'); say(pend.length ? `Pendiente: ${labels[pend[0]]}.` : 'Estación completa.'); closePanel(); }}>Escanear zona</Btn>
      </div>
    </Shell>
  );
}
void getState;
