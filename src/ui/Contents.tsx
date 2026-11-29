import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DAYS, DAYS_SHORT, OFFICIAL_CM, SIM_NOTICE, fmtM, fmtVar, meanRate, trendOf, variation, trendLabel, computeStats, type Trend } from '../data/riverData';
import {
  ARG, COMPLETAR, EXTERNAL, GRAFICA_ERR, LECTURA, MODELO, ORDEN_SHUFFLE, PLANO, PRACTICE_SERIES, RANGO, TASA, TOPICS, checkArg, checkClasses, checkCompletar, checkGrafica, checkLectura,
  checkModelo, checkOrden, checkPlano, checkRango, checkTasa, describeQuad, expectedClasses, relacionar, snapPoint, wrongGraph, type Topic,
} from '../data/contents';
import { EX_QUAD, evalQ, type Quad } from '../data/functions';
import { recordContent, useStore } from '../core/state';
import { audio } from '../audio/audio';
import { ScreenShell } from './Screens';
import { Btn } from './components';

/* ------------------------------ Gráfica base (SVG, táctil) ------------------------------ */
const W = 640, H = 340, PL = 66, PR = 22, PT = 30, PB = 46;
const MIN_CM = 200, MAX_CM = 400;
const sx = (d: number) => PL + (d / 6) * (W - PL - PR);
const sy = (cm: number) => H - PB - ((cm - MIN_CM) / (MAX_CM - MIN_CM)) * (H - PT - PB);
const inv = (px: number, py: number) => ({ d: ((px - PL) / (W - PL - PR)) * 6, cm: MIN_CM + ((H - PB - py) / (H - PT - PB)) * (MAX_CM - MIN_CM) });

interface GProps {
  levels?: readonly number[];
  upTo?: number; // muestra solo los primeros n puntos
  segments?: boolean;
  hot?: number[];
  hotB?: number[];
  onPoint?: (i: number) => void;
  onPlot?: (d: number, cm: number) => void;
  ghost?: { day: number; cm: number } | null;
  line?: [number, number] | null; // segmento destacado entre i y j
  guides?: ('max' | 'min')[];
  label: string;
  fn?: Quad | null;
}
function Graph({ levels = OFFICIAL_CM, upTo = 7, segments = true, hot = [], hotB = [], onPoint, onPlot, ghost, line, guides = [], label, fn }: GProps) {
  const pts = levels.slice(0, upTo);
  const st = computeStats(levels);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="w-full h-auto touch-none select-none bg-[#0a1f21] border border-white/15"
      onPointerDown={(e) => {
        if (!onPlot) return;
        const r = e.currentTarget.getBoundingClientRect();
        const p = inv(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H);
        onPlot(p.d, p.cm);
      }}>
      {[200, 250, 300, 350, 400].map((cm) => (
        <g key={cm}><line x1={PL} x2={W - PR} y1={sy(cm)} y2={sy(cm)} stroke="#ffffff1c" /><text x={PL - 8} y={sy(cm) + 4} textAnchor="end" fontSize="19" fill="#b9d3c8" fontFamily="var(--font-mono)">{(cm / 100).toFixed(1).replace('.', ',')}</text></g>
      ))}
      {DAYS_SHORT.map((d, i) => (
        <g key={d}><line x1={sx(i)} x2={sx(i)} y1={PT} y2={H - PB} stroke="#ffffff10" /><text x={sx(i)} y={H - PB + 18} textAnchor="middle" fontSize="19" fill="#b9d3c8">{d}</text></g>
      ))}
      <line x1={PL} x2={PL} y1={PT} y2={H - PB} stroke="#F3EEE0" strokeWidth="2" /><line x1={PL} x2={W - PR} y1={H - PB} y2={H - PB} stroke="#F3EEE0" strokeWidth="2" />
      <text x={8} y={PT + 4} fontSize="17" fill="#E8B763">Nivel (m)</text><text x={W - PR} y={H - 4} textAnchor="end" fontSize="17" fill="#E8B763">Día</text>
      {guides.includes('max') && <line x1={PL} x2={W - PR} y1={sy(st.max)} y2={sy(st.max)} stroke="#7ee08a" strokeDasharray="6 4" />}
      {guides.includes('min') && <line x1={PL} x2={W - PR} y1={sy(st.min)} y2={sy(st.min)} stroke="#ff9a6a" strokeDasharray="6 4" />}
      {fn && <polyline fill="none" stroke="#b48cff" strokeWidth="3" points={Array.from({ length: 61 }, (_, k) => { const x = k / 10; return `${sx(x)},${sy(evalQ(fn, x) * 100)}`; }).join(' ')} />}
      {segments && pts.length > 1 && <polyline fill="none" stroke="#E8B763" strokeWidth="3" strokeLinejoin="round" points={pts.map((v, i) => `${sx(i)},${sy(v)}`).join(' ')} />}
      {line && <line x1={sx(line[0])} y1={sy(levels[line[0]])} x2={sx(line[1])} y2={sy(levels[line[1]])} stroke="#50C8C3" strokeWidth="6" strokeLinecap="round" />}
      {pts.map((v, i) => (
        <g key={i} onPointerDown={(e) => { if (onPoint) { e.stopPropagation(); onPoint(i); } }} style={{ cursor: onPoint ? 'pointer' : 'default' }}>
          <circle cx={sx(i)} cy={sy(v)} r={22} fill="transparent" />
          <circle cx={sx(i)} cy={sy(v)} r={hot.includes(i) || hotB.includes(i) ? 10 : 7} fill={hot.includes(i) ? '#50C8C3' : hotB.includes(i) ? '#7ee08a' : '#122D30'} stroke="#E8B763" strokeWidth="3" />
        </g>
      ))}
      {ghost && <g><circle cx={sx(ghost.day)} cy={sy(ghost.cm)} r="9" fill="#50C8C3" fillOpacity=".35" stroke="#50C8C3" strokeWidth="3" /><text x={sx(ghost.day) + 12} y={sy(ghost.cm) - 10} fontSize="18" fill="#9fe8e4" fontFamily="var(--font-mono)">({DAYS_SHORT[ghost.day]}; {fmtM(ghost.cm, { unit: false })})</text></g>}
    </svg>
  );
}

