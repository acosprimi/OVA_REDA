import { useEffect, useState } from 'react';
import { DAYS, DAYS_SHORT, OFFICIAL_CM, OFFICIAL_STATS, fmtM, intervalName, parseMetersToCm, trendLabel, trendOf, variations, meanRate } from '../../data/riverData';
import { getState, markDone, patchProgress, recordCheck, setState, useStore, say } from '../../core/state';
import { audio } from '../../audio/audio';
import { getMech, setMech, useFocus, useKeys, useMech } from '../../core/mech';
import { ScanReadout, heightAt } from '../Scanner';
import { Btn, Choice, Feedback, Hints, Icon, LineGraph, NumInput, Shell, Stepper, useDone } from '../components';
import { TracerTabs } from '../Tracer';
import { dataPlan } from '../../data/tracer';

const VARS = variations(OFFICIAL_CM);
const S3_PLAN = dataPlan(OFFICIAL_CM, 's3', 'Circuito oficial (datos simulados)');

/* ------------------------------------------------------------------------------------------------
 * V3 · Escáner de la vagoneta. La vagoneta de la maqueta holográfica recorre el circuito (con flechas, botones,
 * deslizador o un recorrido automático): su posición se sincroniza con la gráfica y con el 3D, los segmentos
 * recorridos se iluminan y las marcas A/B permiten comparar alturas, calcular diferencias y tasas medias.
 * ---------------------------------------------------------------------------------------------- */
const S3_INIT = { active: false, pos: 0, queue: [] as number[], lo: Array(6).fill(9) as number[], hi: Array(6).fill(-9) as number[], a: null as number | null, b: null as number | null };
const covered = (lo: number[], hi: number[], i: number) => lo[i] <= i + 0.06 && hi[i] >= i + 0.94;
function moveScan(pos: number, queue?: number[]) {
  const m = getMech('s3', S3_INIT);
  const p = Math.max(0, Math.min(6, pos));
  const lo = [...m.lo];
  const hi = [...m.hi];
  for (let i = 0; i < 6; i++) if (p >= i - 1e-9 && p <= i + 1 + 1e-9) { lo[i] = Math.min(lo[i], p); hi[i] = Math.max(hi[i], p); }
  setMech('s3', { pos: p, lo, hi, ...(queue ? { queue } : {}) });
}

