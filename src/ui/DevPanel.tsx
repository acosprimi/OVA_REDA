import { useState } from 'react';
import { DEBUG, STATION_ITEMS, clearScreens, devResetAll, devResetItems, devResetStation, devSimulate, getState, openPanel, setState, updateSettings, useStore } from '../core/state';
import { SFX_NAMES, audio, type StepMaterial } from '../audio/audio';
import { resolveQuality } from '../core/config';
import { game } from '../game/session';
import { stationName } from '../data/stations';
import { useHud } from '../game/hud';
import { Btn } from './components';
import { ScreenShell } from './Screens';

const PANELS = [['s1_diag', 's1_sensor', 's1_ruler', 's1_records', 's1_terminal'], ['s2_console'], ['s3_scanner', 's3_rates'], ['s4_lab'], ['s5_c1', 's5_c2', 's5_c3', 's5_c4', 's5_c5'], ['s6_claim', 's6_explain', 's6_post', 's6_report'], ['s7_l1', 's7_l2', 's7_l3', 's7_l4', 's7_l5']];
const ITEM_OF: Record<string, string[]> = { s2_console: ['s2_axes', 's2_points'], s3_scanner: ['s3_scan', 's3_extremes'], s3_rates: ['s3_rate'], s4_lab: STATION_ITEMS[3] };

/** V5 · Panel de pruebas rápidas. Solo con ?debug=1; la partida de desarrollo tiene su propio almacenamiento. */
export function DebugScreen() {
  const s = useStore((st) => st.settings);
  const hud = useHud();
  const [log, setLog] = useState('');
  if (!DEBUG) return null;
  const note = (t: string) => setLog(t);
  const goto = (fn: () => void) => () => { clearScreens(); setState({ screen: null, panel: null }); fn(); };
  const Row = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="border-b border-white/15 pb-3 space-y-1"><h3 className="text-[#E8B763] text-sm uppercase tracking-[.14em]">{title}</h3><div className="flex flex-wrap gap-1">{children}</div></div>;
  return (
    <ScreenShell title="Pruebas locales · sin validez académica">
      <p className="text-sm">Partida aislada (<code>sinuquest.debug.v1</code>). Nada de lo que hagas aquí toca una partida normal.</p>
      <Row title="Teletransporte y estaciones">{[0, 1, 2, 3, 4, 5, 6].map((k) => <Btn key={k} onClick={goto(() => game?.travelTo(k))}>{k + 1}. {stationName(k)}</Btn>)}</Row>
      <Row title="Abrir actividad">{PANELS.flatMap((ids) => ids).map((id) => <Btn key={id} onClick={() => { const k = PANELS.findIndex((ids) => ids.includes(id)); clearScreens(); game?.travelTo(k, true); openPanel(id); }}>{id}</Btn>)}</Row>
      <Row title="Reiniciar">
        {PANELS.flatMap((ids) => ids).filter((id) => !id.startsWith('s7')).map((id) => <Btn key={id} onClick={() => { devResetItems(ITEM_OF[id] ?? [id]); note(`Actividad reiniciada: ${id}`); }}>↺ {id}</Btn>)}
        {[0, 1, 2, 3, 4, 5, 6].map((k) => <Btn key={k} kind="danger" onClick={() => { devResetStation(k); note(`Estación ${k + 1} reiniciada (${STATION_ITEMS[k]?.length ?? 5} actividades)`); }}>↺ Est. {k + 1}</Btn>)}
        <Btn kind="danger" onClick={() => { if (confirm('¿Borrar solo la partida de DESARROLLO?')) { devResetAll(); note('Partida de desarrollo reiniciada'); } }}>Reiniciar partida de desarrollo</Btn>
      </Row>
      <Row title="Simular progreso (estaciones anteriores completadas)">{[1, 2, 3, 4, 5, 6].map((k) => <Btn key={k} onClick={() => { devSimulate(k); note(`Simulado: estaciones 1–${k} completadas`); }}>hasta {k}</Btn>)}</Row>
      <Row title="Cinemáticas e introducción">
        <Btn onClick={goto(() => game?.startIntro())}>Reproducir cinemática</Btn>
        <Btn onClick={goto(() => game?.travelTo(0, true))}>Ir a la Base Sinú</Btn>
        <Btn onClick={goto(() => game?.devGoMirador())}>Ir al mirador (inicio)</Btn>
        <Btn onClick={goto(() => game?.skipIntro())}>Omitir cinemática</Btn>
      </Row>
      <Row title="Animaciones de Ribera (gesto mantenido en reposo)">
        {(['observe', 'curious', 'listen', 'interact', 'write', 'cheer'] as const).map((g) => <Btn key={g} onClick={goto(() => game?.devGesture(g))}>{g}</Btn>)}
        <Btn onClick={goto(() => game?.devGesture(null))}>Sin gesto</Btn>
      </Row>
      <Row title="Puntos de interacción en el mundo">
        <Btn onClick={goto(() => game?.devShowPoints(true))}>Mostrar</Btn>
        <Btn onClick={goto(() => game?.devShowPoints(false))}>Ocultar</Btn>
      </Row>
      <Row title="Efectos de sonido">
        <Btn onClick={() => audio.init()}>Activar audio</Btn>
        {SFX_NAMES.map((n) => <Btn key={n} onClick={() => { audio.init(); audio.sfx(n); }}>{n}</Btn>)}
        {(['grass', 'wood', 'metal'] as StepMaterial[]).map((m) => <Btn key={m} onClick={() => { audio.init(); audio.step(m); }}>paso {m}</Btn>)}
      </Row>
      <Row title="Diagnóstico">
        <span className="px-2 min-h-[44px] grid place-items-center border border-white/20 tabular-nums">FPS {Math.round(hud.fps)}</span>
        {(['auto', 'high', 'light'] as const).map((q) => <Btn key={q} kind={s.quality === q ? 'primary' : 'ghost'} onClick={() => { updateSettings({ quality: q }); game?.setQuality(resolveQuality(q)); }}>Calidad {q}</Btn>)}
        <Btn onClick={() => note(`modo=${getState().mode} · estación=${getState().station}`)}>Estado</Btn>
      </Row>
      {log && <p role="status" className="text-sm text-[#7ee08a]">{log}</p>}
    </ScreenShell>
  );
}