const Table = ({ levels = OFFICIAL_CM, sel = [], onCell }: { levels?: readonly number[]; sel?: number[]; onCell?: (i: number) => void }) => (
  <table className="w-full text-sm" style={{ fontFamily: 'var(--font-mono)' }}>
    <thead><tr className="text-[#E8B763]"><th className="text-left py-1 font-normal">Día</th><th className="text-right font-normal">Nivel (m)</th></tr></thead>
    <tbody>{levels.map((v, i) => (
      <tr key={i} className={`border-t border-white/10 ${sel.includes(i) ? 'bg-[#50C8C3]/25' : ''}`}>
        <td className="py-1">{onCell ? <button type="button" className="min-h-[36px] text-left underline-offset-2 hover:underline" onClick={() => onCell(i)}>{DAYS[i]}</button> : DAYS[i]}</td>
        <td className="text-right tabular-nums">{fmtM(v, { unit: false })}</td>
      </tr>
    ))}</tbody>
  </table>
);

/* ------------------------------ Bloques de interfaz ------------------------------ */
const Block = ({ n, title, children }: { n: string; title: string; children: ReactNode }) => (
  <section className="border-t border-white/15 pt-4 space-y-3">
    <h3 className="flex flex-wrap items-baseline gap-x-3"><span className="text-[#E8B763] text-xs tracking-[.2em]" style={{ fontFamily: 'var(--font-mono)' }}>{n}</span><span className="text-lg" style={{ fontFamily: 'var(--font-display)' }}>{title}</span></h3>
    {children}
  </section>
);
const Verdict = ({ ok, text }: { ok: boolean | null; text: string }) => (
  <p role="status" className={`text-sm border-l-4 pl-3 py-1 ${ok === null ? 'border-white/25 text-[#F3EEE0]/80' : ok ? 'border-[#7ee08a] text-[#d9f7de]' : 'border-[#E8B763] text-[#F3EEE0]'}`}>{text}</p>
);
const fmt1 = (cm: number) => fmtM(cm, { unit: false });

