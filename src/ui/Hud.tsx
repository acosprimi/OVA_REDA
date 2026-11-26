import { useEffect } from 'react';
import { OFFICIAL_CM, fmtM } from '../data/riverData';
import { STATION_ITEMS, clearMessage, computeReport, isDone, openScreen, patchProgress, setState, stationComplete, useStore, GRADED } from '../core/state';
import { STATION_NAMES } from '../world/layout';
import { game } from '../game/game';
import { useHud } from '../game/hud';
import { Btn, Icon, LineGraph } from './components';
import { isTouchDevice } from '../core/config';

const LABEL: Record<string, string> = {
  s1_sensor: 'usar el sensor de nivel', s1_ruler: 'leer la regla graduada', s1_records: 'ordenar la mesa de registros', s1_terminal: 'cargar los registros en la terminal',
  s2_axes: 'identificar los ejes', s2_points: 'ubicar los 7 puntos', s3_scan: 'analizar los 6 tramos', s3_extremes: 'hallar los extremos', s3_rate: 'resolver las tasas',
  s4_e1: 'experimento 1', s4_e2: 'experimento 2', s4_e3: 'experimento 3', s4_e4: 'experimento 4', s4_e5: 'experimento 5',
  s5_c1: 'baliza de altura máxima', s5_c2: 'sensor de nivel mínimo', s5_c3: 'cambio de vía', s5_c4: 'puente hidráulico', s5_c5: 'calibración del núcleo',
  s6_claim: 'argumentar con datos', s6_report: 'entregar el informe',
};

const Key = ({ k }: { k: string }) => <kbd className="inline-grid place-items-center min-w-[1.6rem] h-7 px-1.5 rounded bg-[#F3EEE0] text-[#122D30] font-bold text-sm shadow">{k}</kbd>;