function ScanKit() {
  const m = useMech('s3', S3_INIT);
  useFocus(2, 'holo');
  useEffect(() => {
    const seen = getState().progress.s3Seen;
    setMech('s3', { active: true, queue: [], lo: seen.map((v, i) => (v ? i : 9)), hi: seen.map((v, i) => (v ? i + 1 : -9)) });
    const id = window.setInterval(() => {
      const q = getMech('s3', S3_INIT).queue;
      if (!q.length) return;
      const st = getMech('s3', S3_INIT);
      const step = 1.4 * 0.04;
      const next = Math.abs(q[0] - st.pos) <= step ? q[0] : st.pos + Math.sign(q[0] - st.pos) * step;
      moveScan(next, next === q[0] ? q.slice(1) : q);
    }, 40);
    return () => { window.clearInterval(id); setMech('s3', { active: false, queue: [] }); };
  }, []);
  const go = (d: number) => { moveScan(m.pos + d, []); audio.sfx('scan'); };
  useKeys({ ArrowLeft: () => go(-0.25), ArrowRight: () => go(0.25) });
  const L = [...OFFICIAL_CM];
  const seg = Math.min(5, Math.floor(m.pos));
  return (
    <div className="space-y-2">
      <LineGraph levels={L} compact showValues={false} marker={m.pos} highlight={seg} title="Gráfica sincronizada con la vagoneta del escáner">
        {({ sx, sy }) => (
          <g>
            {Array.from({ length: 6 }, (_, i) => {
              const f0 = Math.max(i, m.lo[i]);
              const f1 = Math.min(i + 1, m.hi[i]);
              if (f1 <= f0) return null;
              return <line key={i} x1={sx(f0)} y1={sy(heightAt(L, f0))} x2={sx(f1)} y2={sy(heightAt(L, f1))} stroke="#E8B763" strokeWidth={covered(m.lo, m.hi, i) ? 7 : 4} strokeLinecap="round" opacity={0.9} />;
            })}
            {m.a !== null && <g><line x1={sx(m.a)} x2={sx(m.a)} y1={sy(200)} y2={sy(L[m.a])} stroke="#E8B763" strokeDasharray="4 4" /><text x={sx(m.a)} y={sy(L[m.a]) - 12} textAnchor="middle" fill="#E8B763" fontWeight={800} fontSize={16}>A</text></g>}
            {m.b !== null && <g><line x1={sx(m.b)} x2={sx(m.b)} y1={sy(200)} y2={sy(L[m.b])} stroke="#9fe8e4" strokeDasharray="4 4" /><text x={sx(m.b)} y={sy(L[m.b]) - 12} textAnchor="middle" fill="#9fe8e4" fontWeight={800} fontSize={16}>B</text></g>}
          </g>
        )}
      </LineGraph>
      <p className="text-xs text-[#F3EEE0]/75">Tramos recorridos por la vagoneta (en ámbar): {Array.from({ length: 6 }, (_, i) => covered(m.lo, m.hi, i)).filter(Boolean).length}/6.</p>
      <div className="flex items-center gap-2">
        <Btn onClick={() => go(-0.25)} title="Retroceder (←)"><Icon name="left" /></Btn>
        <input type="range" min={0} max={6} step={0.05} value={m.pos} onChange={(e) => moveScan(Number(e.target.value), [])} aria-label="Posición de la vagoneta del escáner" aria-valuetext={`${DAYS[Math.round(m.pos)]}`} className="flex-1 h-9 accent-[#E8B763]" />
        <Btn onClick={() => go(0.25)} title="Avanzar (→)"><Icon name="right" /></Btn>
      </div>
      <details className="rounded-lg bg-black/20 p-2">
        <summary className="cursor-pointer font-semibold min-h-[36px]">Trazador de funciones: coordenadas, tabla, tramos y retos (también al conducir el circuito real)</summary>
        <div className="mt-2"><TracerTabs plan={S3_PLAN} day={m.pos} a={m.a} b={m.b} onMark={(w, d) => setMech('s3', { [w]: Math.max(0, Math.min(6, Math.round(d))) })} onClear={() => setMech('s3', { a: null, b: null })} /></div>
      </details>
      <ScanReadout levels={L} pos={m.pos} a={m.a} b={m.b} onMarkA={() => setMech('s3', { a: Math.round(m.pos) })} onMarkB={() => setMech('s3', { b: Math.round(m.pos) })} onClear={() => setMech('s3', { a: null, b: null })} />
    </div>
  );
}