/* ------------------------------ Demostraciones y prácticas por tema ------------------------------ */
function Lectura({ rec }: { rec: (p?: { demo?: boolean; practice?: boolean }) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [fb, setFb] = useState<{ ok: boolean | null; t: string }>({ ok: null, t: LECTURA.question });
  return (
    <>
      <Block n="02 · DEMOSTRACIÓN" title="Toca un día: la tabla y la gráfica responden juntas">
        <div className="grid md:grid-cols-[1fr_14rem] gap-4 items-start">
          <Graph label="Gráfica de nivel del agua por día" hot={sel === null ? [] : [sel]} onPoint={(i) => { setSel(i); rec({ demo: true }); audio.sfx('click'); }} />
          <Table sel={sel === null ? [] : [sel]} onCell={(i) => { setSel(i); rec({ demo: true }); }} />
        </div>
        <Verdict ok={null} text={sel === null ? 'Selecciona un punto o una fila.' : `${DAYS[sel]}: ${fmtM(OFFICIAL_CM[sel])}. Tabla y gráfica muestran el mismo dato.`} />
      </Block>
      <Block n="03 · PRÁCTICA" title="Leer directamente en la gráfica">
        <Graph label="Gráfica para práctica" hot={pick === null ? [] : [pick]} onPoint={(i) => { setPick(i); const ok = checkLectura(i); rec({ practice: ok }); audio.sfx(ok ? 'ok' : 'err'); setFb(ok ? { ok, t: `Sí: ${DAYS[i]} con ${fmtM(OFFICIAL_CM[i])}, el punto más alto de la gráfica.` } : { ok, t: `${DAYS[i]} tuvo ${fmtM(OFFICIAL_CM[i])}. Compara la altura de los puntos: busca el más alto.` }); }} />
        <Verdict ok={fb.ok} text={fb.t} />
      </Block>
    </>
  );
}

function Plano({ rec }: { rec: (p?: { demo?: boolean; practice?: boolean }) => void }) {
  const [g, setG] = useState<{ day: number; cm: number } | null>(null);
  const [pp, setPp] = useState<{ day: number; cm: number } | null>(null);
  const [tries, setTries] = useState(0);
  const [done, setDone] = useState(false);
  const [fb, setFb] = useState<{ ok: boolean | null; t: string }>({ ok: null, t: `Ubica el punto (${DAYS[PLANO.day]}; ${fmtM(PLANO.cm, { unit: false })} m) tocando el plano y luego pulsa «Comprobar».` });
  return (
    <>
      <Block n="02 · DEMOSTRACIÓN" title="Mueve un punto y lee su coordenada">
        <Graph label="Plano cartesiano" segments={false} levels={[]} ghost={g} onPlot={(d, cm) => { setG(snapPoint(d, cm)); rec({ demo: true }); audio.sfx('place'); }} />
        <Verdict ok={null} text={g ? `Coordenada: (${DAYS[g.day]}; ${fmt1(g.cm)} m). El primer valor es el día (horizontal), el segundo el nivel (vertical).` : 'Toca cualquier lugar del plano.'} />
      </Block>
      <Block n="03 · PRÁCTICA" title="Ubicar una coordenada">
        <Graph label="Plano para ubicar una coordenada" segments={false} levels={[]} ghost={pp} onPlot={(d, cm) => { if (!done) { setPp(snapPoint(d, cm)); audio.sfx('place'); } }} />
        <div className="flex flex-wrap gap-2 items-center">
          <Btn kind="primary" disabled={!pp || done} onClick={() => {
            const ok = !!pp && checkPlano(pp);
            setTries(tries + 1);
            if (ok) { setDone(true); rec({ practice: true }); audio.sfx('ok'); setFb({ ok, t: 'Correcto: el día está en el eje horizontal y el nivel en el vertical.' }); }
            else {
              audio.sfx('err');
              const dd = pp!.day - PLANO.day;
              const dc = pp!.cm - PLANO.cm;
              // ayuda escalonada: primero el eje, luego la dirección (no se revela el valor)
              setFb({ ok: false, t: tries < 1 ? (dd !== 0 ? 'El día no coincide: revisa el eje horizontal.' : 'El día es correcto; revisa el nivel en el eje vertical.') : `${dd !== 0 ? (dd > 0 ? 'Mueve el punto a la izquierda. ' : 'Mueve el punto a la derecha. ') : ''}${dc !== 0 ? (dc > 0 ? 'Más abajo.' : 'Más arriba.') : ''}` });
            }
          }}>Comprobar</Btn>
          {tries >= 3 && !done && <span className="text-sm text-[#F3EEE0]/80">Repasa la lectura de coordenadas arriba: primero el día, luego el nivel.</span>}
        </div>
        <Verdict ok={fb.ok} text={fb.t} />
      </Block>
    </>
  );
}

function Graficas({ rec }: { rec: (p?: { demo?: boolean; practice?: boolean }) => void }) {
  const [n, setN] = useState(3);
  const [seg, setSeg] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [fb, setFb] = useState<{ ok: boolean | null; t: string }>({ ok: null, t: 'Compara la gráfica con la tabla y toca el punto mal ubicado.' });
  const wg = useMemo(wrongGraph, []);
  return (
    <>
      <Block n="02 · DEMOSTRACIÓN" title="Construye la gráfica registro a registro">
        <Graph label="Gráfica en construcción" upTo={n} segments={seg} />
        <div className="flex flex-wrap gap-4 items-center">
          <label className="flex items-center gap-3 text-sm">Registros: <strong>{n}</strong>
            <input type="range" min={1} max={7} value={n} onChange={(e) => { setN(Number(e.target.value)); rec({ demo: true }); }} className="w-40 h-8 accent-[#50C8C3]" aria-label="Cantidad de registros ubicados" /></label>
          <label className="flex items-center gap-2 text-sm min-h-[44px]"><input type="checkbox" className="w-5 h-5 accent-[#E8B763]" checked={seg} onChange={(e) => { setSeg(e.target.checked); rec({ demo: true }); }} /> Unir con segmentos</label>
        </div>
        <Verdict ok={null} text={seg ? 'Los segmentos unen puntos consecutivos: muestran la tendencia, no datos nuevos.' : 'Primero van los puntos medidos.'} />
      </Block>
      <Block n="03 · PRÁCTICA" title="Corregir una gráfica equivocada">
        <div className="grid md:grid-cols-[1fr_14rem] gap-4 items-start">
          <Graph label="Gráfica con un error" levels={wg} hotB={pick === null ? [] : [pick]} onPoint={(i) => { setPick(i); const ok = checkGrafica(i); rec({ practice: ok }); audio.sfx(ok ? 'ok' : 'err'); setFb(ok ? { ok, t: `Sí: ${DAYS[i]} debía estar en ${fmtM(OFFICIAL_CM[i])} y la gráfica lo mostraba en ${fmtM(wg[i])}.` } : { ok, t: `${DAYS[i]} sí coincide con la tabla (${fmtM(OFFICIAL_CM[i])}). Revisa los demás.` }); }} />
          <Table />
        </div>
        <Verdict ok={fb.ok} text={fb.t} />
        {GRAFICA_ERR.idx < 0 && null}
      </Block>
    </>
  );
}

const TRENDS: { v: Trend; l: string }[] = [{ v: 'aumento', l: 'Aumenta' }, { v: 'disminucion', l: 'Disminuye' }, { v: 'sin-variacion', l: 'Igual' }];
function Variaciones({ rec }: { rec: (p?: { demo?: boolean; practice?: boolean }) => void }) {
  const [a, setA] = useState(0);
  const [b, setB] = useState(2);
  const [cls, setCls] = useState<(Trend | null)[]>(Array(6).fill(null));
  const [fb, setFb] = useState<{ ok: boolean | null; t: string }>({ ok: null, t: 'Clasifica cada tramo de esta otra semana simulada y pulsa «Comprobar».' });
  const v = variation(OFFICIAL_CM[a], OFFICIAL_CM[b]);
  return (
    <>
      <Block n="02 · DEMOSTRACIÓN" title="Elige dos días y mira la variación">
        <Graph label="Intervalo seleccionado" hot={[a]} hotB={[b]} line={[a, b]} />
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <label className="flex items-center gap-3">Día inicial <strong className="w-10">{DAYS_SHORT[a]}</strong><input type="range" min={0} max={6} value={a} onChange={(e) => { setA(Number(e.target.value)); rec({ demo: true }); }} className="flex-1 h-8 accent-[#50C8C3]" aria-label="Día inicial" /></label>
          <label className="flex items-center gap-3">Día final <strong className="w-10">{DAYS_SHORT[b]}</strong><input type="range" min={0} max={6} value={b} onChange={(e) => { setB(Number(e.target.value)); rec({ demo: true }); }} className="flex-1 h-8 accent-[#7ee08a]" aria-label="Día final" /></label>
        </div>
        <Verdict ok={null} text={`Variación = ${fmt1(OFFICIAL_CM[b])} − ${fmt1(OFFICIAL_CM[a])} = ${fmtVar(v)} → ${trendLabel(trendOf(v))}.`} />
      </Block>
      <Block n="03 · PRÁCTICA" title="Clasificar los seis tramos">
        <Graph label="Semana de práctica" levels={PRACTICE_SERIES} />
        <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
          {cls.map((c, i) => (
            <li key={i} className="flex items-center gap-2 text-sm"><span className="w-28 shrink-0" style={{ fontFamily: 'var(--font-mono)' }}>{DAYS_SHORT[i]} → {DAYS_SHORT[i + 1]}</span>
              <span className="flex" role="group" aria-label={`Tramo ${DAYS_SHORT[i]} a ${DAYS_SHORT[i + 1]}`}>{TRENDS.map((t) => <button key={t.v} type="button" aria-pressed={c === t.v} onClick={() => { const n = [...cls]; n[i] = t.v; setCls(n); audio.sfx('click'); }} className={`min-h-[40px] px-2 border text-xs ${c === t.v ? 'bg-[#E8B763] text-[#122D30] border-[#E8B763]' : 'border-white/25'}`}>{t.l}</button>)}</span></li>
          ))}
        </ul>
        <Btn kind="primary" disabled={cls.some((c) => c === null)} onClick={() => {
          const ok = checkClasses(cls);
          rec({ practice: ok });
          audio.sfx(ok ? 'ok' : 'err');
          const exp = expectedClasses();
          const bad = cls.map((c, i) => (c === exp[i] ? -1 : i)).filter((i) => i >= 0);
          setFb(ok ? { ok, t: 'Todos los tramos bien clasificados: el signo de (final − inicial) decide.' } : { ok, t: `Revisa ${bad.length === 1 ? 'el tramo' : 'los tramos'} ${bad.map((i) => `${DAYS_SHORT[i]}→${DAYS_SHORT[i + 1]}`).join(', ')}: calcula final − inicial y mira el signo.` });
        }}>Comprobar</Btn>
        <Verdict ok={fb.ok} text={fb.t} />
      </Block>
    </>
  );
}

function Extremos({ rec }: { rec: (p?: { demo?: boolean; practice?: boolean }) => void }) {
  const [g, setG] = useState<('max' | 'min')[]>([]);
  const [txt, setTxt] = useState('');
  const [fb, setFb] = useState<{ ok: boolean | null; t: string }>({ ok: null, t: RANGO.question });
  const st = computeStats(OFFICIAL_CM);
  const tog = (k: 'max' | 'min') => { setG(g.includes(k) ? g.filter((x) => x !== k) : [...g, k]); rec({ demo: true }); };
  return (
    <>
      <Block n="02 · DEMOSTRACIÓN" title="Muestra el máximo y el mínimo">
        <Graph label="Máximo y mínimo" guides={g} hot={g.includes('max') ? st.maxIdx : []} hotB={g.includes('min') ? st.minIdx : []} />
        <div className="flex gap-2"><Btn kind={g.includes('max') ? 'ok' : 'ghost'} onClick={() => tog('max')}>Máximo</Btn><Btn kind={g.includes('min') ? 'ok' : 'ghost'} onClick={() => tog('min')}>Mínimo</Btn></div>
        <Verdict ok={null} text={g.length === 2 ? `Máximo ${fmtM(st.max)} (${DAYS[st.maxIdx[0]]}) − mínimo ${fmtM(st.min)} (${DAYS[st.minIdx[0]]}) = rango ${fmtM(st.range)}.` : 'Activa ambos para ver cómo se forma el rango.'} />
      </Block>
      <Block n="03 · PRÁCTICA" title="Escribir el rango">
        <div className="flex flex-wrap gap-2 items-end">
          <label className="text-sm">Rango (m)<input value={txt} inputMode="decimal" onChange={(e) => setTxt(e.target.value)} className="block mt-1 w-32 min-h-[44px] bg-[#0a1f21] border border-white/30 px-3 text-lg" style={{ fontFamily: 'var(--font-mono)' }} placeholder="0,0" /></label>
          <Btn kind="primary" disabled={!txt.trim()} onClick={() => { const ok = checkRango(txt); rec({ practice: ok }); audio.sfx(ok ? 'ok' : 'err'); setFb(ok ? { ok, t: `Correcto: ${fmtM(st.max)} − ${fmtM(st.min)} = ${fmtM(st.range)}.` } : { ok, t: 'Recuerda: rango = máximo − mínimo. Activa los dos valores en la demostración y réstalos.' }); }}>Comprobar</Btn>
        </div>
        <Verdict ok={fb.ok} text={fb.t} />
      </Block>
    </>
  );
}

function Tasa({ rec }: { rec: (p?: { demo?: boolean; practice?: boolean }) => void }) {
  const [a, setA] = useState(0);
  const [b, setB] = useState(2);
  const [txt, setTxt] = useState('');
  const [fb, setFb] = useState<{ ok: boolean | null; t: string }>({ ok: null, t: `Calcula la tasa media entre ${DAYS[TASA.i]} y ${DAYS[TASA.j]}, en m/día.` });
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const rate = hi === lo ? 0 : meanRate(OFFICIAL_CM, lo, hi) / 100;
  return (
    <>
      <Block n="02 · DEMOSTRACIÓN" title="Misma variación, distinta tasa">
        <Graph label="Tasa media entre dos días" hot={[lo]} hotB={[hi]} line={[lo, hi]} />
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <label className="flex items-center gap-3">Desde <strong className="w-10">{DAYS_SHORT[a]}</strong><input type="range" min={0} max={6} value={a} onChange={(e) => { setA(Number(e.target.value)); rec({ demo: true }); }} className="flex-1 h-8 accent-[#50C8C3]" aria-label="Desde" /></label>
          <label className="flex items-center gap-3">Hasta <strong className="w-10">{DAYS_SHORT[b]}</strong><input type="range" min={0} max={6} value={b} onChange={(e) => { setB(Number(e.target.value)); rec({ demo: true }); }} className="flex-1 h-8 accent-[#7ee08a]" aria-label="Hasta" /></label>
        </div>
        <Verdict ok={null} text={hi === lo ? 'Elige dos días distintos.' : `Δnivel = ${fmtVar(OFFICIAL_CM[hi] - OFFICIAL_CM[lo])} en ${hi - lo} día(s) → tasa media = ${String(rate.toFixed(3)).replace('.', ',')} m/día.`} />
      </Block>
      <Block n="03 · PRÁCTICA" title="Calcular una tasa media">
        <div className="flex flex-wrap gap-2 items-end">
          <label className="text-sm">Tasa (m/día)<input value={txt} inputMode="decimal" onChange={(e) => setTxt(e.target.value)} className="block mt-1 w-32 min-h-[44px] bg-[#0a1f21] border border-white/30 px-3 text-lg" style={{ fontFamily: 'var(--font-mono)' }} placeholder="0,00" /></label>
          <Btn kind="primary" disabled={!txt.trim()} onClick={() => { const ok = checkTasa(txt); rec({ practice: ok }); audio.sfx(ok ? 'ok' : 'err'); setFb(ok ? { ok, t: `Correcto: (${fmt1(OFFICIAL_CM[TASA.j])} − ${fmt1(OFFICIAL_CM[TASA.i])}) ÷ ${TASA.j - TASA.i} días = ${String(TASA.mPerDay.toFixed(2)).replace('.', ',')} m/día.` } : { ok, t: 'Primero la variación (final − inicial) y luego divídela entre los días transcurridos.' }); }}>Comprobar</Btn>
        </div>
        <Verdict ok={fb.ok} text={fb.t} />
      </Block>
    </>
  );
}

function Argumentacion({ rec }: { rec: (p?: { demo?: boolean; practice?: boolean }) => void }) {
  const [sel, setSel] = useState<number[]>([]);
  const [fb, setFb] = useState<{ ok: boolean | null; t: string }>({ ok: null, t: 'Marca las filas de la tabla que respaldan la afirmación.' });
  const tog = (i: number) => { setSel(sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i]); rec({ demo: true }); audio.sfx('click'); };
  return (
    <>
      <Block n="02 · DEMOSTRACIÓN" title="Afirmación + evidencia + conclusión">
        <p className="border-l-4 border-[#E8B763] pl-3">Afirmación: «{ARG.claim}»</p>
        <p className="text-sm text-[#F3EEE0]/85">Una buena justificación cita valores: «El lunes fue {fmtM(OFFICIAL_CM[0])} y el miércoles {fmtM(OFFICIAL_CM[2])}; como {fmtM(OFFICIAL_CM[2])} {'>'} {fmtM(OFFICIAL_CM[0])}, hubo aumento de {fmtVar(OFFICIAL_CM[2] - OFFICIAL_CM[0])}.» Y recuerda: son datos simulados.</p>
      </Block>
      <Block n="03 · PRÁCTICA" title="Elegir la evidencia">
        <div className="grid md:grid-cols-[1fr_14rem] gap-4 items-start">
          <Graph label="Gráfica de apoyo" hot={sel} />
          <Table sel={sel} onCell={tog} />
        </div>
        <Btn kind="primary" disabled={!sel.length} onClick={() => {
          const r = checkArg(sel);
          rec({ practice: r === 'ok' });
          audio.sfx(r === 'ok' ? 'ok' : 'err');
          setFb(r === 'ok' ? { ok: true, t: 'Evidencia suficiente: comparas el valor inicial y el final de la afirmación.' } : r === 'falta' ? { ok: false, t: 'Falta algún dato que la afirmación menciona: ¿entre qué días se compara?' } : { ok: false, t: 'Incluiste datos de días que la afirmación no usa. Deja solo lo necesario.' });
        }}>Comprobar evidencia</Btn>
        <Verdict ok={fb.ok} text={fb.t} />
      </Block>
    </>
  );
}