export function Hud() {
  const hud = useHud();
  const st = useStore((s) => s.station);
  const prog = useStore((s) => s.progress);
  const mode = useStore((s) => s.mode);
  const cam = useStore((s) => s.camera);
  const msg = useStore((s) => s.message);
  const tut = useStore((s) => s.tutorialStep);
  const perf = useStore((s) => s.perfNote);
  const forceTouch = useStore((s) => s.settings.forceTouch);
  const touch = isTouchDevice() || forceTouch;
  const expLevels = prog.exp;

  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => clearMessage(), 10000);
    return () => window.clearTimeout(t);
  }, [msg]);

  const pending = STATION_ITEMS[st].filter((id) => !isDone(prog, id));
  const complete = stationComplete(prog, st);
  const req = STATION_ITEMS.flat();
  const general = Math.round((req.filter((id) => isDone(prog, id)).length / req.length) * 100);
  const rep = computeReport(prog);
  const driving = mode === 'driving';
  const hidden = mode !== 'walking' && mode !== 'driving';
  if (hidden && mode !== 'interacting') return null;

  const tutText = [
    touch ? 'Mueve el joystick para caminar' : 'Muévete con WASD o las flechas',
    touch ? 'Activa «Correr» y muévete' : 'Mantén Shift mientras caminas para correr',
    touch ? 'Pulsa el botón de cámara' : 'Pulsa C para cambiar de cámara',
    touch ? 'Toca el muelle del dron y pulsa Interactuar' : 'Acércate al dron (disco cian a la izquierda) y pulsa E',
  ];

  return (
    <div className="absolute inset-0 z-20 pointer-events-none select-none" style={{ visibility: mode === 'interacting' ? 'hidden' : 'visible' }}>
      {/* Barra superior */}
      <div className="absolute top-2 left-2 right-2 flex items-start justify-between gap-2">
        <div className="pointer-events-auto max-w-[70%] sm:max-w-md rounded-xl bg-[#071b1d]/80 backdrop-blur px-3 py-2 border border-white/15 text-[#F3EEE0]">
          <div className="text-xs uppercase tracking-wider text-[#50C8C3]">Estación {st + 1} · {STATION_NAMES[st]}</div>
          <div className="text-sm sm:text-base">
            {driving ? (hud.ride ? 'Recorriendo el circuito experimental' : complete || st === 5 ? 'Ruta libre hasta la siguiente estación' : 'Termina esta estación para abrir la salida') : complete ? <>Estación completa. Sube a la vagoneta con <Key k="F" /></> : <>Misión: <strong>{LABEL[pending[0]] ?? '—'}</strong>{pending.length > 1 ? ` (+${pending.length - 1})` : ''}</>}
          </div>
          {!hud.ride && (
            <div className="mt-1 grid grid-cols-3 gap-2 text-[11px] sm:text-xs text-[#F3EEE0]/90" aria-label="Indicadores">
              <span title="Distancia hasta la siguiente estación">Distancia: <strong>{driving ? `${Math.round(hud.remaining)} m` : '—'}</strong></span>
              <span title="Progreso general de la expedición">Expedición: <strong>{general}%</strong></span>
              <span title="Desempeño matemático (exactitud)">Desempeño: <strong>{rep.doneCount ? `${rep.performance}%` : '—'}</strong></span>
            </div>
          )}
        </div>
        <div className="pointer-events-auto flex gap-1.5 flex-wrap justify-end">
          <Btn className="!px-3" onClick={() => game?.toggleCamera()} title="Cambiar cámara (C)"><Icon name="cam" /><span className="sr-only">Cámara</span><span className="hidden md:inline text-xs"> {cam === 'third' ? '3ª' : '1ª'}</span></Btn>
          <Btn className="!px-3" onClick={() => openScreen('help')} title="Ayuda de SINU-01 (H)"><Icon name="drone" /><span className="sr-only">Ayuda</span></Btn>
          <Btn className="!px-3" onClick={() => openScreen('journal')} title="Diario"><Icon name="book" /><span className="sr-only">Diario</span></Btn>
          <Btn className="!px-3" onClick={() => openScreen('map')} title="Mapa"><Icon name="map" /><span className="sr-only">Mapa</span></Btn>
          <Btn className="!px-3" onClick={() => game?.pause()} title="Pausa (Esc)"><Icon name="pause" /><span className="sr-only">Pausa</span></Btn>
        </div>
      </div>

      {/* Tutorial interactivo */}
      {!prog.tutorialDone && tut < 4 && !driving && (
        <div className="absolute top-24 sm:top-20 left-1/2 -translate-x-1/2 pointer-events-auto rounded-xl bg-[#E8B763] text-[#122D30] px-4 py-2 font-semibold shadow-xl flex items-center gap-3 max-w-[92%]" role="status">
          <span className="text-xs uppercase font-black">Tutorial {tut + 1}/4</span><span>{tutText[tut]}</span>
          <button className="underline text-sm min-h-[32px]" onClick={() => { setState({ tutorialStep: 4 }); patchProgress(() => ({ tutorialDone: true })); }}>Omitir</button>
        </div>
      )}

      {/* Mensaje de SINU-01 */}
      {msg && (
        <div className="absolute top-36 sm:top-32 left-2 sm:left-1/2 sm:-translate-x-1/2 right-2 sm:right-auto sm:w-[34rem] pointer-events-auto rounded-xl bg-[#0e2a2d]/92 border border-[#50C8C3] p-3 text-[#F3EEE0] shadow-xl flex gap-3" role="status" aria-live="polite">
          <div className="shrink-0 text-[#50C8C3]"><Icon name="drone" size={26} /></div>
          <div className="flex-1 text-sm sm:text-base"><strong className="text-[#50C8C3]">SINU-01:</strong> {msg.text}</div>
          <button onClick={() => clearMessage()} className="shrink-0 min-w-[36px] min-h-[36px] text-white/70 hover:text-white" aria-label="Cerrar mensaje"><Icon name="close" /></button>
        </div>
      )}
      {perf && <div className="absolute bottom-28 left-2 pointer-events-auto rounded-lg bg-[#5a4520]/90 border border-[#E8B763] px-3 py-1.5 text-sm text-[#F3EEE0] max-w-xs flex gap-2">{perf}<button onClick={() => setState({ perfNote: null })} aria-label="Cerrar aviso"><Icon name="close" size={14} /></button></div>}

      {/* Indicaciones contextuales */}
      {!driving && hud.prompt && (
        <div className="absolute bottom-24 sm:bottom-10 left-1/2 -translate-x-1/2 pointer-events-auto flex items-center gap-2 rounded-full bg-[#071b1d]/90 border border-[#E8B763] px-4 py-2 text-[#F3EEE0] shadow-lg" role="status">
          <Key k={touch ? (hud.promptKey === 'F' ? 'Subir' : 'Usar') : hud.promptKey} /> <span className="font-semibold">{hud.prompt}</span>
        </div>
      )}
      {!driving && hud.prompt === null && hud.lockedMsg && <div className="absolute bottom-24 left-1/2 -translate-x-1/2 rounded-lg bg-[#5a2a1a]/95 border border-[#ff9a6a] px-4 py-2 text-[#F3EEE0]" role="alert">{hud.lockedMsg}</div>}
      {!driving && hud.prompt && hud.lockedMsg && <div className="absolute bottom-40 sm:bottom-24 left-1/2 -translate-x-1/2 rounded-lg bg-[#5a2a1a]/95 border border-[#ff9a6a] px-4 py-2 text-[#F3EEE0]" role="alert">{hud.lockedMsg}</div>}

      {/* HUD de conducción */}
      {driving && (
        <>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(94%,34rem)] rounded-2xl bg-[#071b1d]/85 backdrop-blur border border-white/20 p-3 text-[#F3EEE0] pointer-events-auto" style={{ marginBottom: touch ? '5.5rem' : 0 }}>
            <div className="flex items-center gap-4">
              <svg viewBox="0 0 120 70" className="w-28 shrink-0" role="img" aria-label={`Velocidad ${Math.round(hud.speedKmh)} kilómetros por hora`}>
                <path d="M10 62 A50 50 0 0 1 110 62" stroke="#ffffff33" strokeWidth="9" fill="none" strokeLinecap="round" />
                <path d="M10 62 A50 50 0 0 1 110 62" stroke={hud.reversing ? '#ff9a6a' : '#50C8C3'} strokeWidth="9" fill="none" strokeLinecap="round" strokeDasharray={`${Math.min(1, hud.speed01) * 157} 200`} />
                <text x="60" y="52" textAnchor="middle" fontSize="24" fontWeight="800" fill="#F3EEE0">{Math.round(hud.speedKmh)}</text>
                <text x="60" y="66" textAnchor="middle" fontSize="9" fill="#E8B763">km/h {hud.reversing ? '· reversa' : hud.braking ? '· frenando' : ''}</text>
              </svg>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="text-xs text-[#50C8C3] uppercase">{hud.ride ? 'Fin del circuito' : `Siguiente: ${hud.nextName}`}</div>
                <div className="h-3 rounded-full bg-white/15 overflow-hidden" role="progressbar" aria-label="Progreso hacia la siguiente estación" aria-valuenow={Math.round(hud.legPct * 100)} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-gradient-to-r from-[#50C8C3] to-[#E8B763]" style={{ width: `${hud.legPct * 100}%` }} /></div>
                <div className="text-sm tabular-nums">Distancia restante: <strong>{Math.round(hud.remaining)} m</strong> · Tramo {Math.round(hud.legPct * 100)}%</div>
                {hud.docked ? <div className="text-sm text-[#E8B763] font-semibold">{hud.lockedMsg ?? (hud.prompt ? '' : 'Detenida')} {hud.prompt && <><Key k="F" /> {hud.prompt}</>}</div>
                  : !touch && <div className="text-xs text-[#F3EEE0]/80"><Key k="W" /> acelerar · <Key k="S" /> frenar / retroceder · <Key k="C" /> cámara</div>}
              </div>
            </div>
          </div>
          {hud.circuitT !== null && (
            <div className="absolute top-40 sm:top-24 right-2 w-[min(46%,22rem)] rounded-xl bg-[#071b1d]/85 border border-white/20 p-1.5 pointer-events-none">
              <LineGraph levels={hud.ride ? expLevels : [...OFFICIAL_CM]} yMin={hud.ride ? 100 : 200} yMax={hud.ride ? 500 : 400} yStep={hud.ride ? 100 : 100} marker={hud.circuitDay} compact textAlt={false} showValues={false} height={200} title={hud.ride ? 'Gráfica experimental sincronizada' : 'Gráfica sincronizada con la vagoneta'} />
              <p className="text-[11px] text-center text-[#F3EEE0]/85">Gráfica sincronizada · posición: día {hud.circuitDay !== null ? (hud.circuitDay + 1).toFixed(1).replace('.', ',') : ''} · {hud.ride ? 'datos experimentales' : 'datos oficiales'}</p>
            </div>
          )}
        </>
      )}
      {GRADED.length < 0 && fmtM(0)}
    </div>
  );
}
