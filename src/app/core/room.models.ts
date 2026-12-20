export type SquareType = 'normal' | 'desafio' | 'reserva' | 'previsao';

export interface PublicPlayer {
  id: string;
  nickname: string;
  avatar: number;
  ready: boolean;
  connected: boolean;
  position: number;
  reserveCount: number;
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

export interface PredictionResult {
  by: string;
  target: string;
  status: 'acertou' | 'errou' | 'cancelada';
}

export interface RoundResult {
  correctIndex: number;
  /** null = não respondeu a tempo. */
  answers: Record<string, number | null>;
  bet: Bet;
  betWon: boolean;
  gains: Record<string, number>;
  predictions: PredictionResult[];
}

export type SpecialKind = 'desafio' | 'reserva' | 'previsao';

export interface ChallengeOutcome {
  correctIndex: number;
  answer: number | null;
  correct: boolean;
  gains: Record<string, number>;
}

export interface PublicRound {
  phase: 'comprar' | 'apostar' | 'responder' | 'revelar' | 'especial' | 'desafio' | 'desfecho';
  question: PublicQuestion | null;
  answered: string[];
  deadline: number | null;
  result: RoundResult | null;
  special: SpecialKind | null;
  challenge: { challengerId: string; targetId: string } | null;
  outcome: ChallengeOutcome | null;
  blocked: string | null;
  usedReserve: boolean;
  actorId: string | null;
}

/** Dados que só o próprio jogador recebe. */
export interface PrivateState {
  hand: PublicQuestion[];
  offer: PublicQuestion[];
}

export interface PublicRoom {
  code: string;
  phase: 'lobby' | 'playing' | 'finished';
  hostId: string;
  players: PublicPlayer[];
  board: SquareType[];
  turnPlayerId: string | null;
  log: LogEntry[];
  round: PublicRound | null;
  final: { ranking: { id: string; nickname: string; position: number }[]; loserIds: string[] } | null;
  serverTime: number;
}

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
