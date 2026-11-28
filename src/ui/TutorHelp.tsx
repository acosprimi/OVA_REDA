/**
 * V4 · Botón de ayuda escalonada de SINU-01 (Predecir → Observar → Explicar sin revelar).
 * Nivel 1: pregunta que orienta. Nivel 2: pista conceptual. Nivel 3: ejemplo guiado con OTROS números.
 * Cada nivel se registra (recordHint) y se lee en voz alta con subtítulos.
 */
import { useState } from 'react';
import { helpText } from '../core/tutor';
import { recordHint, useStore } from '../core/state';
import { voice } from '../audio/voice';
import { Btn, Icon } from './components';

export function TutorHelp({ id, fails = 0 }: { id: string; fails?: number }) {
  const [n, setN] = useState(0);
  const used = useStore((s) => s.progress.items[id]?.hints ?? 0);
  const max = 3;
  const next = () => {
    const level = Math.min(max, n + 1) as 1 | 2 | 3;
    // el ejemplo guiado (nivel 3) solo aparece tras un fallo o tras agotar los dos primeros niveles
    if (level === 3 && fails < 1 && n < 2) {
      const txt = helpText(id, 2);
      recordHint(id);
      setN(2);
      void voice.say(txt, { topic: 'hint', priority: 1, force: true, key: `help:${id}:2` });
      return;
    }
    const txt = helpText(id, level);
    recordHint(id);
    setN(level);
    void voice.say(txt, { topic: 'hint', priority: 1, force: true, key: `help:${id}:${level}` });
  };
  return (
    <div className="rounded-xl border border-[#E8B763]/50 bg-[#E8B763]/10 p-3 space-y-2">
      <div className="flex items-center gap-3 flex-wrap">
        <Btn onClick={next} disabled={n >= max}>
          <Icon name="bulb" /> Ayuda de SINU-01 ({n}/{max})
        </Btn>
        <span className="text-xs text-[#F3EEE0]/75">Primero una pregunta, luego la idea y al final un ejemplo con otros números. Nunca te doy la respuesta de este ejercicio.</span>
      </div>
      {n > 0 && (
        <ol className="list-decimal pl-6 space-y-1 text-sm" aria-live="polite">
          {Array.from({ length: n }, (_, i) => (
            <li key={i}>{helpText(id, (i + 1) as 1 | 2 | 3)}</li>
          ))}
        </ol>
      )}
      {used > 0 && <p className="text-xs text-[#F3EEE0]/60">Pistas usadas en esta actividad: {used} (quedan registradas, no ocultan nada).</p>}
    </div>
  );
}