function Modelacion({ rec }: { rec: (p?: { demo?: boolean; practice?: boolean }) => void }) {
  const [q, setQ] = useState<Quad>({ ...EX_QUAD });
  const [txt, setTxt] = useState('');
  const [fb, setFb] = useState<{ ok: boolean | null; t: string }>({ ok: null, t: `Para y = ${String(MODELO.q.b).replace('.', ',')}x + ${String(MODELO.q.c).replace('.', ',')}, ¿cuánto vale y cuando x = ${MODELO.x}?` });
  const set = (k: keyof Quad, v: number) => { setQ({ ...q, [k]: v }); rec({ demo: true }); };
  const sl = (k: keyof Quad, min: number, max: number, step: number) => (
    <label className="flex items-center gap-3 text-sm"><span className="w-6" style={{ fontFamily: 'var(--font-mono)' }}>{k}</span><input type="range" min={min} max={max} step={step} value={q[k]} onChange={(e) => set(k, Number(e.target.value))} className="flex-1 h-8 accent-[#b48cff]" aria-label={`Parámetro ${k}`} /><span className="w-14 text-right tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>{String(q[k]).replace('.', ',')}</span></label>
  );
  return (
    <>
      <Block n="02 · DEMOSTRACIÓN · PROFUNDIZACIÓN (opcional)" title="Mueve a, b y c">
        <Graph label="Gráfica de la función" segments={false} levels={[]} fn={q} />
        <div className="grid sm:grid-cols-3 gap-3">{sl('a', -0.3, 0.3, 0.05)}{sl('b', -1.5, 1.5, 0.1)}{sl('c', 1, 3.8, 0.1)}</div>
        <ul className="text-sm space-y-1 border-l-4 border-[#b48cff] pl-3" aria-live="polite">{describeQuad(q).map((t) => <li key={t}>{t}</li>)}</ul>
        <p className="text-xs text-[#F3EEE0]/70">La descripción se recalcula con tus parámetros. El modelo tridimensional con rieles está en la Estación 7, que se abre al terminar la expedición.</p>
      </Block>
      <Block n="03 · PRÁCTICA" title="Evaluar una función">
        <div className="flex flex-wrap gap-2 items-end">
          <label className="text-sm">y (m)<input value={txt} inputMode="decimal" onChange={(e) => setTxt(e.target.value)} className="block mt-1 w-32 min-h-[44px] bg-[#0a1f21] border border-white/30 px-3 text-lg" style={{ fontFamily: 'var(--font-mono)' }} placeholder="0,0" /></label>
          <Btn kind="primary" disabled={!txt.trim()} onClick={() => { const ok = checkModelo(txt); rec({ practice: ok }); audio.sfx(ok ? 'ok' : 'err'); setFb(ok ? { ok, t: `Correcto: 0,3 · ${MODELO.x} + 2 = ${String(MODELO.answer).replace('.', ',')} m.` } : { ok, t: 'Sustituye x por 5, multiplica por la pendiente y suma el término independiente.' }); }}>Comprobar</Btn>
        </div>
        <Verdict ok={fb.ok} text={fb.t} />
      </Block>
    </>
  );
}

