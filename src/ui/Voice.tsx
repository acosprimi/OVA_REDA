import { useHud } from '../game/hud';
import { useSyncExternalStore } from 'react';
import { getVoiceSnapshot, voice, voiceSubscribe } from '../audio/voice';
import { game } from '../game/session';
import { updateSettings, useStore } from '../core/state';
import { Icon } from './components';

export const useVoice = () => useSyncExternalStore(voiceSubscribe, getVoiceSnapshot);

const ctl =
  'pointer-events-auto grid place-items-center min-w-[44px] min-h-[44px] rounded-lg border border-white/25 bg-[#071b1d]/80 text-[#F3EEE0] hover:border-[#E8B763] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E8B763] text-sm font-semibold px-2';

/** Subtítulos sincronizados con la voz de SINU-01 + controles (repetir, omitir, silenciar). */
export function SubtitleBar({ bottom, always = false }: { bottom: string; always?: boolean }) {
  const v = useVoice();
  const sub = useStore((s) => s.settings.subtitles);
  const on = useStore((s) => s.settings.voice);
  const show = v.active && sub;
  if (!show && !always) return null;
  const shown = Math.min(v.text.length, Math.max(0, v.shown));
  // el texto visible llega hasta el final de la palabra en curso
  let end = shown;
  while (end < v.text.length && v.text[end] !== ' ') end++;
  return (
    <div className="absolute left-1/2 -translate-x-1/2 w-[min(96%,40rem)] pointer-events-none" style={{ bottom }}>
      {show && (
        <div className="rounded-xl bg-[#071b1d]/90 border border-[#50C8C3]/70 px-3 py-2 text-[#F3EEE0] shadow-xl flex gap-3 items-start" role="status" aria-live="off">
          <span className="shrink-0 text-[#50C8C3] mt-0.5"><Icon name="drone" size={24} /></span>
          <p className="flex-1 text-[15px] sm:text-base leading-snug">
            <strong className="text-[#50C8C3] mr-1">{v.speaker}:</strong>
            <span>{v.text.slice(0, end)}</span>
            <span className="opacity-35">{v.text.slice(end)}</span>
          </p>
          <div className="flex flex-col gap-1">
            <button className={ctl} onClick={() => voice.skip()} title="Omitir este mensaje" aria-label="Omitir mensaje">Omitir</button>
          </div>
        </div>
      )}
      {/* texto completo para lectores de pantalla (alternativa textual) */}
      <span className="sr-only" role="status" aria-live="polite">{v.active ? `${v.speaker}: ${v.text}` : ''}</span>
      {!on && show && <span className="sr-only">Narración por voz desactivada: solo subtítulos.</span>}
    </div>
  );
}

/** Botones de voz del HUD: repetir instrucción, silenciar y omitir. */
export function VoiceButtons() {
  const on = useStore((s) => s.settings.voice);
  const v = useVoice();
  return (
    <>
      <button className={ctl} onClick={() => void voice.repeat()} title="Repetir la última instrucción de SINU-01" aria-label="Repetir instrucción"><span aria-hidden>↻</span><span className="hidden lg:inline text-xs ml-1">Repetir</span></button>
      <button className={ctl} onClick={() => updateSettings({ voice: !on })} aria-pressed={on} title={on ? 'Silenciar la voz de SINU-01 (los subtítulos continúan)' : 'Activar la voz de SINU-01'}>
        <span aria-hidden>{on ? '🔊' : '🔇'}</span><span className="sr-only">{on ? 'Silenciar voz' : 'Activar voz'}</span>
        {v.active && <span className="sr-only"> (hablando)</span>}
      </button>
    </>
  );
}

/** Aviso cuando el dispositivo no tiene voz en español. */
export function VoiceStatus() {
  const v = useVoice();
  if (v.supported) return <p className="text-sm text-[#7ee08a]">Voz en español disponible: <strong>{v.voiceName}</strong> (instalada en este dispositivo).</p>;
  return (
    <p className="text-sm text-[#E8B763]">
      Este dispositivo no tiene una voz en español instalada (o el navegador no ofrece síntesis de voz). SINU-01 seguirá hablando por <strong>subtítulos</strong>; todo el contenido está también en texto. La voz usa las voces del sistema, por eso depende del dispositivo y puede variar sin conexión.
    </p>
  );
}

/** Superposición durante la introducción cinematográfica (V6): título de escena discreto, progreso y omisión. */
const INTRO_SCENES = ['El mirador', 'La anomalía', 'La misión'];
export function IntroOverlay() {
  const scene = useHud().introScene;
  return (
    <div className="absolute inset-0 z-20 pointer-events-none select-none">
      <div className="absolute top-0 inset-x-0 h-[11%] bg-gradient-to-b from-black/70 to-transparent" />
      <div className="absolute bottom-0 inset-x-0 h-[22%] bg-gradient-to-t from-black/75 to-transparent" />
      <div className="absolute top-3 left-4 text-[#F3EEE0] text-xs tracking-[0.35em] uppercase opacity-90">Río Sinú · Córdoba, Colombia</div>
      <button className={`${ctl} absolute top-3 right-3`} onClick={() => game?.skipIntro()} autoFocus>Omitir introducción (Esc)</button>
      {scene > 0 && (
        <div key={scene} className="sq-rise absolute left-4 sm:left-8 bottom-[5.5rem] sm:bottom-24 text-[#F3EEE0]" aria-live="polite">
          <div className="flex gap-1.5 mb-1.5" aria-hidden="true">{INTRO_SCENES.map((_, i) => <span key={i} className={`h-1 w-8 rounded-full ${i < scene ? 'bg-[#E8B763]' : 'bg-white/25'}`} />)}</div>
          <div className="text-[11px] tracking-[0.3em] uppercase text-[#E8B763]">{scene} · {INTRO_SCENES[scene - 1]}</div>
          <div className="text-lg sm:text-xl" style={{ fontFamily: 'var(--font-display)' }}>El misterio de los siete registros</div>
        </div>
      )}
      <SubtitleBar bottom="2.2rem" always />
    </div>
  );
}