export function ScannerPanel() {
  const seen = useStore((s) => s.progress.s3Seen);
  const m = useMech('s3', S3_INIT);
  const scanDone = useDone('s3_scan');
  const extDone = useDone('s3_extremes');
  const [tab, setTab] = useState<'scan' | 'ext'>(scanDone ? 'ext' : 'scan');
  const [seg, setSeg] = useState(0);
  const [cls, setCls] = useState<string | null>(null);
  const [val, setVal] = useState(0);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Haz recorrer un tramo a la vagoneta (botón del tramo o flechas ← →). Observa cómo cambia la altura y luego clasifica el tramo y calcula su variación.' });
  const traveled = covered(m.lo, m.hi, seg);
  const select = (i: number) => {
    setSeg(i);
    setCls(null);
    setVal(0);
    setState({ highlightSeg: i });
    audio.sfx('scan');
    moveScan(getMech('s3', S3_INIT).pos, [i, i + 1]); // la vagoneta va al inicio del tramo y lo recorre
    setFb({ ok: null, text: `La vagoneta recorre el tramo ${intervalName(i)}: parte de ${fmtM(OFFICIAL_CM[i])} y llega a ${fmtM(OFFICIAL_CM[i + 1])}. Mira la gráfica y el 3D mientras avanza.` });
  };
  const check = () => {
    if (!traveled) { setFb({ ok: false, text: 'Primero recorre este tramo con la vagoneta: el escáner necesita medir el inicio y el final.' }); return; }
    const ok = cls === trendOf(VARS[seg]) && val === VARS[seg];
    recordCheck('s3_scan', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) {
      setFb({ ok, text: `Variación = ${fmtM(OFFICIAL_CM[i1(seg)])} − ${fmtM(OFFICIAL_CM[seg])} = ${fmtM(VARS[seg], { sign: true })} → ${trendLabel(trendOf(VARS[seg])).toLowerCase()}.` });
      const ns = seen.map((b, k) => (k === seg ? true : b));
      patchProgress(() => ({ s3Seen: ns }));
      if (ns.every(Boolean)) {
        markDone('s3_scan');
        say('Los seis tramos están analizados. Ahora identifica los intervalos extremos.');
        setTab('ext');
      }
    } else {
      const parts: string[] = [];
      if (cls !== trendOf(VARS[seg])) parts.push(`La clasificación no coincide: la vagoneta ${VARS[seg] > 0 ? 'subió' : VARS[seg] < 0 ? 'bajó' : 'no cambió de altura'} en este tramo.`);
      if (val !== VARS[seg]) parts.push(Math.sign(val) !== Math.sign(VARS[seg]) ? 'Revisa el signo de la variación (final − inicial).' : 'Revisa el cálculo: resta el valor inicial al final.');
      setFb({ ok, text: parts.join(' ') });
    }
  };
  return (
    <Shell title="Escáner de la vagoneta" subtitle="Explora el circuito (datos simulados)" dock>
      <div className="rounded-xl bg-black/25 p-2 text-center"><strong className="text-[#E8B763]">Variación = valor final − valor inicial</strong></div>
      <ScanKit />
      <div role="tablist" className="flex gap-2 flex-wrap">
        <Btn kind={tab === 'scan' ? 'primary' : 'ghost'} onClick={() => setTab('scan')}>1 · Tramos ({seen.filter(Boolean).length}/6)</Btn>
        <Btn kind={tab === 'ext' ? 'primary' : 'ghost'} disabled={!scanDone} onClick={() => setTab('ext')}>2 · Extremos {extDone ? '(listo)' : ''}</Btn>
      </div>
      {tab === 'scan' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {VARS.map((_, i) => (
              <button key={i} type="button" onClick={() => select(i)} aria-pressed={seg === i} className={`min-h-[44px] rounded-lg border-2 font-semibold text-sm ${seg === i ? 'border-[#E8B763] bg-[#E8B763]/25' : 'border-white/25 bg-white/5'}`}>
                {DAYS_SHORT[i]}→{DAYS_SHORT[i + 1]} {seen[i] ? '✓' : covered(m.lo, m.hi, i) ? '◔' : ''}
              </button>
            ))}
          </div>
          <h3 className="font-bold text-lg">Tramo {intervalName(seg)}</h3>
          <p>Inicial: <strong>{fmtM(OFFICIAL_CM[seg])}</strong> · Final: <strong>{fmtM(OFFICIAL_CM[seg + 1])}</strong>{traveled ? '' : ' · (recórrelo con la vagoneta para habilitar el cálculo)'}</p>
          <Choice value={cls} onChange={setCls} label="El nivel en este tramo tuvo…" options={[{ v: 'aumento', label: 'Aumento' }, { v: 'disminucion', label: 'Disminución' }, { v: 'sin-variacion', label: 'Sin variación' }]} />
          <Stepper label="Variación (final − inicial)" value={val} onChange={setVal} min={-100} max={100} step={10} signed />
          <Btn kind="primary" disabled={!cls} onClick={check}>Comprobar tramo</Btn>
          <Feedback ok={fb.ok} text={fb.text} />
          <Hints id="s3_scan" hints={['Resta: valor final − valor inicial. Si el resultado es positivo hubo aumento.', `En este tramo: ${fmtM(OFFICIAL_CM[seg + 1])} − ${fmtM(OFFICIAL_CM[seg])}.`, 'Un resultado negativo indica que el riel baja: hay disminución. Usa las marcas A y B para medirlo con el escáner.']} />
        </div>
      ) : <Extremes />}
    </Shell>
  );
}
const i1 = (i: number) => i + 1;

