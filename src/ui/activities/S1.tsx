import { useState } from 'react';
import { DAYS, OFFICIAL_CM, fmtM, trendOf, trendLabel, variation } from '../../data/riverData';
import { markDone, recordCheck, useStore, say, getState, isDone, STATION_ITEMS, closePanel } from '../../core/state';
import { audio } from '../../audio/audio';
import { Btn, Choice, Feedback, Hints, Shell, Stepper, Icon, useDone } from '../components';
import { game } from '../../game/game';

function Column({ cm, label, tone }: { cm: number; label: string; tone: string }) {
  const H = 210;
  const h = (cm / 450) * H;
  return (
    <svg viewBox="0 0 140 270" className="w-32 sm:w-40" role="img" aria-label={`${label}: ${fmtM(cm)}`}>
      <rect x="30" y="10" width="80" height={H} rx="8" fill="#071b1d" stroke="#9fe8e4" strokeWidth="2" />
      <rect x="32" y={10 + H - h} width="76" height={h} fill={tone} opacity="0.85" />
      {[1, 2, 3, 4].map((m) => (
        <g key={m}><line x1="30" x2="40" y1={10 + H - (m * 100 / 450) * H} y2={10 + H - (m * 100 / 450) * H} stroke="#F3EEE0" /><text x="26" y={14 + H - (m * 100 / 450) * H} fontSize="11" textAnchor="end" fill="#F3EEE0">{m}</text></g>
      ))}
      <text x="70" y="248" textAnchor="middle" fontSize="15" fontWeight="700" fill="#F3EEE0">{label}</text>
      <text x="70" y="266" textAnchor="middle" fontSize="14" fill="#E8B763">{fmtM(cm)}</text>
    </svg>
  );
}

const PAIRS: [number, number][] = [[0, 1], [2, 3], [5, 6]];

export function SensorPanel() {
  const done = useDone('s1_sensor');
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<string | null>(null);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Observa los dos registros del sensor y decide qué ocurrió con el nivel del agua.' });
  const [finished, setFinished] = useState(false);
  const [a, b] = PAIRS[i];
  const v = variation(OFFICIAL_CM[a], OFFICIAL_CM[b]);
  const check = () => {
    if (!ans) return;
    const ok = ans === trendOf(v);
    recordCheck('s1_sensor', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) {
      setFb({ ok, text: `El nivel pasó de ${fmtM(OFFICIAL_CM[a])} a ${fmtM(OFFICIAL_CM[b])}: ${trendLabel(trendOf(v)).toLowerCase()} de ${fmtM(Math.abs(v))}.` });
      if (i === PAIRS.length - 1) {
        markDone('s1_sensor');
        setFinished(true);
        say('Sensor calibrado. Sigue con la regla graduada y la mesa de registros.');
      }
    } else setFb({ ok, text: 'Compara el segundo registro con el primero: ¿es mayor, menor o igual?' });
  };
  return (
    <Shell title="Sensor de nivel" subtitle="Compara dos registros simulados del agua">
      <p>Registro {i + 1} de {PAIRS.length}. El sensor muestra el nivel de <strong>{DAYS[a]}</strong> y el de <strong>{DAYS[b]}</strong>.</p>
      <div className="flex items-end justify-center gap-6 sm:gap-12 bg-black/20 rounded-xl p-3">
        <Column cm={OFFICIAL_CM[a]} label={DAYS[a]} tone="#50C8C3" />
        <div className="pb-24 text-2xl" aria-hidden="true">→</div>
        <Column cm={OFFICIAL_CM[b]} label={DAYS[b]} tone="#E8B763" />
      </div>
      <Choice value={ans} onChange={setAns} label={`Del ${DAYS[a].toLowerCase()} al ${DAYS[b].toLowerCase()}, el nivel…`} cols={1}
        options={[{ v: 'aumento', label: 'Aumentó' }, { v: 'disminucion', label: 'Disminuyó' }, { v: 'sin-variacion', label: 'No cambió' }]} />
      <div className="flex gap-3 flex-wrap">
        <Btn kind="primary" disabled={!ans || finished} onClick={check}>Comprobar</Btn>
        {fb.ok && i < PAIRS.length - 1 && <Btn kind="ok" onClick={() => { setI(i + 1); setAns(null); setFb({ ok: null, text: 'Nuevo par de registros.' }); }}>Siguiente par <Icon name="right" /></Btn>}
        {(finished || done) && <Btn onClick={() => { setI(0); setAns(null); setFinished(false); setFb({ ok: null, text: 'Repetición de práctica.' }); }}>Repetir</Btn>}
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      {(finished || done) && <p className="text-[#7ee08a] font-semibold">Instrumento completado.</p>}
      <Hints id="s1_sensor" hints={['Para saber si aumentó o disminuyó, compara el valor final con el inicial.', `Aquí el valor inicial es ${fmtM(OFFICIAL_CM[a])} y el final ${fmtM(OFFICIAL_CM[b])}.`, 'Si el final es mayor que el inicial hubo aumento; si es menor, disminución.']} />
    </Shell>
  );
}

