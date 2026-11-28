import { voice } from '../audio/voice';
import { VoiceStatus } from './Voice';
import { useEffect, useState, type ReactNode } from 'react';
import { DAYS, OFFICIAL_CM, REFERENCES, SIM_NOTICE, fmtM } from '../data/riverData';
import {
  JOURNAL, STATION_ITEMS, canOpenPanel, canOpenS7, closeScreen, computeReport, getState, isDone, openPanel, openScreen, setState, stationComplete, updateSettings, useStore, GRADED, resetProgress, clearScreens, saveNow, say,
} from '../core/state';
import { STATION_NAMES } from '../world/layout';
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
export function Menu({ onStart }: { onStart: (fresh: boolean) => void }) {
  const hasSave = useStore((s) => s.hasSave);
  const webgl = useStore((s) => s.webgl);
  const q = useStore((s) => s.settings.quality);
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="absolute inset-0 z-30 overflow-y-auto bg-[#122D30] text-[#F3EEE0]">
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f3a46" /><stop offset=".55" stopColor="#4aa3a3" /><stop offset=".85" stopColor="#f2c984" /><stop offset="1" stopColor="#f3a95d" /></linearGradient>
          <linearGradient id="rv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1d7a7e" /><stop offset=".5" stopColor="#50C8C3" /><stop offset="1" stopColor="#1d7a7e" /></linearGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#sk)" />
        <circle cx="1180" cy="520" r="90" fill="#ffe4a8" opacity=".95" />
        <circle cx="1180" cy="520" r="170" fill="#ffe4a8" opacity=".18" />
        <path d="M0 560 Q300 470 600 540 T1200 520 T1600 560 V900 H0Z" fill="#2f5a3a" />
        <path d="M0 640 Q400 560 800 640 T1600 620 V900 H0Z" fill="#537B46" />
        <path d="M-50 700 C300 640 500 800 850 740 S1400 650 1700 720 L1700 800 C1400 740 1150 840 850 830 S300 760 -50 800Z" fill="url(#rv)" opacity=".95" />
        <path d="M0 780 Q500 700 900 760 T1600 740 V900 H0Z" fill="#122D30" />
        <g stroke="#E8B763" strokeWidth="5" fill="none"><path d="M-20 700 Q400 600 800 650 T1620 560" /><path d="M-20 722 Q400 622 800 672 T1620 582" opacity=".6" /></g>
        {[160, 330, 1330, 1470].map((x, i) => (
          <g key={x} transform={`translate(${x} ${650 - (i % 2) * 20})`} fill="#0e2a2d"><rect x="-5" y="-150" width="10" height="150" /><path d="M0 -150 q-70 -30 -110 20 q60 -30 110 -5 q50 -35 110 -15 q-40 -50 -110 0z" /></g>
        ))}
      </svg>
      <div className="relative min-h-full flex flex-col items-center justify-center px-4 py-8 text-center gap-5">
        <p className="tracking-[0.4em] text-[#50C8C3] text-xs sm:text-sm uppercase">Expedición de monitoreo · Montería, Córdoba</p>
        <h1 className="text-5xl sm:text-7xl md:text-8xl font-black tracking-tight text-[#F3EEE0] drop-shadow-[0_4px_20px_rgba(0,0,0,.6)]">SINÚ <span className="text-[#E8B763]">QUEST</span></h1>
        <p className="text-xl sm:text-2xl font-semibold text-[#F3EEE0]">La ruta de los datos</p>
        <p className="max-w-xl text-[#F3EEE0]/90 text-base sm:text-lg">Aprendiendo a interpretar los niveles del río Sinú. Construye, recorre y transforma gráficas de líneas en un circuito ferroviario 3D.</p>
        <p className="max-w-xl text-sm text-[#7ff3ee]">SINU-01 te acompaña con voz (si tu dispositivo tiene una voz en español) y con subtítulos siempre.</p>
        <div className="flex flex-col gap-3 w-full max-w-xs mt-2">
          {hasSave && webgl && <Btn kind="primary" className="!py-3 text-lg" onClick={() => onStart(false)} autoFocus>Continuar expedición</Btn>}
          {webgl && <Btn kind={hasSave ? 'ghost' : 'primary'} className="!py-3 text-lg" onClick={() => (hasSave ? setConfirm(true) : onStart(true))} autoFocus={!hasSave}>Nueva expedición</Btn>}
          <Btn kind={webgl ? 'ghost' : 'primary'} onClick={() => { clearScreens(); setState({ screen: 'hub' }); }}>Modo accesible 2D (sin conducir ni caminar)</Btn>
          <div className="grid grid-cols-2 gap-3"><Btn onClick={() => openScreen('settings')}><Icon name="gear" /> Ajustes</Btn><Btn onClick={() => openScreen('credits')}>Créditos</Btn></div>
        </div>
        {!webgl && <p className="max-w-md text-[#ff9a6a]">Tu dispositivo no puede ejecutar gráficos 3D (WebGL). Usa el modo accesible 2D: contiene todas las actividades matemáticas.</p>}
        <div className="text-sm text-[#F3EEE0]/85 flex items-center gap-2 flex-wrap justify-center">
          <span>Calidad gráfica:</span>
          {(['auto', 'high', 'light'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={q === k} onClick={() => updateSettings({ quality: k })} className={`min-h-[36px] px-3 rounded-full border ${q === k ? 'border-[#E8B763] bg-[#E8B763]/25' : 'border-white/30'}`}>{k === 'auto' ? 'Automática' : k === 'high' ? 'Alta' : 'Ligera'}</button>
          ))}
        </div>
        <p className="text-xs text-[#F3EEE0]/70 max-w-lg">{SIM_NOTICE} La infraestructura científica y ferroviaria del juego es ficticia. En celulares se recomienda orientación horizontal para conducir; las actividades funcionan también en vertical.</p>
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
  const pend = STATION_ITEMS[k].filter((id) => !isDone(p, id)).length;
  return (
    <ScreenShell title="SINU-01 · Ayuda y controles">
      <p>Estación actual: <strong>{STATION_NAMES[k]}</strong>. Actividades pendientes aquí: <strong>{pend}</strong>. Busca los marcadores flotantes (octaedro ámbar = pendiente, anillo verde = completado).</p>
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
          const unlocked = k <= p.unlocked;
          return (
            <section key={k} className={`rounded-2xl border p-4 ${unlocked ? 'border-[#50C8C3]/50 bg-white/5' : 'border-white/10 bg-white/5 opacity-60'}`}>
              <h2 className="text-lg font-bold flex items-center gap-2"><Icon name={stationComplete(p, k) ? 'check' : unlocked ? 'unlock' : 'lock'} /> Estación {k + 1} · {STATION_NAMES[k]}</h2>
              {!unlocked && <p className="text-sm">Bloqueada: completa la estación anterior.</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {items.map((it) => (
                  <Btn key={it.id} disabled={!unlocked || !canOpenPanel(it.id, p)} title={canOpenPanel(it.id, p) ? undefined : 'Completa primero el diagnóstico inicial'} kind={isDone(p, it.item) ? 'ok' : 'ghost'} onClick={() => openPanel(it.id)}>{isDone(p, it.item) ? '✓ ' : ''}{it.label}</Btn>
                ))}
              </div>
            </section>
          );
        })}
        {/* V4 · Estación 7 (opcional y formativa): disponible tras el recorrido principal, también en 2D accesible */}
        <section className={`rounded-2xl border p-4 ${canOpenS7(p) ? 'border-[#E8B763]/70 bg-[#E8B763]/10' : 'border-white/10 bg-white/5 opacity-60'}`}>
          <h2 className="text-lg font-bold flex items-center gap-2"><Icon name={canOpenS7(p) ? 'unlock' : 'lock'} /> Estación 7 · Centro de modelación matemática</h2>
          <p className="text-sm mt-1">
            {canOpenS7(p)
              ? 'Profundización opcional: funciones constantes, lineales, por tramos, cuadráticas y modelación con errores. Progreso formativo independiente.'
              : 'Disponible cuando termines el recorrido principal (informe entregado). Es opcional: no bloquea ni modifica tu evaluación.'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2 items-center">
            <Btn kind={canOpenS7(p) ? 'primary' : 'ghost'} disabled={!canOpenS7(p)} onClick={() => openPanel('s7')}>Abrir Centro de modelación</Btn>
            {canOpenS7(p) && <span className="text-xs text-[#F3EEE0]/75">Avance: {[0, 1, 2, 3, 4].map((i) => `${i + 1}: ${(p.s7.levels[['n1', 'n2', 'n3', 'n4', 'n5'][i]]?.done ?? []).length}`).join(' · ')}</span>}
          </div>
        </section>
        <p className="text-xs text-[#F3EEE0]/70">Datos: {DAYS.map((d, i) => `${d} ${fmtM(OFFICIAL_CM[i])}`).join(' · ')}. {SIM_NOTICE}</p>
      </div>
    </div>
  );
}