function Extremes() {
  const done = useDone('s3_extremes');
  const [inc, setInc] = useState<number | null>(null);
  const [dec, setDec] = useState<number | null>(null);
  const [net, setNet] = useState(0);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Con los seis tramos analizados, identifica los intervalos extremos y la variación de toda la semana.' });
  const opts = VARS.map((v, i) => ({ v: i, label: `${DAYS_SHORT[i]}→${DAYS_SHORT[i + 1]} (${fmtM(v, { sign: true })})` }));
  const check = () => {
    const okI = inc === OFFICIAL_STATS.maxIncIdx;
    const okD = dec === OFFICIAL_STATS.maxDecIdx;
    const okN = net === OFFICIAL_STATS.net;
    const ok = okI && okD && okN;
    recordCheck('s3_extremes', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) {
      markDone('s3_extremes');
      setFb({ ok, text: `Mayor incremento: ${intervalName(OFFICIAL_STATS.maxIncIdx!)} (${fmtM(OFFICIAL_STATS.maxIncVal, { sign: true })}). Mayor disminución: ${intervalName(OFFICIAL_STATS.maxDecIdx!)} (${fmtM(OFFICIAL_STATS.maxDecVal, { sign: true })}). Variación neta: ${fmtM(OFFICIAL_STATS.net, { sign: true })} (domingo − lunes). Hubo 3 aumentos y 3 disminuciones.` });
    } else {
      const m: string[] = [];
      if (!okI) m.push('El intervalo de mayor incremento es el de variación positiva más grande.');
      if (!okD) m.push('La mayor disminución es la variación negativa de mayor tamaño (más lejos del cero).');
      if (!okN) m.push('Variación neta = valor del domingo − valor del lunes.');
      setFb({ ok, text: m.join(' ') });
    }
  };
  return (
    <div className="grid gap-4">
      <div className="space-y-3">
        <Choice value={inc} onChange={setInc} label="Intervalo de MAYOR INCREMENTO" options={opts} cols={2} />
        <Choice value={dec} onChange={setDec} label="Intervalo de MAYOR DISMINUCIÓN" options={opts} cols={2} />
      </div>
      <div className="space-y-3">
        <Stepper label="Variación neta de la semana (domingo − lunes)" value={net} onChange={setNet} min={-120} max={120} step={10} signed />
        <p className="text-sm text-[#F3EEE0]/80">La variación neta compara solo el inicio y el final; no cuenta lo que pasó en medio.</p>
        <Btn kind="primary" disabled={inc === null || dec === null} onClick={check}>Comprobar</Btn>
        <Feedback ok={fb.ok} text={fb.text} />
        {done && <p className="text-[#7ee08a] font-semibold">Extremos identificados.</p>}
        <Hints id="s3_extremes" hints={['Mira los signos: los aumentos son positivos y las disminuciones negativas.', 'Compara los tamaños sin fijarte en el signo para ver cuál cambió más en cada grupo.', 'Para la variación neta usa solo lunes (2,4 m) y domingo (2,7 m).']} />
      </div>
    </div>
  );
}