const READS = [3, 5];
export function RulerPanel() {
  const done = useDone('s1_ruler');
  const [k, setK] = useState(0);
  const [val, setVal] = useState(200);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Lee el nivel del agua en la regla y ajusta el valor. Las marcas largas indican metros enteros; las cortas, décimas de metro.' });
  const idx = READS[k];
  const target = OFFICIAL_CM[idx];
  const H = 330;
  const y = (cm: number) => 20 + H - ((cm - 150) / 300) * H;
  const check = () => {
    const ok = val === target;
    recordCheck('s1_ruler', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) {
      setFb({ ok, text: `Correcto: el registro del ${DAYS[idx].toLowerCase()} es ${fmtM(target)}. La unidad es el metro (m).` });
      if (k === READS.length - 1) markDone('s1_ruler');
    } else setFb({ ok, text: val > target ? 'Tu lectura es mayor que la marca del agua. Baja el valor.' : 'Tu lectura es menor que la marca del agua. Sube el valor.' });
  };
  return (
    <Shell title="Regla graduada" subtitle={`Lectura ${k + 1} de ${READS.length}: registro del ${DAYS[idx].toLowerCase()}`}>
      <div className="grid sm:grid-cols-2 gap-4 items-center">
        <svg viewBox="0 0 240 380" className="w-full max-h-[380px] bg-black/20 rounded-xl" role="img" aria-label={`Regla con el agua marcando ${fmtM(target)}`}>
          <rect x="90" y="20" width="60" height={H} fill="#f3eee0" />
          {Array.from({ length: 31 }, (_, i) => 150 + i * 10).map((cm) => (
            <g key={cm}>
              <line x1="90" x2={cm % 100 === 0 ? 125 : cm % 50 === 0 ? 115 : 105} y1={y(cm)} y2={y(cm)} stroke="#122d30" strokeWidth={cm % 100 === 0 ? 3 : 1.5} />
              {cm % 50 === 0 && <text x="82" y={y(cm) + 5} textAnchor="end" fontSize="14" fill="#F3EEE0">{(cm / 100).toFixed(1).replace('.', ',')}</text>}
            </g>
          ))}
          <rect x="150" y={y(target)} width="60" height={20 + H - y(target)} fill="#50C8C3" opacity="0.7" />
          <line x1="150" x2="215" y1={y(target)} y2={y(target)} stroke="#fff" strokeWidth="3" />
          <line x1="40" x2="150" y1={y(val)} y2={y(val)} stroke="#E8B763" strokeWidth="3" strokeDasharray="6 4" />
          <text x="40" y={y(val) - 6} fontSize="13" fill="#E8B763">tu lectura</text>
        </svg>
        <div className="space-y-4">
          <Stepper label="Tu lectura (metros)" value={val} onChange={setVal} min={150} max={450} step={10} />
          <p className="text-sm text-[#F3EEE0]/80">Tip: cada paso del control equivale a 0,1 m (una marca corta).</p>
          <div className="flex gap-3 flex-wrap">
            <Btn kind="primary" onClick={check}>Registrar lectura</Btn>
            {fb.ok && k < READS.length - 1 && <Btn kind="ok" onClick={() => { setK(k + 1); setVal(200); setFb({ ok: null, text: 'Nueva lectura.' }); }}>Siguiente lectura <Icon name="right" /></Btn>}
          </div>
        </div>
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      {done && <p className="text-[#7ee08a] font-semibold">Instrumento completado.</p>}
      <Hints id="s1_ruler" hints={['Busca la línea blanca donde termina el agua.', 'Las marcas largas con número son metros enteros o medios metros; cuenta las marcas cortas (0,1 m).', `El agua está entre ${(Math.floor(target / 50) * 0.5).toFixed(1).replace('.', ',')} m y ${((Math.floor(target / 50) + 1) * 0.5).toFixed(1).replace('.', ',')} m.`]} />
    </Shell>
  );
}

