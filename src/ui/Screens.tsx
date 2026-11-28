import { voice } from '../audio/voice';
import { VoiceStatus } from './Voice';
import { useEffect, useState, type ReactNode } from 'react';
import { DAYS, OFFICIAL_CM, REFERENCES, SIM_NOTICE, fmtM } from '../data/riverData';
import {
  DEBUG, patchProgress, diagnosticDone, JOURNAL, STATION_ITEMS, canOpenPanel, closeScreen, s7Open, computeReport, getState, isDone, openPanel, openScreen, setState, stationComplete, updateSettings, useStore, GRADED, resetProgress, clearScreens, saveNow, say,
} from '../core/state';
import { STATION_NAMES, stationName } from '../world/layout';
import { LEVELS7, S7_REQUIRES, levelDone, s7Summary } from '../data/station7';
import { closure } from '../data/pedagogy';
import { audio } from '../audio/audio';
import { game } from '../game/game';
import { resolveQuality } from '../core/config';
import { Btn, Icon, LineGraph } from './components';
import { useHud } from '../game/hud';

export function ScreenShell({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose?: () => void; wide?: boolean }) {
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && getState().mode === 'menu') (onClose ?? closeScreen)();
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center p-2 sm:p-6 bg-[#071b1d]/85 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full ${wide ? 'max-w-5xl' : 'max-w-2xl'} max-h-full overflow-y-auto rounded-2xl border border-[#50C8C3]/50 bg-[#0e2a2d]/95 shadow-2xl`}>
        <div className="sticky top-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#0e2a2d] border-b border-white/15 z-10">
          <h2 className="text-xl sm:text-2xl font-bold text-[#E8B763]">{title}</h2>
          <Btn onClick={onClose ?? closeScreen}><Icon name="close" /> Cerrar</Btn>
        </div>
        <div className="p-4 sm:p-6 text-[#F3EEE0] space-y-4 leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------------- Pantalla de inicio ------------------------------------- */
function Landscape({ animate }: { animate: boolean }) {
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="t-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b2f36" /><stop offset=".5" stopColor="#2d7f80" /><stop offset=".82" stopColor="#e9c88a" /><stop offset="1" stopColor="#f0a85e" /></linearGradient>
        <linearGradient id="t-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a8f91" /><stop offset="1" stopColor="#0f4a52" /></linearGradient>
        <radialGradient id="t-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff2c4" /><stop offset="1" stopColor="#fff2c4" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#t-sky)" />
      <circle cx="1130" cy="520" r="240" fill="url(#t-sun)" />
      <circle cx="1130" cy="520" r="62" fill="#fff0bd" />
      <g fill="#0f3d44" opacity=".55" className={animate ? 'sq-drift' : ''}><ellipse cx="300" cy="190" rx="170" ry="26" /><ellipse cx="520" cy="215" rx="110" ry="18" /><ellipse cx="1280" cy="150" rx="150" ry="22" /></g>
      <path d="M0 580 Q220 500 480 560 T980 540 T1600 590 V900H0Z" fill="#1d5a45" />
      <path d="M0 640 Q300 570 640 640 T1280 620 T1600 650 V900H0Z" fill="#2f7a4f" />
      {/* instalación científica: cúpula y torre de monitoreo */}
      <g transform="translate(1010 600)"><path d="M-70 0 A70 70 0 0 1 70 0Z" fill="#e9e3d0" /><rect x="-70" y="0" width="140" height="26" fill="#cfc7ae" /><path d="M-42 -16 A42 42 0 0 1 42 -16" stroke="#50C8C3" strokeWidth="5" fill="none" /><rect x="96" y="-110" width="9" height="136" fill="#0f3d44" /><circle cx="100" cy="-116" r="9" fill="#E8B763" /><path d="M60 -40 L120 -40" stroke="#0f3d44" strokeWidth="4" /></g>
      <path d="M-40 760 C300 690 520 830 860 770 S1400 700 1660 760 L1660 900 L-40 900Z" fill="url(#t-water)" />
      <g stroke="#bff0ea" strokeWidth="3" fill="none" opacity=".55" className={animate ? 'sq-ripple' : ''}><path d="M120 800 q40 -14 80 0 t80 0" /><path d="M520 840 q40 -14 80 0 t80 0" /><path d="M980 810 q40 -14 80 0 t80 0" /><path d="M1280 850 q40 -14 80 0 t80 0" /></g>
      {/* gráfica luminosa: la ruta de los datos */}
      <polyline points="60,705 250,650 440,690 630,610 820,640 1010,570 1200,600 1400,520" stroke="#E8B763" strokeWidth="5" fill="none" strokeLinejoin="round" strokeLinecap="round" opacity=".9" />
      {[[60, 705], [250, 650], [440, 690], [630, 610], [820, 640], [1010, 570], [1200, 600], [1400, 520]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" fill="#122D30" stroke="#E8B763" strokeWidth="4" />)}
      {[[140, 640, 1.1], [1470, 650, 1], [1550, 690, .8]].map(([x, y, k]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`} fill="#0b2a2d"><rect x="-5" y="-180" width="10" height="180" /><path d="M0 -180 q-80 -30 -126 28 q70 -36 126 -6 q56 -40 126 -18 q-44 -58 -126 -4z" /><path d="M0 -176 q-30 -60 -96 -64 q54 10 96 54 q30 -64 98 -70 q-60 14 -98 80z" /></g>
      ))}
    </svg>
  );
}


export function Menu({ onStart }: { onStart: (fresh: boolean) => void }) {
  const hasSave = useStore((s) => s.hasSave);
  const webgl = useStore((s) => s.webgl);
  const q = useStore((s) => s.settings.quality);
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="absolute inset-0 z-30 overflow-y-auto bg-[#122D30] text-[#F3EEE0]">
      <Landscape animate={false} />
      <div className="absolute inset-0 bg-gradient-to-r from-[#071b1d]/95 via-[#071b1d]/70 to-transparent" />
      <div className="relative min-h-full flex flex-col justify-center items-start px-6 sm:px-16 py-10 gap-5">
        <div><p className="uppercase tracking-[.25em] text-xs text-[#b7d3c3]">Expedición científica</p><h1 className="text-5xl sm:text-7xl font-black tracking-tight">SINÚ <span className="text-[#E8B763]">QUEST</span></h1><p className="text-xl text-[#d0e4da]">La ruta de los datos</p></div>
        <nav className="flex flex-col gap-2 w-full max-w-xs" aria-label="Menú principal">
          {webgl && <Btn kind="primary" className="!py-3" onClick={() => hasSave ? setConfirm(true) : onStart(true)}>Iniciar expedición</Btn>}
          {hasSave && webgl && <Btn onClick={() => onStart(false)}>Continuar partida</Btn>}
          <Btn onClick={() => openScreen('contents')}>Contenidos</Btn>
          <Btn onClick={() => openScreen('settings')}>Configuración</Btn>
          <Btn onClick={() => openScreen('credits')}>Créditos</Btn>
          <Btn onClick={() => { clearScreens(); setState({ screen: 'hub' }); }}>Modo accesible 2D</Btn>
          <FullscreenButton />
        </nav>
        <div className="flex flex-wrap gap-2 text-xs"><span>Calidad:</span>{(['auto','high','light'] as const).map(k => <button key={k} type="button" aria-pressed={q===k} onClick={()=>updateSettings({quality:k})} className={`px-3 py-2 rounded border ${q===k?'border-[#E8B763]':'border-white/30'}`}>{k==='auto'?'Auto':k==='high'?'Alta':'Ligera'}</button>)}</div>
        <p className="text-xs text-[#c7d9cd]">Matemáticas · grado 10° · v4.1.0 {DEBUG ? '· MODO DESARROLLADOR' : ''}</p>
        {!DEBUG && <a className="text-xs underline opacity-60" href="?debug=1">Pruebas locales</a>}
      </div>
      {confirm && (
        <div className="absolute inset-0 grid place-items-center bg-black/70 z-50 p-4" role="alertdialog" aria-label="Confirmar nueva expedición">
          <div className="max-w-sm rounded-2xl bg-[#0e2a2d] border border-[#ff9a6a] p-5 space-y-3">
            <p>Ya tienes una expedición guardada. Si empiezas una nueva, se borrará ese progreso.</p>
            <div className="flex gap-2"><Btn kind="danger" onClick={() => { setConfirm(false); onStart(true); }}>Borrar y empezar</Btn><Btn onClick={() => setConfirm(false)} autoFocus>Cancelar</Btn></div>
          </div>
        </div>
      )}
    </div>
  );
}

export function Loading() {
  const l = useStore((s) => s.loading);
  return (
    <div className="absolute inset-0 z-50 bg-[#122D30] text-[#F3EEE0] grid place-items-center p-6" role="status" aria-live="polite">
      <div className="w-full max-w-md space-y-4 text-center">
        <h2 className="text-3xl font-black">Preparando la expedición</h2>
        <div className="h-4 rounded-full bg-white/15 overflow-hidden" role="progressbar" aria-valuenow={Math.round(l.pct)} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-gradient-to-r from-[#50C8C3] to-[#E8B763] transition-all" style={{ width: `${l.pct}%` }} /></div>
        <p className="tabular-nums">{Math.round(l.pct)}% · {l.label}</p>
        <p className="text-sm text-[#F3EEE0]/70">Los modelos 3D se generan por código en tu dispositivo; no se descarga nada más.</p>
      </div>
    </div>
  );
}

/* ------------------------------------- Pausa ------------------------------------- */
export function PauseMenu() {
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-[#071b1d]/80 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Pausa">
      <div className="w-full max-w-sm rounded-2xl border border-[#50C8C3]/50 bg-[#0e2a2d] p-5 space-y-3">
        <h2 className="text-2xl font-bold text-[#E8B763] text-center">Pausa</h2>
        <Btn kind="primary" className="w-full" onClick={() => game?.resume()} autoFocus><Icon name="play" /> Continuar</Btn>
        <Btn className="w-full" onClick={() => openScreen('map')}><Icon name="map" /> Mapa de la expedición</Btn>
        <Btn className="w-full" onClick={() => openScreen('journal')}><Icon name="book" /> Diario científico</Btn>
        <Btn className="w-full" onClick={() => openScreen('help')}>Controles y ayuda</Btn>
        <Btn className="w-full" onClick={() => openScreen('settings')}><Icon name="gear" /> Ajustes</Btn>
        <Btn className="w-full" onClick={() => openScreen('credits')}>Créditos</Btn>
        <FullscreenButton />
        {DEBUG && <Btn onClick={() => openScreen('debug')}>Herramientas de prueba</Btn>}
        <Btn kind="danger" className="w-full" onClick={() => { saveNow(); audio.setDrive(0, false); game?.engine.stop(); setState({ mode: 'menu', screen: null, panel: null }); }}>Guardar y salir al menú</Btn>
        <p className="text-xs text-center text-[#F3EEE0]/70">El progreso se guarda automáticamente.</p>
      </div>
    </div>
  );
}

/* ------------------------------------- Ajustes ------------------------------------- */
export function Settings() {
  const s = useStore((st) => st.settings);
  const set = (p: Parameters<typeof updateSettings>[0]) => {
    updateSettings(p);
    const n = { ...getState().settings };
    audio.setVolumes(n.music, n.ambience, n.sfx);
  };
  const Slider = ({ label, k }: { label: string; k: 'music' | 'ambience' | 'sfx' }) => (
    <label className="flex items-center gap-3"><span className="w-40">{label}</span><input type="range" min={0} max={1} step={0.05} value={s[k]} onChange={(e) => set({ [k]: Number(e.target.value) })} className="flex-1 h-8 accent-[#50C8C3]" aria-label={label} /><span className="w-12 text-right tabular-nums">{Math.round(s[k] * 100)}%</span></label>
  );
  const Toggle = ({ label, k, hint }: { label: string; k: 'reducedMotion' | 'bigText' | 'forceTouch' | 'voice' | 'subtitles'; hint?: string }) => (
    <label className="flex items-start gap-3 min-h-[44px]"><input type="checkbox" className="w-6 h-6 mt-0.5 accent-[#E8B763]" checked={s[k]} onChange={(e) => set({ [k]: e.target.checked })} /><span>{label}{hint && <span className="block text-sm text-[#F3EEE0]/70">{hint}</span>}</span></label>
  );
  return (
    <ScreenShell title="Ajustes">
      <section className="space-y-2"><h3 className="font-bold">Calidad gráfica</h3>
        <div className="flex gap-2 flex-wrap">
          {(['auto', 'high', 'light'] as const).map((k) => (
            <Btn key={k} kind={s.quality === k ? 'primary' : 'ghost'} onClick={() => { set({ quality: k }); game?.setQuality(resolveQuality(k)); }}>{k === 'auto' ? 'Automática' : k === 'high' ? 'Gráficos altos' : 'Modo ligero'}</Btn>
          ))}
        </div>
        <p className="text-sm text-[#F3EEE0]/75">El modo ligero reduce vegetación, sombras, agua y resolución, pero conserva todas las estaciones y actividades.</p>
      </section>
      <section className="space-y-2"><h3 className="font-bold">Audio (independiente)</h3><Slider label="Música" k="music" /><Slider label="Ambiente" k="ambience" /><Slider label="Efectos" k="sfx" /></section>
      <section className="space-y-2"><h3 className="font-bold">Voz de SINU-01 (narración)</h3>
        <Toggle label="Narración por voz" k="voice" hint="Si la desactivas, SINU-01 sigue hablando con subtítulos." />
        <label className="flex items-center gap-3"><span className="w-40">Volumen de la voz</span><input type="range" min={0} max={1} step={0.05} value={s.voiceVolume} onChange={(e) => set({ voiceVolume: Number(e.target.value) })} className="flex-1 h-8 accent-[#50C8C3]" aria-label="Volumen de la voz" /><span className="w-12 text-right tabular-nums">{Math.round(s.voiceVolume * 100)}%</span></label>
        <Toggle label="Subtítulos" k="subtitles" />
        <div className="flex gap-2 flex-wrap"><Btn onClick={() => { voice.unlock(); void voice.say('Hola, soy SINU-01. Así sonará mi voz en esta expedición.', { force: true, topic: 'test', priority: 2 }); }}>Probar voz</Btn><Btn onClick={() => voice.clear()}>Omitir narración actual</Btn></div>
        <VoiceStatus />
      </section>
      <section className="space-y-2"><h3 className="font-bold">Cámara y control</h3>
        <label className="flex items-center gap-3"><span className="w-40">Sensibilidad</span><input type="range" min={0.4} max={2} step={0.1} value={s.sensitivity} onChange={(e) => set({ sensitivity: Number(e.target.value) })} className="flex-1 h-8 accent-[#50C8C3]" aria-label="Sensibilidad de cámara" /><span className="w-12 text-right">{s.sensitivity.toFixed(1)}×</span></label>
        <Toggle label="Movimiento reducido" k="reducedMotion" hint="Desactiva efectos de campo de visión y animaciones de la interfaz." />
        <Toggle label="Texto grande" k="bigText" />
        <Toggle label="Mostrar controles táctiles" k="forceTouch" hint="Útil si tu dispositivo táctil no se detecta automáticamente." />
      </section>
      <section className="space-y-2"><h3 className="font-bold">Datos guardados</h3>
        <Btn kind="danger" onClick={() => { if (confirm('¿Borrar el progreso guardado?')) { resetProgress(); setState({ hasSave: false }); } }}>Borrar progreso guardado</Btn>
        <p className="text-sm text-[#F3EEE0]/75">Solo se guardan en este navegador (LocalStorage) tu avance y ajustes. No se piden datos personales.</p>
      </section>
    </ScreenShell>
  );
}

/* ------------------------------------- Diario ------------------------------------- */
export function Journal() {
  const p = useStore((s) => s.progress);
  return (
    <ScreenShell title="Diario científico" wide>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-3">
          <div className="rounded-xl bg-black/25 p-3 text-center space-y-1"><strong className="text-[#E8B763]">Variación = valor final − valor inicial</strong><br /><strong className="text-[#E8B763]">Tasa media de variación = variación del nivel / tiempo transcurrido</strong><br /><span className="text-sm">Unidades: metros (m) y metros por día (m/día)</span></div>
          <LineGraph levels={[...OFFICIAL_CM]} showVars compact title="Datos de referencia del ejercicio" />
          <p className="text-xs text-[#F3EEE0]/70">{SIM_NOTICE}</p>
        </div>
        <ul className="space-y-2">
          {JOURNAL.map((j) => {
            const open = isDone(p, j.item);
            return (
              <li key={j.id} className={`rounded-lg p-3 border ${open ? 'border-[#50C8C3]/60 bg-[#50C8C3]/10' : 'border-white/15 bg-white/5 opacity-70'}`}>
                <h3 className="font-bold flex items-center gap-2"><Icon name={open ? 'book' : 'lock'} size={16} /> {open ? j.title : 'Entrada bloqueada'}</h3>
                <p className="text-sm">{open ? j.text : 'Completa la actividad correspondiente para desbloquearla.'}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </ScreenShell>
  );
}

/* ------------------------------------- Mapa de expedición ------------------------------------- */
export function ExpeditionMap() {
  const p = useStore((s) => s.progress);
  const cur = useStore((s) => s.station);
  const hub = useStore((s) => s.screen === 'hub');
  const hud = useHud();
  const rep = computeReport(p);
  const req = STATION_ITEMS.flat();
  const reqDone = req.filter((id) => isDone(p, id)).length;
  const X = (i: number) => 70 + i * 120;
  return (
    <ScreenShell title="Mapa de la expedición" wide>
      <svg viewBox="0 0 780 190" className="w-full rounded-xl bg-[#071b1d] border border-white/15" role="img" aria-label="Mapa con seis estaciones conectadas por un circuito ferroviario">
        <path d="M0 150 Q120 110 250 140 T520 130 T780 140" stroke="#50C8C3" strokeWidth="10" fill="none" opacity=".35" />
        <path d={`M${X(0)} 90 L${X(5)} 90`} stroke="#E8B763" strokeWidth="5" strokeDasharray="10 6" />
        {STATION_NAMES.map((n, i) => {
          const done = stationComplete(p, i);
          const unlocked = i <= p.unlocked;
          return (
            <g key={n} transform={`translate(${X(i)} 90)`}>
              <circle r="24" fill={done ? '#1d4a2a' : unlocked ? '#5a4520' : '#2a2f33'} stroke={done ? '#7ee08a' : unlocked ? '#E8B763' : '#777'} strokeWidth={cur === i ? 6 : 3} />
              <text textAnchor="middle" y="6" fontSize="18" fontWeight="800" fill="#F3EEE0">{done ? '✓' : unlocked ? i + 1 : '•'}</text>
              <text textAnchor="middle" y="52" fontSize="11" fill="#F3EEE0">{n.length > 18 ? n.slice(0, 17) + '…' : n}</text>
              {cur === i && <text textAnchor="middle" y="-34" fontSize="12" fill="#50C8C3" fontWeight="700">Estás aquí</text>}
            </g>
          );
        })}
      </svg>
      <div className="grid sm:grid-cols-3 gap-3 text-sm">
        <div className="rounded-xl bg-black/25 p-3"><strong>Distancia a la siguiente estación</strong><div className="text-2xl font-black text-[#E8B763] tabular-nums">{hud.driving && !hud.ride ? `${Math.round(hud.remaining)} m` : hub ? 'No aplica (modo 2D)' : 'Se mide al conducir'}</div></div>
        <div className="rounded-xl bg-black/25 p-3"><strong>Progreso general</strong><div className="text-2xl font-black text-[#50C8C3] tabular-nums">{Math.round((reqDone / req.length) * 100)}%</div><span>{reqDone} de {req.length} actividades</span></div>
        <div className="rounded-xl bg-black/25 p-3"><strong>Actividades completadas</strong><div className="text-2xl font-black text-[#7ee08a] tabular-nums">{rep.doneCount}/{rep.total}</div><span>{rep.firstTry.clean} sin error previo</span></div>
      </div>
      {s7Open(p) && (
        <div className="rounded-lg border border-[#b48cff]/60 bg-[#b48cff]/10 px-3 py-2 flex flex-wrap items-center gap-3">
          <Icon name="unlock" />
          <div className="flex-1 min-w-[10rem]"><strong>Estación 7 (opcional) · Centro de modelación matemática</strong><div className="text-sm text-[#F3EEE0]/75">Profundización formativa: no cambia tu evaluación. {s7Summary(p.s7).levelsDone}/5 desafíos completados.</div></div>
          {!hub && game && <Btn onClick={() => { game?.travelPortal(6); setState({ screen: null, mode: 'walking' }); clearScreens(); }}>Ir al centro en 3D</Btn>}
          {hub && <Btn onClick={() => setState({ screen: 'hub' })}>Ver desafíos</Btn>}
        </div>
      )}
      <ul className="space-y-2">
        {STATION_NAMES.map((n, i) => {
          const done = stationComplete(p, i);
          const unlocked = i <= p.unlocked;
          return (
            <li key={n} className="flex flex-wrap items-center gap-3 rounded-lg border border-white/15 bg-white/5 px-3 py-2">
              <span className={done ? 'text-[#7ee08a]' : unlocked ? 'text-[#E8B763]' : 'text-white/50'}><Icon name={done ? 'check' : unlocked ? 'unlock' : 'lock'} /></span>
              <div className="flex-1 min-w-[10rem]"><strong>{i + 1}. {n}</strong><div className="text-sm text-[#F3EEE0]/75">{done ? 'Completada' : unlocked ? 'Desbloqueada' : 'Bloqueada: completa la anterior'}</div></div>
              {unlocked && !hub && game && <Btn onClick={() => { game?.travelTo(i); setState({ screen: null, mode: 'walking' }); clearScreens(); }}>{done ? 'Repetir en 3D' : 'Ir a la estación'}</Btn>}
              {unlocked && hub && <Btn onClick={() => { setState({ screen: 'hub' }); }}>Ver actividades</Btn>}
            </li>
          );
        })}
      </ul>
      {GRADED.length === 0 && null}
    </ScreenShell>
  );
}

/* ------------------------------------- Créditos ------------------------------------- */
export function Credits() {
  const row = (k: string, v: string) => <div className="grid sm:grid-cols-[170px_1fr] gap-1 border-b border-white/10 py-1"><dt className="text-[#E8B763] font-semibold">{k}</dt><dd>{v}</dd></div>;
  return (
    <ScreenShell title="Créditos y ficha educativa" wide>
      <dl className="text-[15px]">
        {row('Título', 'Aprendiendo a interpretar los niveles del río Sinú')}
        {row('Videojuego', 'Sinú Quest: La ruta de los datos')}
        {row('Autor', 'Acosprimi Polo Romero')}
        {row('Universidad', 'Universidad de Córdoba')}
        {row('Programa', 'Licenciatura en Informática')}
        {row('Curso', 'Inteligencia Artificial Aplicada a la Educación')}
        {row('Docente', 'Ing. MsC. Víctor Castro Pérez')}
        {row('Área', 'Matemáticas · pensamiento aleatorio y sistemas de datos')}
        {row('Nivel', 'Educación media, grado décimo')}
        {row('Población', '15 a 17 años')}
        {row('Contexto', 'Institución Educativa Ribera del Sinú (hipotética), Montería, Córdoba, Colombia')}
        {row('Idioma', 'Español')}
        {row('Objetivo de aprendizaje', 'Fortalecer la interpretación de gráficas de líneas (comparar cantidades, reconocer variaciones, identificar tendencias y argumentar con datos) mediante la construcción, exploración y transformación de representaciones en un entorno 3D.')}
        {row('Palabras clave', 'gráficas de líneas, variación, tasa media de variación, tendencia, rango, pensamiento aleatorio, sistemas de datos, videojuego educativo, OVA')}
      </dl>
      <section className="text-sm space-y-2">
        <h3 className="font-bold text-[#E8B763]">Aviso</h3>
        <p>{SIM_NOTICE} La infraestructura científica y ferroviaria presentada es ficticia y no existe en Montería.</p>
        <h3 className="font-bold text-[#E8B763]">Referencias educativas</h3>
        <ul className="list-disc pl-5">{REFERENCES.map((r) => <li key={r}>{r}</li>)}</ul>
        <h3 className="font-bold text-[#E8B763]">Licencias</h3>
        <ul className="list-disc pl-5">
          <li>Contenidos educativos originales (textos, actividades, diseño didáctico): <strong>CC BY-NC-SA 4.0</strong>.</li>
          <li>Código fuente del proyecto: licencia MIT (ver archivo LICENSE).</li>
          <li>Bibliotecas de terceros incluidas en la compilación: Three.js (MIT), React (MIT), Tailwind CSS (MIT). Sus licencias se conservan en node_modules y en la documentación del repositorio.</li>
          <li>Modelos 3D, texturas y sonidos: generados proceduralmente por código dentro del proyecto; no se usan archivos de terceros.</li>
        </ul>
      </section>
    </ScreenShell>
  );
}

export function Help() {
  const p = useStore((s) => s.progress);
  const k = useStore((s) => s.station);
  const pend = (STATION_ITEMS[k] ?? []).filter((id) => !isDone(p, id)).length;
  return (
    <ScreenShell title="SINU-01 · Ayuda y controles">
      <p>Estación actual: <strong>{stationName(k)}</strong>. Actividades pendientes aquí: <strong>{pend}</strong>. Busca los marcadores flotantes (octaedro ámbar = pendiente, anillo verde = completado).</p>
      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-black/25 p-3"><h3 className="font-bold text-[#E8B763]">Teclado y ratón</h3><ul className="space-y-1"><li><kbd>WASD</kbd>/flechas moverse · <kbd>Shift</kbd> correr</li><li><kbd>R</kbd> mostrar el camino · <kbd>J</kbd> diario</li><li>Ratón: mantén pulsado y arrastra para orientar la cámara (doble clic: mirar sin pulsar; Esc libera el puntero)</li><li><kbd>E</kbd> interactuar · <kbd>F</kbd> subir/bajar · <kbd>C</kbd> cámara</li><li>Conducir: <kbd>W</kbd> acelera, <kbd>S</kbd> frena y retrocede al detenerse</li><li><kbd>Esc</kbd> pausa · <kbd>H</kbd> ayuda</li></ul></div>
        <div className="rounded-xl bg-black/25 p-3"><h3 className="font-bold text-[#E8B763]">Pantalla táctil</h3><ul className="space-y-1"><li>Joystick: moverse · botón Correr</li><li>Deslizar sobre la escena: cámara</li><li>Botones: Interactuar, Subir/Bajar, Cámara, Pausa</li><li>Conducción: Acelerar / Frenar / Automático</li></ul></div>
      </div>
      <p className="text-sm">Las pistas de cada actividad se piden dentro del panel con «Pedir pista». Puedes repetir cualquier estación completada desde el mapa.</p>
      <Btn onClick={() => openScreen('settings')}>Abrir ajustes</Btn>
    </ScreenShell>
  );
}

/* ------------------------------------- Modo accesible 2D ------------------------------------- */
const HUB: { k: number; items: { id: string; label: string; item: string }[] }[] = [
  { k: 0, items: [{ id: 's1_diag', label: 'Diagnóstico inicial (5 retos)', item: 's1_diag' }, { id: 's1_sensor', label: 'Sensor de nivel', item: 's1_sensor' }, { id: 's1_ruler', label: 'Regla graduada', item: 's1_ruler' }, { id: 's1_records', label: 'Mesa de registros', item: 's1_records' }, { id: 's1_terminal', label: 'Terminal científica', item: 's1_terminal' }] },
  { k: 1, items: [{ id: 's2_console', label: 'Consola de coordenadas (ejes y puntos)', item: 's2_points' }] },
  { k: 2, items: [{ id: 's3_scanner', label: 'Escáner de variaciones', item: 's3_extremes' }, { id: 's3_rates', label: 'Tablero de tasas', item: 's3_rate' }] },
  { k: 3, items: [{ id: 's4_lab', label: 'Laboratorio y experimentos', item: 's4_e5' }] },
  { k: 4, items: [1, 2, 3, 4, 5].map((n) => ({ id: `s5_c${n}`, label: `Desafío ${n}`, item: `s5_c${n}` })) },
  { k: 5, items: [{ id: 's6_claim', label: 'Argumentación', item: 's6_claim' }, { id: 's6_explain', label: 'Informe argumentado', item: 's6_explain' }, { id: 's6_post', label: 'Verificación final', item: 's6_post' }, { id: 's6_report', label: 'Informe final', item: 's6_report' }] },
  { k: 6, items: LEVELS7.map((l) => ({ id: `s7_${l.id}`, label: `Desafío ${l.n} · ${l.title}`, item: `s7_${l.id}` })) },
];
export function Hub() {
  const p = useStore((s) => s.progress);
  useEffect(() => {
    say('Bienvenido al modo accesible. Empieza por el diagnóstico inicial de la Base Sinú: no tiene nota y me ayuda a acompañarte. Todo lo que digo también aparece en texto.', { key: 'hub-welcome', cooldown: 300000, topic: 'hub' });
  }, []);
  const rep = computeReport(p);
  return (
    <div className="absolute inset-0 z-30 overflow-y-auto bg-[#0b2326] text-[#F3EEE0]">
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl sm:text-3xl font-black text-[#E8B763]">Modo accesible 2D</h1><p className="text-sm text-[#F3EEE0]/80">Todas las actividades sin conducir ni caminar. Tu progreso es el mismo del juego 3D.</p></div>
          <div className="flex gap-2 flex-wrap"><Btn onClick={() => openScreen('journal')}><Icon name="book" /> Diario</Btn><Btn onClick={() => openScreen('settings')}><Icon name="gear" /> Ajustes</Btn><Btn onClick={() => openScreen('map')}><Icon name="map" /> Mapa</Btn><Btn kind="primary" onClick={() => setState({ screen: null })}>Volver al menú</Btn></div>
        </header>
        <p className="text-sm">Actividades completadas: <strong>{rep.doneCount}/{rep.total}</strong> · cerradas sin error previo: <strong>{rep.firstTry.clean}/{rep.firstTry.done}</strong></p>
        {HUB.map(({ k, items }) => {
          const unlocked = k === 6 ? s7Open(p) : k <= p.unlocked;
          const itemDone = (it: { id: string; item: string }) => (k === 6 ? levelDone(p.s7, it.id.slice(3) as never) : isDone(p, it.item));
          return (
            <section key={k} className={`rounded-2xl border p-4 ${unlocked ? 'border-[#50C8C3]/50 bg-white/5' : 'border-white/10 bg-white/5 opacity-60'}`}>
              <h2 className="text-lg font-bold flex items-center gap-2"><Icon name={stationComplete(p, k) ? 'check' : unlocked ? 'unlock' : 'lock'} /> Estación {k + 1}{k === 6 ? ' (opcional)' : ''} · {stationName(k)}</h2>
              {!unlocked && <p className="text-sm">{k === 6 ? S7_REQUIRES : 'Bloqueada: completa la estación anterior.'}</p>}
              {k === 6 && unlocked && <p className="text-sm text-[#F3EEE0]/80">Cada desafío sigue el ciclo Predecir → Observar → Explicar → Aplicar. Los resultados son formativos e independientes de tu evaluación.</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {items.map((it) => (
                  <Btn key={it.id} disabled={!unlocked || !canOpenPanel(it.id, p)} title={canOpenPanel(it.id, p) ? (k < 6 && isDone(p, it.item) ? closure(p.items[it.item]).label : undefined) : (k === 6 ? S7_REQUIRES : 'Completa primero el diagnóstico inicial')} kind={itemDone(it) ? 'ok' : 'ghost'} onClick={() => openPanel(it.id)}>{itemDone(it) ? (k < 6 && closure(p.items[it.item]).kind !== 'primer-intento' ? '✓↻ ' : '✓ ') : ''}{it.label}</Btn>
                ))}
              </div>
            </section>
          );
        })}
        <p className="text-xs text-[#F3EEE0]/80">✓ = completada al primer intento y sin ayuda · ✓↻ = completada tras reintentos o con pistas (también avanzas, pero no es lo mismo).</p>
        <p className="text-xs text-[#F3EEE0]/70">Datos: {DAYS.map((d, i) => `${d} ${fmtM(OFFICIAL_CM[i])}`).join(' · ')}. {SIM_NOTICE}</p>
      </div>
    </div>
  );
}

export function FullscreenButton() {
  const [active, setActive] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { const sync = () => setActive(!!document.fullscreenElement); sync(); document.addEventListener('fullscreenchange', sync); return () => document.removeEventListener('fullscreenchange', sync); }, []);
  return <div><Btn className="w-full" onClick={async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen(); else setNote('Este navegador no admite pantalla completa. Puedes instalar el OVA desde el menú del navegador.'); } catch { setNote('Pantalla completa no disponible. Prueba instalar el OVA.'); } }}>{active ? 'Salir de pantalla completa' : 'Pantalla completa'}</Btn>{note && <p role="status" className="text-xs mt-1">{note}</p>}</div>;
}
const STUDY = [
 ['Base Sinú','Identifica registros, unidades y tendencias.'], ['Taller de coordenadas','Relaciona cada día con una altura.'], ['Circuito de variaciones','Compara intervalos: tasa media = cambio de altura / tiempo.'], ['Laboratorio hidrológico','Predice, modifica y contrasta los resultados.'], ['Sector de calibración','Aplica las variaciones para resolver problemas.'], ['Observatorio','Argumenta con datos y reconoce sus límites.'], ['Centro de modelación','Compara funciones constantes, afines y cuadráticas.']
];
export function Contents() {
  const record = () => { if (!diagnosticDone(getState().progress)) patchProgress(() => ({ studiedBeforeDiag: true })); };
  return <ScreenShell title="Contenidos" wide><p>Interpreta registros simulados del Sinú, relaciona tablas y gráficas, calcula tasas y compara modelos matemáticos.</p><p className="text-sm opacity-80">{SIM_NOTICE}</p><div className="divide-y divide-white/15">{STUDY.map(([name, desc], i) => <details key={name} className="py-3" onToggle={e => { if (e.currentTarget.open) record(); }}><summary className="cursor-pointer font-semibold">{i+1}. {name}</summary><p className="mt-2">{desc}</p></details>)}</div><h3 className="text-lg font-semibold">Laboratorio de refuerzo</h3><p className="text-sm">Recursos opcionales con conexión. Las actividades internas funcionan sin ellos.</p><div className="grid gap-2">{[['PhET · Pendiente e intersección','https://phet.colorado.edu/es/simulations/graphing-slope-intercept'],['PhET · Funciones cuadráticas','https://phet.colorado.edu/es/simulations/graphing-quadratics'],['GeoGebra · Calculadora gráfica','https://www.geogebra.org/graphing'],['Educaplay · Actividades','https://es.educaplay.com/'],['H5P · Tipos de actividades','https://h5p.org/content-types-and-applications']].map(([name,url])=><a key={url} className="underline text-[#9fe8e4]" href={url} target="_blank" rel="noopener noreferrer" onClick={record}>{name}</a>)}</div></ScreenShell>;
}
const DEBUG_PANELS = [['s1_diag','s1_sensor','s1_ruler','s1_records','s1_terminal'],['s2_console'],['s3_scanner','s3_rates'],['s4_lab'],['s5_c1','s5_c2','s5_c3','s5_c4','s5_c5'],['s6_claim','s6_explain','s6_post','s6_report'],['s7_l1','s7_l2','s7_l3','s7_l4','s7_l5']];
export function DebugScreen() { if (!DEBUG) return null; return <ScreenShell title="Pruebas locales · sin validez académica"><p className="text-sm">Partida aislada. Selecciona una estación o instrumento.</p>{DEBUG_PANELS.map((ids,k)=><div key={k} className="border-b border-white/15 pb-2"><Btn onClick={()=>{ clearScreens(); game?.travelTo(k); }}>{stationName(k)}</Btn><div className="flex flex-wrap gap-1 mt-1">{ids.map(id=><Btn key={id} onClick={()=>{ clearScreens(); game?.travelTo(k,true); openPanel(id); }}>{id}</Btn>)}</div></div>)}</ScreenShell>; }
