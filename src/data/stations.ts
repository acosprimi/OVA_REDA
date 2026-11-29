export const STATION_NAMES = [
  'Base Sinú',
  'Taller de coordenadas',
  'Circuito de variaciones',
  'Laboratorio hidrológico',
  'Sector de calibración',
  'Observatorio del Sinú',
];

export const STATION7_NAME = 'Centro de modelación matemática';
export const stationName = (k: number) => (k === 6 ? STATION7_NAME : STATION_NAMES[k]);