const SHUFFLE = [4, 0, 6, 2, 5, 1, 3];
export function RecordsPanel() {
  const done = useDone('s1_records');
  const [slots, setSlots] = useState<number[]>([]);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Los registros llegaron desordenados. Ordénalos del primer día al último tocando cada tarjeta.' });
  const rest = SHUFFLE.filter((i) => !slots.includes(i));
  const check = () => {
    const bad = slots.findIndex((d, p) => d !== p);
    const ok = bad === -1;
    recordCheck('s1_records', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) {
      setFb({ ok, text: 'Orden cronológico correcto: lunes → domingo. En una gráfica de líneas el tiempo avanza de izquierda a derecha.' });
      markDone('s1_records');
    } else setFb({ ok, text: `La posición ${bad + 1} no corresponde. Revisa qué día va en el puesto ${bad + 1} de la semana.` });
  };
  const card = (i: number, onClick: () => void, label: string) => (
    <button key={i} type="button" onClick={() => { audio.sfx('click'); onClick(); }} aria-label={label} className="min-h-[56px] text-left px-3 py-2 rounded-lg border-2 border-[#E8B763]/60 bg-[#E8B763]/10 hover:bg-[#E8B763]/25">
      <span className="block font-bold">{DAYS[i]}</span><span className="tabular-nums text-[#50C8C3]">{fmtM(OFFICIAL_CM[i])}</span>
    </button>
  );
  return (
    <Shell title="Mesa de registros" subtitle="Ordena cronológicamente los siete registros de la semana">
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <h3 className="font-semibold mb-2">Registros sin ordenar</h3>
          <div className="grid grid-cols-2 gap-2">{rest.map((i) => card(i, () => setSlots([...slots, i]), `Añadir ${DAYS[i]} ${fmtM(OFFICIAL_CM[i])} a la línea de tiempo`))}{rest.length === 0 && <p className="col-span-2 text-white/70">Todas las tarjetas fueron colocadas.</p>}</div>
        </div>
        <div>
          <h3 className="font-semibold mb-2">Línea de tiempo (1 a 7)</h3>
          <ol className="grid gap-2">
            {Array.from({ length: 7 }, (_, p) => (
              <li key={p} className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-white/15 grid place-items-center font-bold text-sm">{p + 1}</span>
                {slots[p] !== undefined ? <div className="flex-1">{card(slots[p], () => setSlots(slots.slice(0, p)), `Quitar ${DAYS[slots[p]]} y las siguientes`)}</div> : <div className="flex-1 min-h-[56px] rounded-lg border-2 border-dashed border-white/25 grid place-items-center text-white/50 text-sm">vacío</div>}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="flex gap-3 flex-wrap">
        <Btn kind="primary" disabled={slots.length < 7} onClick={check}>Comprobar orden</Btn>
        <Btn onClick={() => { setSlots([]); setFb({ ok: null, text: 'Línea de tiempo reiniciada.' }); }}>Reiniciar</Btn>
      </div>
      <Feedback ok={fb.ok} text={fb.text} />
      {done && <p className="text-[#7ee08a] font-semibold">Instrumento completado.</p>}
      <Hints id="s1_records" hints={['El primer día de la semana de registros es el lunes.', 'Después del martes sigue el miércoles, y así hasta el domingo.', 'Orden: Lunes, Martes, Miércoles, Jueves, Viernes, Sábado, Domingo.']} />
    </Shell>
  );
}

export function TerminalPanel() {
  const p = useStore((s) => s.progress);
  const done = isDone(p, 's1_terminal');
  const [sel, setSel] = useState<string[]>([]);
  const [knows, setKnows] = useState(done);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Antes de cargar los registros: ¿qué información necesitas para analizar variaciones?' });
  const opts = [
    { v: 'val', label: 'Los valores medidos del nivel', ok: true },
    { v: 'tiempo', label: 'El día o momento de cada medición', ok: true },
    { v: 'unid', label: 'La unidad de medida (metros)', ok: true },
    { v: 'color', label: 'El color de la camiseta del investigador', ok: false },
    { v: 'azar', label: 'Un número al azar', ok: false },
  ];
  const toggle = (v: string) => setSel(sel.includes(v) ? sel.filter((x) => x !== v) : [...sel, v]);
  const check = () => {
    const ok = opts.every((o) => o.ok === sel.includes(o.v));
    recordCheck('s1_terminal', ok);
    audio.sfx(ok ? 'ok' : 'err');
    setFb({ ok, text: ok ? 'Exacto: para ver cómo varía algo necesitas valores, el tiempo en que se midieron y sus unidades.' : 'Revisa: para interpretar variaciones se necesitan datos medidos, su orden en el tiempo y las unidades. Algunas opciones no aportan información.' });
    if (ok) setKnows(true);
  };
  const prereq = ['s1_sensor', 's1_ruler', 's1_records'].map((id) => ({ id, ok: isDone(p, id) }));
  const names: Record<string, string> = { s1_sensor: 'Sensor de nivel', s1_ruler: 'Regla graduada', s1_records: 'Mesa de registros' };
  const allPre = prereq.every((x) => x.ok);
  return (
    <Shell title="Terminal científica" subtitle="Carga de registros y apertura de la salida ferroviaria">
      <ul className="space-y-1">
        {prereq.map((x) => (
          <li key={x.id} className="flex items-center gap-2"><span className={x.ok ? 'text-[#7ee08a]' : 'text-[#ff9a6a]'}><Icon name={x.ok ? 'check' : 'lock'} /></span>{names[x.id]}: <strong>{x.ok ? 'completado' : 'pendiente'}</strong></li>
        ))}
      </ul>
      {!knows && (
        <div className="space-y-2">
          <h3 className="font-semibold">Conocimientos previos (selecciona todas las correctas)</h3>
          {opts.map((o) => (
            <label key={o.v} className="flex items-center gap-3 min-h-[44px] px-3 rounded-lg border-2 border-white/25 bg-white/5 cursor-pointer">
              <input type="checkbox" className="w-5 h-5 accent-[#E8B763]" checked={sel.includes(o.v)} onChange={() => toggle(o.v)} />{o.label}
            </label>
          ))}
          <Btn kind="primary" onClick={check} disabled={sel.length === 0}>Comprobar</Btn>
          <Feedback ok={fb.ok} text={fb.text} />
          <Hints id="s1_terminal" hints={['Piensa en qué necesitaría un científico para comparar el nivel de un día con otro.', 'Hace falta saber cuánto (valor), cuándo (día) y en qué unidad.']} />
        </div>
      )}
      {knows && (
        <div className="space-y-3">
          <table className="w-full text-left border-collapse">
            <caption className="text-left font-semibold mb-1">Registros semanales (simulados)</caption>
            <thead><tr className="border-b border-white/30"><th className="py-1">Día</th><th>Nivel (m)</th></tr></thead>
            <tbody>{DAYS.map((d, i) => <tr key={d} className="border-b border-white/10"><td className="py-1">{d}</td><td className="tabular-nums">{fmtM(OFFICIAL_CM[i], { unit: false })}</td></tr>)}</tbody>
          </table>
          {done ? <p className="text-[#7ee08a] font-semibold">Registros cargados. La salida ferroviaria está abierta: sube a la vagoneta con F.</p> : (
            <Btn kind="primary" disabled={!allPre} onClick={() => { markDone('s1_terminal'); audio.sfx('ok'); say('Registros cargados. ¡La compuerta se abre! Sube a la vagoneta con F.'); game?.droneMode('celebrate', 3); closePanel(); }}>
              Cargar registros y abrir salida
            </Btn>
          )}
          {!allPre && !done && <p className="text-[#ff9a6a]">Completa primero los tres instrumentos pendientes.</p>}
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
    s1_sensor: 'Sensor de nivel', s1_ruler: 'Regla graduada', s1_records: 'Mesa de registros', s1_terminal: 'Terminal científica', s2_axes: 'Ejes de la consola', s2_points: 'Construir la gráfica',
    s3_scan: 'Escáner de variaciones', s3_extremes: 'Intervalos extremos', s3_rate: 'Tablero de tasas', s4_e1: 'Experimento 1', s4_e2: 'Experimento 2', s4_e3: 'Experimento 3', s4_e4: 'Experimento 4', s4_e5: 'Experimento 5',
    s5_c1: 'Baliza de altura máxima', s5_c2: 'Sensor de nivel mínimo', s5_c3: 'Cambio de vía', s5_c4: 'Puente hidráulico', s5_c5: 'Calibración del núcleo', s6_claim: 'Argumentación', s6_report: 'Informe final',
  };
  return (
    <Shell title="SINU-01 · Dron asistente" subtitle="Misión y ayuda voluntaria">
      <p><strong>Misión:</strong> recorrer seis estaciones científicas y aprender a interpretar los niveles semanales de un río <em>simulado</em>: construir la gráfica, calcular variaciones, experimentar y argumentar con datos.</p>
      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-black/25 p-3"><h3 className="font-bold text-[#E8B763] mb-1">Teclado</h3>
          <ul className="space-y-0.5"><li><kbd>WASD</kbd> / flechas: moverse · <kbd>Shift</kbd>: correr</li><li><kbd>Ratón</kbd>: cámara · <kbd>C</kbd>: cambiar cámara</li><li><kbd>E</kbd>: interactuar · <kbd>F</kbd>: subir/bajar de la vagoneta</li><li>Conducción: <kbd>W</kbd> acelera · <kbd>S</kbd> frena (y retrocede al detenerse)</li><li><kbd>Esc</kbd>: pausa · <kbd>H</kbd>: ayuda</li></ul></div>
        <div className="rounded-xl bg-black/25 p-3"><h3 className="font-bold text-[#E8B763] mb-1">Táctil</h3>
          <ul className="space-y-0.5"><li>Joystick izquierdo: moverse</li><li>Deslizar a la derecha: mirar</li><li>Botones: interactuar, subir/bajar, correr, cámara, pausa</li><li>Conducción: botones de acelerar y frenar</li></ul></div>
      </div>
      <div className="rounded-xl bg-black/25 p-3">
        <h3 className="font-bold text-[#E8B763] mb-1">Objetivos de esta estación</h3>
        {pend.length === 0 ? <p>Todo completado aquí. Sube a la vagoneta (F) para continuar.</p> : <ul className="list-disc pl-5">{pend.map((id) => <li key={id}>{labels[id]}</li>)}</ul>}
      </div>
      <div className="flex gap-3 flex-wrap">
        <Btn kind="ok" onClick={() => { game?.droneMode('scan', 3); audio.sfx('scan'); say(pend.length ? `Pendiente: ${labels[pend[0]]}. Busca el marcador ámbar flotante.` : 'Estación completa. Es hora de continuar.'); closePanel(); }}>Escanear zona</Btn>
      </div>
      <p className="text-sm text-[#F3EEE0]/75">Los marcadores flotantes son octaedros ámbar cuando falta una actividad y anillos verdes cuando está completa.</p>
    </Shell>
  );
}
void getState;
