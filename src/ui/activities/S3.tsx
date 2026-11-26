import { useState } from 'react';
import { DAYS, DAYS_SHORT, OFFICIAL_CM, OFFICIAL_STATS, fmtM, intervalName, parseMetersToCm, trendLabel, trendOf, variations, meanRate } from '../../data/riverData';
import { markDone, patchProgress, recordCheck, setState, useStore, say } from '../../core/state';
import { audio } from '../../audio/audio';
import { Btn, Choice, Feedback, Hints, LineGraph, NumInput, Shell, Stepper, useDone } from '../components';

const VARS = variations(OFFICIAL_CM);

export function ScannerPanel() {
  const seen = useStore((s) => s.progress.s3Seen);
  const scanDone = useDone('s3_scan');
  const extDone = useDone('s3_extremes');
  const [tab, setTab] = useState<'scan' | 'ext'>(scanDone ? 'ext' : 'scan');
  const [seg, setSeg] = useState(0);
  const [cls, setCls] = useState<string | null>(null);
  const [val, setVal] = useState(0);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Elige un tramo: se resaltará en el circuito 3D. Clasifícalo y calcula su variación.' });
  const select = (i: number) => {
    setSeg(i);
    setCls(null);
    setVal(0);
    setState({ highlightSeg: i });
    audio.sfx('scan');
    setFb({ ok: null, text: `Tramo ${intervalName(i)}: valor inicial ${fmtM(OFFICIAL_CM[i])}, valor final ${fmtM(OFFICIAL_CM[i + 1])}.` });
  };
  const check = () => {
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
      if (cls !== trendOf(VARS[seg])) parts.push('La clasificación no coincide: compara el valor final con el inicial.');
      if (val !== VARS[seg]) parts.push(Math.sign(val) !== Math.sign(VARS[seg]) ? 'Revisa el signo de la variación (final − inicial).' : 'Revisa el cálculo: resta el valor inicial al final.');
      setFb({ ok, text: parts.join(' ') });
    }
  };
  return (
    <Shell title="Escáner de variaciones" subtitle="Analiza los seis tramos del circuito (datos simulados)" wide>
      <div className="rounded-xl bg-black/25 p-3 text-center text-lg"><strong className="text-[#E8B763]">Variación = valor final − valor inicial</strong></div>
      <div role="tablist" className="flex gap-2 flex-wrap">
        <Btn kind={tab === 'scan' ? 'primary' : 'ghost'} onClick={() => setTab('scan')}>1 · Analizar tramos ({seen.filter(Boolean).length}/6)</Btn>
        <Btn kind={tab === 'ext' ? 'primary' : 'ghost'} disabled={!scanDone} onClick={() => setTab('ext')}>2 · Extremos {extDone ? '(listo)' : ''}</Btn>
      </div>
      {tab === 'scan' ? (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <LineGraph levels={[...OFFICIAL_CM]} highlight={seg} showVars={scanDone} compact />
            <div className="grid grid-cols-3 gap-2">
              {VARS.map((_, i) => (
                <button key={i} type="button" onClick={() => select(i)} aria-pressed={seg === i} className={`min-h-[44px] rounded-lg border-2 font-semibold ${seg === i ? 'border-[#E8B763] bg-[#E8B763]/25' : 'border-white/25 bg-white/5'} ${seen[i] ? 'ring-2 ring-[#7ee08a]/70' : ''}`}>
                  {DAYS_SHORT[i]}→{DAYS_SHORT[i + 1]} {seen[i] ? '✓' : ''}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            <h3 className="font-bold text-lg">Tramo {intervalName(seg)}</h3>
            <p>Inicial: <strong>{fmtM(OFFICIAL_CM[seg])}</strong> · Final: <strong>{fmtM(OFFICIAL_CM[seg + 1])}</strong></p>
            <Choice value={cls} onChange={setCls} label="El nivel en este tramo tuvo…" options={[{ v: 'aumento', label: 'Aumento' }, { v: 'disminucion', label: 'Disminución' }, { v: 'sin-variacion', label: 'Sin variación' }]} />
            <Stepper label="Variación (final − inicial)" value={val} onChange={setVal} min={-100} max={100} step={10} signed />
            <Btn kind="primary" disabled={!cls} onClick={check}>Comprobar tramo</Btn>
            <Feedback ok={fb.ok} text={fb.text} />
            <Hints id="s3_scan" hints={['Resta: valor final − valor inicial. Si el resultado es positivo hubo aumento.', `En este tramo: ${fmtM(OFFICIAL_CM[seg + 1])} − ${fmtM(OFFICIAL_CM[seg])}.`, 'Un resultado negativo indica disminución: el signo menos significa que el nivel bajó.']} />
          </div>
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
    <div className="grid lg:grid-cols-2 gap-4">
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
    <Shell title="Tablero de tasas de variación" subtitle="Cambio total frente a tasa media (metros por día)" wide>
      <div className="grid sm:grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-black/25 p-3"><strong className="text-[#E8B763]">Variación = valor final − valor inicial</strong></div>
        <div className="rounded-xl bg-black/25 p-3"><strong className="text-[#E8B763]">Tasa media = variación del nivel / tiempo transcurrido</strong><br /><span className="text-sm">unidad: metros por día (m/día)</span></div>
      </div>
      <LineGraph levels={[...OFFICIAL_CM]} compact showVars />
      <div className="grid md:grid-cols-2 gap-4">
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
