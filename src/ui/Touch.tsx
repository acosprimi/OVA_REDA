import { useRef, useState } from 'react';
import { game } from '../game/game';
import { useStore } from '../core/state';
import { useHud } from '../game/hud';
import { isTouchDevice } from '../core/config';

/** Controles táctiles que se adaptan al estado: caminar (joystick) o conducir (acelerar/frenar). */
export function TouchControls() {
  const mode = useStore((s) => s.mode);
  const force = useStore((s) => s.settings.forceTouch);
  const hud = useHud();
  const [run, setRun] = useState(false);
  const [stick, setStick] = useState({ x: 0, y: 0 });
  const stickId = useRef<number | null>(null);
  const base = useRef<HTMLDivElement>(null);
  const lookId = useRef<number | null>(null);
  const last = useRef({ x: 0, y: 0 });
  if (!(isTouchDevice() || force) || (mode !== 'walking' && mode !== 'driving')) return null;
  const inp = () => game?.input;
  const driving = mode === 'driving';

  const stickMove = (e: React.PointerEvent) => {
    if (stickId.current !== e.pointerId || !base.current) return;
    const r = base.current.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = -(e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    setStick({ x, y });
    const i = inp();
    if (i) { i.stick.x = Math.abs(x) < 0.12 ? 0 : x; i.stick.y = Math.abs(y) < 0.12 ? 0 : y; }
  };
  const stickEnd = (e: React.PointerEvent) => {
    if (stickId.current !== e.pointerId) return;
    stickId.current = null;
    setStick({ x: 0, y: 0 });
    const i = inp();
    if (i) { i.stick.x = 0; i.stick.y = 0; }
  };
  const btn = 'pointer-events-auto grid place-items-center rounded-full border-2 border-white/50 bg-[#071b1d]/70 text-[#F3EEE0] font-bold active:bg-[#E8B763] active:text-[#122D30] touch-none select-none';
  const hold = (setter: (v: number) => void) => ({
    onPointerDown: (e: React.PointerEvent) => { (e.target as Element).setPointerCapture(e.pointerId); setter(1); },
    onPointerUp: () => setter(0),
    onPointerCancel: () => setter(0),
  });

  return (
    <div className="absolute inset-0 z-20 pointer-events-none touch-none">
      {/* zona de cámara: deslizar */}
      <div className="absolute inset-0 pointer-events-auto touch-none"
        onPointerDown={(e) => { if (lookId.current === null) { lookId.current = e.pointerId; last.current = { x: e.clientX, y: e.clientY }; (e.target as Element).setPointerCapture(e.pointerId); } }}
        onPointerMove={(e) => { if (lookId.current === e.pointerId) { inp()?.addLook((e.clientX - last.current.x) * 0.006, (e.clientY - last.current.y) * 0.006); last.current = { x: e.clientX, y: e.clientY }; } }}
        onPointerUp={(e) => { if (lookId.current === e.pointerId) lookId.current = null; }}
        onPointerCancel={(e) => { if (lookId.current === e.pointerId) lookId.current = null; }} aria-hidden="true" />
      {!driving ? (
        <>
          <div ref={base} className="absolute left-4 bottom-4 w-36 h-36 rounded-full border-2 border-white/40 bg-[#071b1d]/50 pointer-events-auto touch-none"
            onPointerDown={(e) => { stickId.current = e.pointerId; (e.target as Element).setPointerCapture(e.pointerId); stickMove(e); }} onPointerMove={stickMove} onPointerUp={stickEnd} onPointerCancel={stickEnd} role="application" aria-label="Joystick de movimiento">
            <div className="absolute w-14 h-14 rounded-full bg-[#50C8C3]/90 border-2 border-white" style={{ left: `calc(50% - 28px + ${stick.x * 40}px)`, top: `calc(50% - 28px - ${stick.y * 40}px)` }} />
          </div>
          <div className="absolute right-4 bottom-4 flex flex-col items-end gap-3">
            <div className="flex gap-3">
              <button className={`${btn} w-16 h-16 text-sm`} onClick={() => { const v = !run; setRun(v); const i = inp(); if (i) i.touchRun = v; }} aria-pressed={run} style={run ? { background: '#E8B763', color: '#122D30' } : undefined}>Correr</button>
              <button className={`${btn} w-16 h-16 text-sm ${hud.promptKey === 'F' && hud.prompt ? 'ring-4 ring-[#E8B763]' : ''}`} onClick={() => inp()?.pulse('board')}>Subir</button>
            </div>
            <button className={`${btn} w-24 h-24 text-lg ${hud.prompt && hud.promptKey === 'E' ? 'bg-[#E8B763] !text-[#122D30]' : ''}`} onClick={() => inp()?.pulse('interact')}>Usar</button>
          </div>
        </>
      ) : (
        <>
          <div className="absolute left-4 bottom-4 flex flex-col gap-3">
            <button className={`${btn} w-28 h-20 text-lg`} {...hold((v) => { const i = inp(); if (i) i.touchBrake = v; })}>Frenar</button>
          </div>
          <div className="absolute right-4 bottom-4 flex flex-col items-end gap-3">
            <div className="flex gap-3">
              <button className={`${btn} w-16 h-16 text-xs`} onClick={() => game?.toggleAuto()} aria-pressed={hud.auto} style={hud.auto ? { background: '#E8B763', color: '#122D30' } : undefined}>Auto</button>
              <button className={`${btn} w-16 h-16 text-sm ${hud.docked ? 'ring-4 ring-[#E8B763]' : ''}`} onClick={() => inp()?.pulse('board')}>Bajar</button>
            </div>
            <button className={`${btn} w-32 h-24 text-lg`} {...hold((v) => { const i = inp(); if (i) i.touchThrottle = v; })}>Acelerar</button>
          </div>
        </>
      )}
      <div className="absolute left-1/2 -translate-x-1/2 bottom-4 pointer-events-auto">
        <button className={`${btn} w-14 h-14 text-xs`} onClick={() => inp()?.pulse('cam')}>Cám.</button>
      </div>
    </div>
  );
}
