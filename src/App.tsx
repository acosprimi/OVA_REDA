import { useEffect, useRef } from 'react';
import { clearScreens, getState, patchProgress, resetProgress, setState, updateSettings, useStore } from './core/state';
import { Game, setGame, game } from './game/game';
import { audio } from './audio/audio';
import { resolveQuality } from './core/config';
import { Credits, ExpeditionMap, Help, Hub, Journal, Loading, Menu, PauseMenu, Settings } from './ui/Screens';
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
import { Station7Panel } from './ui/station7/Station7';
import { voice } from './audio/voice';
import { syncVoice } from './core/state';
import { SubtitleBar } from './ui/Voice';

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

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
    case 's7': return <Station7Panel />;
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
    setState({ webgl: hasWebGL() });
    syncVoice();
    if (!localStorage.getItem('sinuquest.settings.v1')) updateSettings({ reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches });
    /* V4 · el service worker solo se registra en compilaciones de producción (import.meta.env.PROD):
       en desarrollo no interfiere con HMR ni sirve caché obsoleta. */
    if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(() => undefined);
      });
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
    if (fresh) resetProgress();
    else patchProgress(() => ({ started: true }));
    try {
      if (!game) {
        setState({ mode: 'loading', loading: { pct: 0, label: 'Iniciando' }, screen: null });
        const g = new Game();
        await g.init(canvasRef.current!, (pct, label) => setState({ loading: { pct, label } }));
        setGame(g);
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
      {screen === 'journal' && <Journal />}
      {screen === 'map' && <ExpeditionMap />}
      {screen === 'credits' && <Credits />}
      {screen === 'help' && <Help />}
    </div>
  );
}