/* ------------------------------ Biblioteca nativa (equivalentes a Ordenar, Relacionar y Completar) ------------------------------ */
function Biblioteca() {
  const [order, setOrder] = useState<number[]>([...ORDEN_SHUFFLE]);
  const [okO, setOkO] = useState<boolean | null>(null);
  const rel = useMemo(() => relacionar(), []);
  const [pairL, setPairL] = useState<number | null>(null);
  const shuffled = useMemo(() => [2, 0, 3, 1], []);
  const [pairs, setPairs] = useState<Record<number, number>>({});
  const [okR, setOkR] = useState<boolean | null>(null);
  const [day, setDay] = useState('');
  const [txt, setTxt] = useState('');
  const [okC, setOkC] = useState<boolean | null>(null);
  const move = (i: number, d: number) => { const n = [...order]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; setOrder(n); setOkO(null); audio.sfx('click'); };
  return (
    <section className="space-y-6">
      <p className="text-sm text-[#F3EEE0]/80">Tres actividades nativas: funcionan sin conexión y no afectan tu evaluación. Son equivalentes a los tipos «Ordenar», «Relacionar columnas» y «Completar» de plataformas externas.</p>
      <div className="border-t border-white/15 pt-4 space-y-2">
        <h4 style={{ fontFamily: 'var(--font-display)' }} className="text-lg">Ordenar · registros cronológicos</h4>
        <ol className="grid sm:grid-cols-2 gap-1">{order.map((d, i) => (
          <li key={d} className="flex items-center gap-2 border border-white/15 px-2"><span className="w-6 text-[#E8B763]" style={{ fontFamily: 'var(--font-mono)' }}>{i + 1}</span><span className="flex-1">{DAYS[d]} · {fmtM(OFFICIAL_CM[d])}</span>
            <button type="button" aria-label={`Subir ${DAYS[d]}`} className="min-w-[44px] min-h-[44px]" onClick={() => move(i, -1)}>▲</button><button type="button" aria-label={`Bajar ${DAYS[d]}`} className="min-w-[44px] min-h-[44px]" onClick={() => move(i, 1)}>▼</button></li>))}</ol>
        <Btn onClick={() => { const ok = checkOrden(order); setOkO(ok); audio.sfx(ok ? 'ok' : 'err'); }}>Comprobar orden</Btn>
        {okO !== null && <Verdict ok={okO} text={okO ? 'Orden cronológico correcto: Lunes a Domingo.' : 'Aún no: la posición horizontal siempre representa el tiempo, de lunes a domingo.'} />}
      </div>
      <div className="border-t border-white/15 pt-4 space-y-2">
        <h4 style={{ fontFamily: 'var(--font-display)' }} className="text-lg">Relacionar columnas · tramo y variación</h4>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
          <div className="space-y-1">{rel.map((r, i) => <button key={i} type="button" onClick={() => setPairL(i)} aria-pressed={pairL === i} className={`w-full min-h-[44px] text-left px-3 border ${pairL === i ? 'border-[#E8B763] bg-[#E8B763]/15' : 'border-white/20'} ${pairs[i] !== undefined ? 'opacity-60' : ''}`}>{r.interval}{pairs[i] !== undefined && <span className="float-right text-[#50C8C3]">→ {fmtVar(rel[pairs[i]].cm)}</span>}</button>)}</div>
          <div className="space-y-1">{shuffled.map((k) => <button key={k} type="button" disabled={pairL === null} onClick={() => { if (pairL !== null) { setPairs({ ...pairs, [pairL]: k }); setPairL(null); setOkR(null); audio.sfx('place'); } }} className="w-full min-h-[44px] text-left px-3 border border-white/20 disabled:opacity-50" style={{ fontFamily: 'var(--font-mono)' }}>{fmtVar(rel[k].cm)}</button>)}</div>
        </div>
        <div className="flex gap-2"><Btn disabled={Object.keys(pairs).length < rel.length} onClick={() => { const ok = rel.every((_, i) => pairs[i] === i); setOkR(ok); audio.sfx(ok ? 'ok' : 'err'); }}>Comprobar</Btn><Btn onClick={() => { setPairs({}); setOkR(null); setPairL(null); }}>Reiniciar</Btn></div>
        {okR !== null && <Verdict ok={okR} text={okR ? 'Todos los tramos coinciden: variación = final − inicial.' : 'Alguna pareja no coincide. Recalcula final − inicial en la tabla.'} />}
      </div>
      <div className="border-t border-white/15 pt-4 space-y-2">
        <h4 style={{ fontFamily: 'var(--font-display)' }} className="text-lg">Completar · el máximo de la semana</h4>
        <p className="flex flex-wrap items-center gap-2">El nivel máximo se registró el
          <select value={day} onChange={(e) => { setDay(e.target.value); setOkC(null); }} className="min-h-[44px] bg-[#0a1f21] border border-white/30 px-2" aria-label="Día del máximo"><option value="">elige…</option>{DAYS.map((d) => <option key={d}>{d}</option>)}</select>
          y fue de <input value={txt} inputMode="decimal" onChange={(e) => { setTxt(e.target.value); setOkC(null); }} className="w-24 min-h-[44px] bg-[#0a1f21] border border-white/30 px-2" style={{ fontFamily: 'var(--font-mono)' }} aria-label="Valor máximo en metros" /> m.</p>
        <Btn disabled={!day || !txt.trim()} onClick={() => { const ok = checkCompletar(day, txt); setOkC(ok); audio.sfx(ok ? 'ok' : 'err'); }}>Comprobar</Btn>
        {okC !== null && <Verdict ok={okC} text={okC ? 'Correcto.' : 'Busca el punto más alto de la gráfica y lee su nivel en metros.'} />}
      </div>
      <div className="border-t border-white/15 pt-4 space-y-2">
        <h4 style={{ fontFamily: 'var(--font-display)' }} className="text-lg">Recursos externos <span className="text-xs text-[#E8B763] ml-2">requieren internet</span></h4>
        <ul className="space-y-1 text-sm">{EXTERNAL.map((e) => <li key={e.url}><a className="underline text-[#9fe8e4]" href={e.url} target="_blank" rel="noopener noreferrer">{e.name}</a> · {e.why}</li>)}</ul>
        <p className="text-xs text-[#F3EEE0]/70">H5P y Educaplay: no se incrustó ninguna actividad porque no se verificó una actividad publicada con permiso de inserción; sus equivalentes nativos están arriba. Ningún servicio externo es necesario para completar la expedición.</p>
      </div>
    </section>
  );
}

