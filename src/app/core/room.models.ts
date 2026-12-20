export type SquareType = 'normal' | 'desafio' | 'reserva' | 'previsao';

export interface PublicPlayer {
  id: string;
  nickname: string;
  avatar: number;
  ready: boolean;
  connected: boolean;
  position: number;
}

export interface LogEntry {
  id: number;
  text: string;
}

export type Bet = 'verde' | 'amarela' | 'vermelha';

export interface PublicQuestion {
  id: string;
  category: string;
  difficulty: 'facil' | 'medio' | 'dificil';
  text: string;
  options: [string, string, string, string];
}

export interface RoundResult {
  correctIndex: number;
  /** null = não respondeu a tempo. */
  answers: Record<string, number | null>;
  bet: Bet;
  betWon: boolean;
  gains: Record<string, number>;
}

export interface PublicRound {
  phase: 'comprar' | 'apostar' | 'responder' | 'revelar';
  question: PublicQuestion | null;
  answered: string[];
  deadline: number | null;
  result: RoundResult | null;
}

export interface PublicRoom {
  code: string;
  phase: 'lobby' | 'playing';
  hostId: string;
  players: PublicPlayer[];
  board: SquareType[];
  turnPlayerId: string | null;
  log: LogEntry[];
  round: PublicRound | null;
  serverTime: number;
}

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
