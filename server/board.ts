export type SquareType = 'normal' | 'desafio' | 'reserva' | 'previsao';

export const BOARD_SIZE = 40;

/** Casas 1 a 40 (n = normal, d = desafio, r = reserva, p = previsão): 25 n, 6 d, 4 r, 5 p. */
const LAYOUT = 'nnnpndnnrnpndnnnrdnpnndnrnpndnndnpnrnnnn';

const TYPES: Record<string, SquareType> = { n: 'normal', d: 'desafio', r: 'reserva', p: 'previsao' };

/** Índice 0 = largada (sem efeito); índices 1..40 = casas do percurso. */
export const BOARD: SquareType[] = ['normal', ...Array.from(LAYOUT.padEnd(BOARD_SIZE, 'n'), (c) => TYPES[c])];
