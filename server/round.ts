import { toPublicQuestion, type Question } from './questions.ts';

export type Bet = 'verde' | 'amarela' | 'vermelha';
export type RoundPhase = 'comprar' | 'apostar' | 'responder' | 'revelar' | 'especial' | 'desafio' | 'desfecho';
export type SpecialKind = 'desafio' | 'reserva' | 'previsao';

/** Casas que o apostador avança se acertar a aposta. */
export const BET_REWARD: Record<Bet, number> = { verde: 3, amarela: 2, vermelha: 4 };
export const CORRECT_ANSWER_REWARD = 2;

export const CHALLENGE_WIN = 2;
export const CHALLENGE_LOSS = -1;
export const CHALLENGE_DEFENDED = 3;
export const PREDICTION_WIN = 2;
export const PREDICTION_LOSS = -1;
export const MAX_RESERVE = 2;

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
  /** Casas ganhas (ou perdidas) por jogador nesta rodada. */
  gains: Record<string, number>;
  predictions: PredictionResult[];
}

export interface Challenge {
  challengerId: string;
  targetId: string;
}

export interface ChallengeOutcome {
  correctIndex: number;
  answer: number | null;
  correct: boolean;
  gains: Record<string, number>;
}

export interface Round {
  phase: RoundPhase;
  question: Question | null;
  bet: Bet | null;
  answers: Record<string, number>;
  /** Fim do tempo (ms desde 1970) da fase atual, quando existe. */
  deadline: number | null;
  result: RoundResult | null;
  special: SpecialKind | null;
  challenge: Challenge | null;
  outcome: ChallengeOutcome | null;
  /** Jogador que o apostador não pode desafiar de novo. */
  blocked: string | null;
  /** Cartas sorteadas na casa de reserva; só o apostador as vê. */
  offer: Question[];
  usedReserve: boolean;
  /** Jogador que está a resolver a casa especial atual. */
  actorId: string | null;
  /** Casas especiais por resolver, na ordem de chegada (só servidor). */
  pending: { id: string; kind: SpecialKind }[];
}

export function newRound(): Round {
  return {
    phase: 'comprar',
    question: null,
    bet: null,
    answers: {},
    deadline: null,
    result: null,
    special: null,
    challenge: null,
    outcome: null,
    blocked: null,
    offer: [],
    usedReserve: false,
    actorId: null,
    pending: []
  };
}

/** Versão enviada aos jogadores: a resposta correta e a aposta só aparecem na revelação. */
export function publicRound(round: Round | null) {
  if (!round) return null;
  return {
    phase: round.phase,
    question: round.question ? toPublicQuestion(round.question) : null,
    answered: Object.keys(round.answers),
    deadline: round.deadline,
    result: round.result,
    special: round.special,
    challenge: round.challenge,
    outcome: round.outcome,
    blocked: round.blocked,
    usedReserve: round.usedReserve,
    actorId: round.actorId
  };
}

export type PublicRound = NonNullable<ReturnType<typeof publicRound>>;
