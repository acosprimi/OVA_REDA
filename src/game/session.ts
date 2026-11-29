import type { Game } from './game';

export let game: Game | null = null;
export function setGame(g: Game | null) {
  game = g;
}
