import * as THREE from 'three';
import { OFFICIAL_CM } from '../data/riverData';

/** Disposición del mundo ficticio de Sinú Quest. La infraestructura es ficticia. */
export const STATION_NAMES = [
  'Base Sinú',
  'Taller de coordenadas',
  'Circuito de variaciones',
  'Laboratorio hidrológico',
  'Sector de calibración',
  'Observatorio del Sinú',
];

export interface StationDef {
  cx: number; // x del centro (la vía pasa por z = cz)
  cz: number;
  y: number; // altura de la plataforma (= altura del riel)
}
export const ST: StationDef[] = [
  { cx: 0, cz: 0, y: 1.5 },
  { cx: 150, cz: 8, y: 2 },
  { cx: 300, cz: 8, y: 9 },
  { cx: 430, cz: 0, y: 1.5 },
  { cx: 590, cz: 10, y: 3.5 },
  { cx: 740, cz: 0, y: 20 },
];
/** V4 · Estación 7 opcional (Centro de modelación). NO forma parte de ST: la vía principal, las paradas y las seis estaciones no cambian. */
export const STATION7_NAME = 'Centro de modelación matemática';
export const ST7: StationDef = { cx: 830, cz: 0, y: 20 };
/** Estación por índice (0-5 recorrido principal · 6 = Centro de modelación). */
export const stDef = (k: number): StationDef => (k === 6 ? ST7 : ST[k]);
/** Todas las plataformas (para aplanar el terreno y despejar la vegetación). */
export const ST_ALL: StationDef[] = [...ST, ST7];
export const stationName = (k: number) => (k === 6 ? STATION7_NAME : STATION_NAMES[k]);
/** Límites de cada zona en x (carga progresiva). */
export const ZONE_X: [number, number][] = [
  [-130, 75],
  [75, 225],
  [225, 365],
  [365, 510],
  [510, 665],
  [665, 880],
];
export const DECK = { x: 26, z0: 2.4, z1: 30 };

export const WORLD = { minX: -130, maxX: 880, minZ: -150, maxZ: 170 };

/** Circuito de datos (riel matemático). Separación horizontal constante y escala vertical uniforme. */
export const CIRCUIT = { x0: 200, z: 8, spacing: 9, yBase: 7, yScale: 6 /* unidades por metro */ };
export const circuitY = (cm: number, base = CIRCUIT.yBase) => base + ((cm - 240) / 100) * CIRCUIT.yScale;

export const riverZ = (x: number) =>
  -42 + 12 * Math.sin(x / 85 + 0.5) + 5 * Math.sin(x / 29 + 1.7) + 40 * Math.exp(-(((x - 522) / 50) ** 2));
export const RIVER_HW = 11;
export const WATER_Y = -0.35;

/** Puntos de control de la vía decorativa (x, z, y). */
export const WAYPOINTS_A: [number, number, number][] = [
  [-34, 0, 1.5], [-12, 0, 1.5], [0, 0, 1.5], [24, 0, 1.5],
  [60, 6, 1.8], [100, 10, 2.0], [126, 8, 2.0], [150, 8, 2.0], [174, 8, 2.0],
  [190, 8, 4.2], [198, 8, 6.4],
];
export const WAYPOINTS_B: [number, number, number][] = [
  [254, 8, circuitY(OFFICIAL_CM[6])], [266, 8, 9], [276, 8, 9], [300, 8, 9], [324, 8, 9],
  [350, 8, 8.2], [375, 6, 5.5], [395, 2, 2.5], [406, 0, 1.5], [430, 0, 1.5], [454, 0, 1.5],
  [480, 2, 2.2], [500, 3, 4], [522, 3, 5], [545, 3, 4.6], [560, 8, 3.7], [566, 10, 3.5],
  [590, 10, 3.5], [614, 10, 3.5],
  [640, 10, 5], [670, 6, 9], [700, 2, 14.5], [716, 0, 19.5], [740, 0, 20], [764, 0, 20], [776, 0, 20],
];

/** Aproximación lineal de la vía (para recortar el terreno). */
const approx: [number, number, number][] = [
  ...WAYPOINTS_A,
  ...Array.from({ length: 7 }, (_, i) => [CIRCUIT.x0 + i * CIRCUIT.spacing, CIRCUIT.z, circuitY(OFFICIAL_CM[i])] as [number, number, number]),
  ...WAYPOINTS_B,
].sort((a, b) => a[0] - b[0]);
export function trackLine(x: number): { z: number; y: number } {
  if (x <= approx[0][0]) return { z: approx[0][1], y: approx[0][2] };
  for (let i = 1; i < approx.length; i++) {
    if (x <= approx[i][0]) {
      const a = approx[i - 1];
      const b = approx[i];
      const t = (x - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return { z: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t };
    }
  }
  const l = approx[approx.length - 1];
  return { z: l[1], y: l[2] };
}

export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Vértices ideales del riel matemático: separación horizontal constante y escala vertical uniforme. */
export const dataRailNodes = (levels: readonly number[]) =>
  levels.map((cm, i) => ({ x: CIRCUIT.x0 + i * CIRCUIT.spacing, y: circuitY(cm), z: CIRCUIT.z }));
