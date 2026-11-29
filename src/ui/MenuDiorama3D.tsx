import { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { buildRiver, buildSky, buildTerrain, terrainHeight } from '../world/terrain';
import { buildDrone } from '../world/companion';
import { QUALITY } from '../core/config';

/** Vista previa 3D ligera del río Sinú al atardecer para la portada (se libera al iniciar la partida). */
export function MenuDiorama3D() {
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
