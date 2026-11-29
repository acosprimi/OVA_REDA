import { useEffect, useRef, useState } from 'react';
import { DEBUG, clearScreens, openScreen, setState, useStore } from '../core/state';
import { audio } from '../audio/audio';
import { FullscreenButton } from './Screens';
import { Btn } from './components';
import * as THREE from 'three';
import { buildRiver, buildSky, buildTerrain, terrainHeight } from '../world/terrain';
import { buildDrone } from '../world/companion';
import { QUALITY } from '../core/config';

/** Vista previa 3D ligera del río Sinú al atardecer para la portada (se libera al iniciar la partida). */
function MenuDiorama3D() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
    } catch { return; }
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x16383a, 0.0085);
    const cam = new THREE.PerspectiveCamera(50, (canvas.clientWidth || 1280) / (canvas.clientHeight || 720), 0.5, 450);
    cam.position.set(-68, 6.2, 12);
    cam.lookAt(-45, 1.0, -36);

    const hemi = new THREE.HemisphereLight(0xfde1ad, 0x1a3e38, 1.0);
    const sun = new THREE.DirectionalLight(0xffcf88, 1.4);
    sun.position.set(-40, 22, -55);
    scene.add(hemi, sun);

    const sky = buildSky();
    sky.scale.setScalar(300);
    scene.add(sky);
    const river = buildRiver(QUALITY.light);
    scene.add(river.mesh);
    const terrain = buildTerrain(QUALITY.light);
    scene.add(terrain.mesh);

    // Silueta del mirador y farol cálido
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x5c442c, roughness: 0.9 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 8), deckMat);
    deck.position.set(-46, Math.max(1.5, terrainHeight(-46, -11) + 0.3), -11);
    scene.add(deck);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), deckMat);
    post.position.set(-42.5, deck.position.y + 1.85, -14);
    scene.add(post);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe08a }));
    lantern.position.set(-42.5, deck.position.y + 3.55, -14);
    scene.add(lantern);

    const drone = buildDrone();
    drone.root.position.set(-43.5, deck.position.y + 2.2, -10);
    drone.state = 'idle';
    scene.add(drone.root);

    let raf = 0;
    const t0 = performance.now();
    const onResize = () => {
      if (!canvas) return;
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      cam.aspect = w / Math.max(1, h);
      cam.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);
    const onLost = (event: Event) => { event.preventDefault(); cancelAnimationFrame(raf); canvas.style.opacity = '0'; };
    canvas.addEventListener('webglcontextlost', onLost);
    const loop = (now: number) => {
      const t = (now - t0) * 0.001;
      river.update(t);
      drone.update(0.016, t);
      drone.root.position.y = deck.position.y + 2.2 + Math.sin(t * 1.4) * 0.18;
      cam.position.x = -68 + Math.sin(t * 0.14) * 1.6;
      cam.position.y = 6.2 + Math.cos(t * 0.18) * 0.25;
      cam.lookAt(-45, 1.0, -36);
      try { renderer.render(scene, cam); canvas.style.opacity = "1"; } catch { canvas.style.opacity = "0"; return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onLost);
      river.dispose();
      const materials = new Set<THREE.Material>();
      const geometries = new Set<THREE.BufferGeometry>();
      scene.traverse((obj) => { if (obj instanceof THREE.Mesh) { geometries.add(obj.geometry); for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(mat); } });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: 0 }} aria-hidden="true" />;
}



