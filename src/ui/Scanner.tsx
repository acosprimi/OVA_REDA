/**
 * V3 · Escáner de la vagoneta: lectura en vivo de la altura, marcas A/B, diferencia y tasa media de variación.
 * Se usa en el panel acoplado de la Estación 3 (vagoneta de la maqueta holográfica) y en el HUD mientras se conduce.
 */
import { DAYS, DAYS_SHORT, fmtM } from '../data/riverData';
import { Btn } from './components';

export const heightAt = (levels: readonly number[], pos: number) => {
  const p = Math.max(0, Math.min(levels.length - 1, pos));
  const i = Math.min(levels.length - 2, Math.floor(p));
  return levels[i] + (levels[i + 1] - levels[i]) * (p - i);
};
const fmtRate = (cmPerDay: number) => `${cmPerDay > 0 ? '+' : cmPerDay < 0 ? '−' : ''}${(Math.abs(cmPerDay) / 100).toFixed(2).replace('.', ',')} m/día`;

/** Resultado del análisis entre dos marcas (índices de día enteros). Exportado para pruebas. */
export function analyseMarks(levels: readonly number[], a: number, b: number) {
  const delta = levels[b] - levels[a];
  const days = b - a;
  return { hA: levels[a], hB: levels[b], delta, days, rate: days === 0 ? null : delta / days };
}

export function ScanReadout({ levels, pos, a, b, onMarkA, onMarkB, onClear, compact = false }: {
  levels: readonly number[]; pos: number; a: number | null; b: number | null; onMarkA: () => void; onMarkB: () => void; onClear: () => void; compact?: boolean;
}) {
  const seg = Math.min(levels.length - 2, Math.max(0, Math.floor(pos)));
  const h = heightAt(levels, pos);
  const slope = levels[seg + 1] - levels[seg];
  const an = a !== null && b !== null ? analyseMarks(levels, a, b) : null;
  return (
    <div className="rounded-xl bg-black/35 border border-[#E8B763]/40 p-3 space-y-2 text-sm" aria-live="polite">
      <div className="flex justify-between gap-2 flex-wrap">
        <span>Posición: <strong>{DAYS_SHORT[seg]} → {DAYS_SHORT[seg + 1]}</strong> ({(pos + 1).toFixed(1).replace('.', ',')})</span>
        <span>Altura del riel: <strong className="text-[#E8B763] tabular-nums">{fmtM(Math.round(h))}</strong></span>
      </div>
      {!compact && <p className="text-[#F3EEE0]/80">En este tramo el riel {slope > 0 ? 'sube' : slope < 0 ? 'baja' : 'es plano'}: {fmtM(slope, { sign: true })} en 1 día.</p>}
      <div className="flex gap-2 flex-wrap">
        <Btn onClick={onMarkA} title="Marca A en el día más cercano">Marcar A{a !== null ? ` · ${DAYS_SHORT[a]}` : ''}</Btn>
        <Btn onClick={onMarkB} title="Marca B en el día más cercano">Marcar B{b !== null ? ` · ${DAYS_SHORT[b]}` : ''}</Btn>
        {(a !== null || b !== null) && <Btn onClick={onClear}>Borrar marcas</Btn>}
      </div>
      {an && a !== null && b !== null && (
        <div className="space-y-1 border-t border-white/15 pt-2">
          <p>Altura A ({DAYS[a]}): <strong>{fmtM(an.hA)}</strong> · Altura B ({DAYS[b]}): <strong>{fmtM(an.hB)}</strong>.</p>
          <p>{an.delta === 0 ? 'A y B están a la misma altura.' : `${an.delta > 0 ? 'B está' : 'A está'} ${fmtM(Math.abs(an.delta))} más alto.`} Diferencia (B − A) = {fmtM(an.hB, { unit: false })} − {fmtM(an.hA, { unit: false })} = <strong>{fmtM(an.delta, { sign: true })}</strong>.</p>
          {an.rate === null ? <p>A y B están en el mismo día: no hay tiempo transcurrido, no se puede calcular la tasa.</p> : (
            <p>Tiempo de A a B: <strong>{an.days} {Math.abs(an.days) === 1 ? 'día' : 'días'}</strong>. Tasa media = {fmtM(an.delta, { sign: true })} ÷ {an.days} = <strong className="text-[#E8B763]">{fmtRate(an.rate)}</strong>
              <span className="text-[#F3EEE0]/80"> — es el cambio promedio por día; no significa que el nivel cambiara exactamente eso todos los días.</span></p>
          )}
        </div>
      )}
    </div>
  );
}