/* ------------------------------ Pantalla ------------------------------ */
const VIEW: Record<string, (p: { rec: (p?: { demo?: boolean; practice?: boolean }) => void }) => ReactNode> = {
  lectura: Lectura, plano: Plano, graficas: Graficas, variaciones: Variaciones, extremos: Extremos, tasa: Tasa, argumentacion: Argumentacion, modelacion: Modelacion,
};

export function Contents() {
  const rec = useStore((s) => s.progress.contents);
  const [sel, setSel] = useState<string>('lectura');
  const [lib, setLib] = useState(false);
  useEffect(() => { if (!lib) recordContent(sel); }, [sel, lib]);
  const topic: Topic | undefined = TOPICS.find((t) => t.id === sel);
  const open = (id: string) => { setSel(id); setLib(false); recordContent(id); audio.sfx('page'); };
  const View = topic ? VIEW[topic.id] : null;
  const studied = Object.keys(rec).length;
  return (
    <ScreenShell title="Contenidos" wide>
      <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[15rem_minmax(0,1fr)] gap-6">
        <nav aria-label="Temas" className="md:sticky md:top-16 self-start min-w-0">
          <ol className="flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0">
            {TOPICS.map((t, i) => (
              <li key={t.id} className="shrink-0">
                <button type="button" aria-current={!lib && sel === t.id} onClick={() => open(t.id)} className={`w-full min-h-[44px] text-left px-3 py-2 border-l-4 text-sm ${!lib && sel === t.id ? 'border-[#E8B763] bg-white/10' : 'border-white/15 hover:bg-white/5'}`}>
                  <span className="text-[#E8B763] mr-2" style={{ fontFamily: 'var(--font-mono)' }}>{String(i + 1).padStart(2, '0')}</span>{t.title}{rec[t.id]?.practice ? <span className="ml-1 text-[#7ee08a]" aria-label="práctica resuelta">✓</span> : rec[t.id] ? <span className="ml-1 text-white/50" aria-label="consultado">·</span> : null}
                </button>
              </li>
            ))}
            <li className="shrink-0"><button type="button" onClick={() => { setLib(true); audio.sfx('page'); }} className={`w-full min-h-[44px] text-left px-3 py-2 border-l-4 text-sm ${lib ? 'border-[#50C8C3] bg-white/10' : 'border-white/15 hover:bg-white/5'}`}>Biblioteca de recursos</button></li>
          </ol>
          <p className="hidden md:block mt-4 text-xs text-[#F3EEE0]/65">{studied} de {TOPICS.length} temas consultados. Consultar no cambia tu evaluación; si lo haces antes del diagnóstico, el informe lo indica.</p>
        </nav>
        <div className="space-y-5 min-w-0">
          {lib ? <><h2 className="text-2xl" style={{ fontFamily: 'var(--font-display)' }}>Biblioteca de recursos</h2><Biblioteca /></> : topic && View && (
            <>
              <header className="space-y-2">
                <h2 className="text-2xl sm:text-3xl" style={{ fontFamily: 'var(--font-display)' }}>{topic.title}</h2>
                <p className="text-sm text-[#9fe8e4]"><span className="uppercase tracking-[.16em] text-[11px] text-[#E8B763] mr-2">Objetivo</span>{topic.objective}</p>
                {topic.level === 'profundización' && <p className="text-xs text-[#b48cff]">Profundización opcional: excede lo esperado en décimo y no afecta la evaluación.</p>}
              </header>
              <Block n="01 · EXPLICACIÓN" title="Idea central">
                {topic.explain.map((p) => <p key={p} className="leading-relaxed">{p}</p>)}
                <p className="text-xs text-[#F3EEE0]/60">Se aplica en: {topic.station}</p>
              </Block>
              <View rec={(p) => recordContent(topic.id, p)} />
              <p className="text-xs text-[#F3EEE0]/65 border-t border-white/10 pt-3">{SIM_NOTICE}</p>
            </>
          )}
        </div>
      </div>
    </ScreenShell>
  );
}
