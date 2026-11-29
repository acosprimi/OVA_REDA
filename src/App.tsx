import { useEffect, useRef } from 'react';
import { DEBUG, clearScreens, getState, patchProgress, resetProgress, setState, updateSettings, useStore } from './core/state';
import { game, setGame } from './game/session';
import { audio } from './audio/audio';
import { resolveQuality } from './core/config';
import { Credits, ExpeditionMap, Help, Hub, Journal, Loading, PauseMenu, Settings } from './ui/Screens';
import { Menu } from './ui/MainMenu';
import { Contents } from './ui/Contents';
import { DebugScreen } from './ui/DevPanel';
import { Hud } from './ui/Hud';
import { TouchControls } from './ui/Touch';
import { DronePanel, RecordsPanel, RulerPanel, SensorPanel, TerminalPanel } from './ui/activities/S1';
import { S2Panel } from './ui/activities/S2';
import { RatesPanel, ScannerPanel } from './ui/activities/S3';
import { LabPanel } from './ui/activities/S4';
import { C1, C2, C3, C4, C5 } from './ui/activities/S5';
import { ClaimPanel, ReportPanel } from './ui/activities/S6';
import { DiagPanel } from './ui/activities/Diag';
import { ExplainPanel } from './ui/activities/S6x';
import { S7Panel } from './ui/activities/S7';
import type { LevelId } from './data/station7';
import { voice } from './audio/voice';
import { syncVoice } from './core/state';
import { SubtitleBar } from './ui/Voice';

function PanelHost({ id }: { id: string }) {
  const [base, arg] = id.split(':');
  switch (base) {
    case 'drone': return <DronePanel />;
    case 's1_sensor': return <SensorPanel />;
    case 's1_ruler': return <RulerPanel />;
    case 's1_records': return <RecordsPanel />;
    case 's1_terminal': return <TerminalPanel />;
    case 's2_console': return <S2Panel />;
    case 's3_scanner': return <ScannerPanel />;
    case 's3_rates': return <RatesPanel />;
    case 's4_lab': return <LabPanel focus={arg !== undefined ? Number(arg) : null} />;
    case 's5_c1': return <C1 />;
    case 's5_c2': return <C2 />;
    case 's5_c3': return <C3 />;
    case 's5_c4': return <C4 />;
    case 's5_c5': return <C5 />;
    case 's1_diag': return <DiagPanel key="pre" phase="pre" />;
    case 's6_post': return <DiagPanel key="post" phase="post" />;
    case 's6_explain': return <ExplainPanel />;
    case 's6_claim': return <ClaimPanel />;
    case 's6_report': return <ReportPanel />;
    case 's7_l1': case 's7_l2': case 's7_l3': case 's7_l4': case 's7_l5': return <S7Panel key={base} level={base.slice(3) as LevelId} />;
    default: return null;
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mode = useStore((s) => s.mode);
  const panel = useStore((s) => s.panel);
  const screen = useStore((s) => s.screen);
  const settings = useStore((s) => s.settings);
  const busy = useRef(false);

  useEffect(() => {
    syncVoice();
    try { if (!localStorage.getItem(DEBUG ? 'sinuquest.debug.settings.v1' : 'sinuquest.settings.v1')) updateSettings({ reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches }); } catch { /* almacenamiento no disponible */ }
    // V4 · el service worker solo se registra en producción (HTTPS/localhost); en desarrollo se elimina para no servir copias viejas.
    if ('serviceWorker' in navigator) {
      if (import.meta.env.PROD && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => undefined);
      } else {
        void navigator.serviceWorker.getRegistrations().then((rs) => rs.filter((r) => r.active?.scriptURL === new URL('sw.js', location.href).href || r.waiting?.scriptURL === new URL('sw.js', location.href).href || r.installing?.scriptURL === new URL('sw.js', location.href).href).forEach((r) => void r.unregister())).catch(() => undefined);
        void (typeof caches !== 'undefined' ? caches.keys().then((ks) => ks.filter((k) => (/^sinuquest-(?:[a-f0-9]{12}|dev|v[1-4](?:\.\d+)*|core-v[1-4](?:\.\d+)*|app-(?:[a-f0-9]+|fallback))$/).test(k)).forEach((k) => void caches.delete(k))) : Promise.resolve()).catch(() => undefined);
      }
    }
    return () => {
      game?.destroy();
      setGame(null);
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = settings.bigText ? '18.5px' : '16px';
    audio.setVolumes(settings.music, settings.ambience, settings.sfx);
  }, [settings.bigText, settings.music, settings.ambience, settings.sfx]);

  const start = async (fresh: boolean) => {
    if (busy.current) return;
    busy.current = true;
    audio.init();
    voice.unlock();
    audio.setVolumes(settings.music, settings.ambience, settings.sfx);
    clearScreens();
    if (fresh) { const { studiedBeforeDiag, contents } = getState().progress; resetProgress(); if (studiedBeforeDiag || Object.keys(contents).length) {
        // en la nueva expedición todo lo consultado ocurrió ANTES de su diagnóstico
        const carried = Object.fromEntries(Object.entries(contents).map(([k, v]) => [k, { ...v, beforeDiag: true }]));
        patchProgress(() => ({ studiedBeforeDiag: true, contents: carried }));
      } }
    else patchProgress(() => ({ started: true }));
    try {
      if (getState().settings.accessible2D) {
        game?.destroy(); setGame(null);
        setState({ screen: 'hub', mode: 'menu' });
        return;
      }
      if (!game) {
        setState({ mode: 'loading', loading: { pct: 0, label: 'Iniciando' }, screen: null });
        const { Game } = await import('./game/game');
        const g = new Game('pedestrian');
        await g.init(canvasRef.current!, (pct, label) => setState({ loading: { pct, label } }));
        setGame(g);
        if (DEBUG) (window as unknown as { __sq: unknown }).__sq = { game: g, getState, setState };
      } else if (game.q.id !== resolveQuality(getState().settings.quality)) game.setQuality(resolveQuality(getState().settings.quality));
      game!.input.sensitivity = getState().settings.sensitivity;
      game!.begin(fresh);
    } catch (e) {
      console.error(e);
      setState({ mode: 'menu', webgl: false });
    } finally {
      busy.current = false;
    }
  };

  const playing = mode === 'intro' || mode === 'walking' || mode === 'driving' || mode === 'interacting' || mode === 'paused' || mode === 'results';

  return (
    <div className={`fixed inset-0 overflow-hidden bg-[#122D30] ${settings.reducedMotion ? 'reduce-motion' : ''}`}>
      <div className="absolute inset-0" aria-hidden={!playing}>
        <canvas ref={canvasRef} className="block w-full h-full outline-none" tabIndex={-1} aria-label="Escenario 3D de Sinú Quest" />
      </div>
      {playing && <Hud />}
      {playing && mode !== 'intro' && <TouchControls />}
      {mode === 'paused' && !screen && <PauseMenu />}
      {mode === 'loading' && <Loading />}
      {mode === 'menu' && screen !== 'hub' && <Menu onStart={start} />}
      {screen === 'hub' && <Hub />}
      {panel && <PanelHost id={panel} />}
      {panel && <SubtitleBar bottom="0.75rem" />}
      {screen === 'settings' && <Settings />}
      {screen === 'contents' && <Contents />}
      {screen === 'debug' && <DebugScreen />}
      {screen === 'journal' && <Journal />}
      {screen === 'map' && <ExpeditionMap />}
      {screen === 'credits' && <Credits />}
      {screen === 'help' && <Help />}
    </div>
  );
}