/** Escena del río Sinú al atardecer: capas de paisaje, palmas, mirador, dron y la «ruta de los datos» sobre el agua. */
function Scene({ animate }: { animate: boolean }) {
  const a = (c: string) => (animate ? c : '');
  const pts: [number, number][] = [[80, 760], [300, 730], [520, 770], [740, 700], [960, 735], [1180, 670], [1400, 700]];
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="m-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a2a31" /><stop offset=".45" stopColor="#2b7d80" /><stop offset=".78" stopColor="#efc98b" /><stop offset="1" stopColor="#f2a65c" /></linearGradient>
        <linearGradient id="m-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a9a97" /><stop offset="1" stopColor="#0d3f47" /></linearGradient>
        <radialGradient id="m-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff3c9" /><stop offset="1" stopColor="#fff3c9" stopOpacity="0" /></radialGradient>
        <radialGradient id="m-lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffd98a" stopOpacity=".9" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#m-sky)" />
      <circle cx="1090" cy="560" r="260" fill="url(#m-sun)" /><circle cx="1090" cy="560" r="58" fill="#fff0bd" />
      <g fill="#0f3d44" opacity=".5" className={a('sq-drift')}><ellipse cx="320" cy="200" rx="190" ry="24" /><ellipse cx="560" cy="228" rx="120" ry="16" /><ellipse cx="1320" cy="160" rx="160" ry="20" /></g>
      <path d="M0 610 Q260 530 540 590 T1100 570 T1600 600 V900H0Z" fill="#1a5a47" opacity=".9" />
      <path d="M0 650 Q320 590 700 652 T1300 630 T1600 660 V900H0Z" fill="#2a7650" />
      {/* base científica lejana */}
      <g transform="translate(1330 640)"><path d="M-64 0 A64 64 0 0 1 64 0Z" fill="#e6dfca" /><rect x="-64" width="128" height="22" fill="#c9c1a7" /><path d="M-38 -14 A38 38 0 0 1 38 -14" stroke="#50C8C3" strokeWidth="4" fill="none" /><rect x="84" y="-96" width="7" height="118" fill="#0f3d44" /><circle cx="88" cy="-102" r="8" fill="#E8B763" className={a('sq-bob')} /></g>
      {/* río */}
      <path d="M-40 760 C300 700 520 820 860 760 S1400 690 1660 750 L1660 900 L-40 900Z" fill="url(#m-water)" />
      <g stroke="#cdf5ee" strokeWidth="2.5" fill="none" opacity=".5" className={a('sq-ripple')}><path d="M120 800 q40 -12 80 0 t80 0" /><path d="M560 846 q40 -12 80 0 t80 0" /><path d="M1000 812 q40 -12 80 0 t80 0" /><path d="M1290 856 q40 -12 80 0 t80 0" /></g>
      {/* la ruta de los datos: gráfica luminosa sobre el agua */}
      <polyline points={pts.map((p) => p.join(',')).join(' ')} stroke="#E8B763" strokeWidth="3.5" fill="none" strokeLinejoin="round" strokeLinecap="round" opacity=".85" />
      {pts.map(([x, y]) => <circle key={x} cx={x} cy={y} r="6.5" fill="#0a2a31" stroke="#E8B763" strokeWidth="3" />)}
      {/* mirador de madera y farol */}
      <g transform="translate(760 782)">
        <rect x="-10" y="-14" width="300" height="10" fill="#8a6338" /><g fill="#5f4528"><rect x="0" y="-4" width="8" height="52" /><rect x="90" y="-4" width="8" height="52" /><rect x="180" y="-4" width="8" height="52" /><rect x="270" y="-4" width="8" height="52" /></g>
        <rect x="262" y="-86" width="5" height="74" fill="#5f4528" /><circle cx="264" cy="-90" r="46" fill="url(#m-lamp)" className={a('sq-bob')} /><circle cx="264" cy="-90" r="6" fill="#ffe29a" />
      </g>
      {/* palmas y vegetación */}
      {[[90, 650, 1.25], [1470, 660, 1.1], [1550, 700, .85], [560, 690, .8]].map(([x, y, k]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`} fill="#0a2a2d" className={a('sq-sway')}><rect x="-5" y="-190" width="10" height="190" /><path d="M0 -190 q-86 -30 -132 30 q74 -38 132 -6 q58 -42 132 -18 q-46 -60 -132 -6z" /><path d="M0 -186 q-30 -64 -100 -68 q56 10 100 58 q32 -68 102 -74 q-62 14 -102 84z" /></g>
      ))}
      <g fill="#0a2a2d">{Array.from({ length: 26 }, (_, i) => <path key={i} d={`M${i * 64 + 10} 780 q4 -48 10 -66 q4 28 4 66z`} opacity=".55" />)}</g>
      {/* dron SINU-01 */}
      <g transform="translate(1010 400)" className={a('sq-bob')}><ellipse cx="0" cy="0" rx="26" ry="15" fill="#e9e3d0" /><path d="M-18 -6 A18 12 0 0 1 18 -6Z" fill="#1d6a63" /><rect x="-44" y="-9" width="22" height="4" fill="#E8B763" /><rect x="22" y="-9" width="22" height="4" fill="#E8B763" /><circle cx="0" cy="2" r="4" fill="#50C8C3" /></g>
      {/* luciérnagas */}
      {animate && [[430, 640], [760, 690], [1010, 650], [1330, 620], [180, 700]].map(([x, y], i) => <circle key={i} className="sq-fly" style={{ animationDelay: `${i * 1.1}s` }} cx={x} cy={y} r="3" fill="#fff0b0" />)}
    </svg>
  );
}

export function Menu({ onStart }: { onStart: (fresh: boolean) => void }) {
  const hasSave = useStore((s) => s.hasSave);
  const webgl = useStore((s) => s.webgl);
  const reduce = useStore((s) => s.settings.reducedMotion);
  const quality = useStore((s) => s.settings.quality);
  const screen = useStore((s) => s.screen);
  const [confirm, setConfirm] = useState(false);
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setReady(true), 60); return () => window.clearTimeout(t); }, []);
  // El audio solo puede iniciarse tras un gesto: el primer toque en el menú enciende el ambiente.
  const wake = () => audio.init();
  const go = (fn: () => void) => () => { wake(); audio.sfx('page'); fn(); };
  // V6 · transición portada → aventura: la portada se desvanece mientras el mundo 3D carga (sin esperas con movimiento reducido)
  const begin = (fresh: boolean) => { if (reduce) { onStart(fresh); return; } setLeaving(true); window.setTimeout(() => onStart(fresh), 650); };
  return (
    <div className={`absolute inset-0 z-30 overflow-y-auto bg-[#122D30] text-[#F3EEE0] ${leaving ? 'sq-leave pointer-events-none' : ''}`} onPointerDown={wake}>
      <Scene animate={!reduce && ready} />
      {webgl && !reduce && quality !== 'light' && !screen && !leaving && <MenuDiorama3D />}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,27,29,.88)_0%,rgba(7,27,29,.55)_38%,rgba(7,27,29,0)_70%)] max-md:bg-[linear-gradient(0deg,rgba(7,27,29,.9)_0%,rgba(7,27,29,.35)_55%,rgba(7,27,29,.1)_100%)]" />
      <div className="sq-menu-wrap relative min-h-[100dvh] flex flex-col justify-between md:justify-center px-6 sm:px-14 py-8 gap-8 max-md:justify-end">
        <header className="sq-rise max-md:order-1 md:mb-8">
          <h1 className="leading-[.92] tracking-tight" style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(3.1rem, 9vw, 7rem)', fontWeight: 700 }}>Sinú<br /><span className="text-[#E8B763] italic font-normal">Quest</span></h1>
          <p className="mt-3 text-[#d4e7dc] tracking-[.28em] uppercase text-[11px] sm:text-xs">La ruta de los datos</p>
        </header>
        <nav className="max-w-xs w-full sq-rise max-md:order-2" style={{ animationDelay: '.15s' }} aria-label="Menú principal">
          {webgl && <button type="button" className="sq-menu-item" onClick={go(() => (hasSave ? setConfirm(true) : begin(true)))}>Iniciar aventura</button>}
          {hasSave && webgl && <button type="button" className="sq-menu-item" onClick={go(() => begin(false))}>Continuar</button>}
          <button type="button" className="sq-menu-item" onClick={go(() => openScreen('contents'))}>Contenidos</button>
          <button type="button" className="sq-menu-item" onClick={go(() => openScreen('credits'))}>Créditos</button>
          <button type="button" className="sq-menu-item" onClick={go(() => openScreen('settings'))}>Configuración</button>
          <div className="mt-4 flex flex-wrap items-center gap-x-4">
            <FullscreenButton variant="link" />
            <button type="button" className="sq-link" onClick={go(() => { clearScreens(); setState({ screen: 'hub' }); })}>Modo accesible 2D</button>
          </div>
          {!webgl && <p className="mt-3 text-sm text-[#E8B763]">Este dispositivo no admite gráficos 3D: usa el modo accesible 2D, con todas las actividades.</p>}
          {!DEBUG && <a href="?debug=1" className="sq-link mt-3 inline-block text-xs">Pruebas locales</a>}
          {DEBUG && <p className="mt-3 text-[11px] text-[#E8B763]/80">Modo desarrollador · partida aislada</p>}
        </nav>
      </div>
      {confirm && (
        <div className="absolute inset-0 grid place-items-center bg-black/70 z-50 p-4" role="alertdialog" aria-label="Confirmar nueva expedición">
          <div className="max-w-sm bg-[#0e2a2d] border border-[#E8B763] p-5 space-y-3 sq-frame">
            <p>Ya hay una expedición guardada. Si empiezas una nueva, ese avance se borrará. Lo que consultaste en Contenidos se conserva.</p>
            <div className="flex gap-2"><Btn kind="danger" onClick={() => { setConfirm(false); begin(true); }}>Borrar y empezar</Btn><Btn onClick={() => setConfirm(false)} autoFocus>Cancelar</Btn></div>
          </div>
        </div>
      )}
    </div>
  );
}