export function RatesPanel() {
  const done = useDone('s3_rate');
  const [t1, setT1] = useState('');
  const [r1, setR1] = useState('');
  const [t2, setT2] = useState('');
  const [r2, setR2] = useState('');
  const [c, setC] = useState<number | null>(null);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Completa los tres ejercicios. Recuerda: tasa media = variación del nivel ÷ tiempo transcurrido (en días).' });
  const check = () => {
    const a1 = parseMetersToCm(t1) === OFFICIAL_CM[2] - OFFICIAL_CM[0];
    const b1 = parseMetersToCm(r1) === meanRate(OFFICIAL_CM, 0, 2);
    const a2 = parseMetersToCm(t2) === OFFICIAL_CM[6] - OFFICIAL_CM[3];
    const b2 = parseMetersToCm(r2) === meanRate(OFFICIAL_CM, 3, 6);
    const q3 = c === 1;
    const ok = a1 && b1 && a2 && b2 && q3;
    recordCheck('s3_rate', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) {
      markDone('s3_rate');
      setFb({ ok, text: 'Lunes→miércoles: +0,9 m en 2 días = +0,45 m/día. Jueves→domingo: −0,3 m en 3 días = −0,1 m/día. La tasa depende del tiempo; el cambio total no.' });
    } else {
      const m: string[] = [];
      if (!a1 || !a2) m.push('El cambio total es valor final − valor inicial (con signo).');
      if (!b1 || !b2) m.push('La tasa media se obtiene dividiendo el cambio total entre el número de días del intervalo.');
      if (!q3) m.push('Compara las tasas: la mayor tasa positiva indica el aumento más rápido.');
      setFb({ ok, text: m.join(' ') });
    }
  };
  return (
    <Shell title="Tablero de tasas de variación" subtitle="Mide con la vagoneta y calcula: cambio total frente a tasa media (m/día)" dock>
      <div className="grid gap-3 text-center">
        <div className="rounded-xl bg-black/25 p-3"><strong className="text-[#E8B763]">Variación = valor final − valor inicial</strong></div>
        <div className="rounded-xl bg-black/25 p-3"><strong className="text-[#E8B763]">Tasa media = variación del nivel / tiempo transcurrido</strong><br /><span className="text-sm">unidad: metros por día (m/día)</span></div>
      </div>
      <p className="text-sm text-[#F3EEE0]/85">Usa el escáner: marca A y B en los días de cada ejercicio y compara tu cálculo con la lectura del instrumento.</p>
      <ScanKit />
      <div className="grid gap-4">
        <div className="rounded-xl bg-black/20 p-3 space-y-2">
          <h3 className="font-bold">Ejercicio 1 · Lunes a miércoles (2 días)</h3>
          <p className="text-sm">Lunes {fmtM(OFFICIAL_CM[0])} → Miércoles {fmtM(OFFICIAL_CM[2])}</p>
          <div className="flex gap-4 flex-wrap"><NumInput label="Cambio total" value={t1} onChange={setT1} /><NumInput label="Tasa media" unit="m/día" value={r1} onChange={setR1} placeholder="0,00" /></div>
        </div>
        <div className="rounded-xl bg-black/20 p-3 space-y-2">
          <h3 className="font-bold">Ejercicio 2 · Jueves a domingo (3 días)</h3>
          <p className="text-sm">Jueves {fmtM(OFFICIAL_CM[3])} → Domingo {fmtM(OFFICIAL_CM[6])}</p>
          <div className="flex gap-4 flex-wrap"><NumInput label="Cambio total" value={t2} onChange={setT2} placeholder="-0,5" /><NumInput label="Tasa media" unit="m/día" value={r2} onChange={setR2} placeholder="0,00" /></div>
        </div>
      </div>
      <Choice value={c} onChange={setC} label={`Ejercicio 3 · ¿En qué intervalo subió el nivel MÁS RÁPIDO? (${DAYS[0]}→${DAYS[2]} o ${DAYS[3]}→${DAYS[4]})`}
        options={[{ v: 0, label: 'Lunes a miércoles: +0,9 m en 2 días' }, { v: 1, label: 'Jueves a viernes: +0,6 m en 1 día' }, { v: 2, label: 'Fueron igual de rápidos' }]} />
      <Btn kind="primary" onClick={check}>Comprobar ejercicios</Btn>
      <Feedback ok={fb.ok} text={fb.text} />
      {done && <p className="text-[#7ee08a] font-semibold">Ejercicios completados.</p>}
      <Hints id="s3_rate" hints={['Primero calcula el cambio total (final − inicial) y luego divídelo entre los días.', 'Lunes a miércoles: 3,3 − 2,4 = 0,9 m; hay 2 días entre ellos.', 'Escribe los números con coma o punto; en disminuciones usa signo menos.']} />
    </Shell>
  );
}
void DAYS;
