import type { Quality } from './state';

export const PALETTE = {
  deepGreen: 0x122d30,
  green: 0x537b46,
  cyan: 0x50c8c3,
  amber: 0xe8b763,
  sand: 0xf3eee0,
};

export interface QualityCfg {
  id: 'high' | 'light';
  pixelRatio: number;
  shadows: boolean;
  shadowSize: number;
  vegetation: number;
  far: number;
  fogFar: number;
  particles: number;
  waterDetail: number;
  terrainDensity: number;
  birds: number;
}

export const QUALITY: Record<'high' | 'light', QualityCfg> = {
  high: { id: 'high', pixelRatio: 2, shadows: true, shadowSize: 2048, vegetation: 1, far: 900, fogFar: 520, particles: 1, waterDetail: 1, terrainDensity: 1, birds: 10 },
  light: { id: 'light', pixelRatio: 1, shadows: false, shadowSize: 512, vegetation: 0.35, far: 420, fogFar: 260, particles: 0.3, waterDetail: 0, terrainDensity: 0.55, birds: 3 },
};

export function detectDefaultQuality(): 'high' | 'light' {
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
  return coarse || small || cores <= 4 || mem <= 4 ? 'light' : 'high';
}
export const resolveQuality = (q: Quality): 'high' | 'light' => (q === 'auto' ? detectDefaultQuality() : q);

export const isTouchDevice = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
