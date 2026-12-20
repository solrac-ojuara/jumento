import { toPublicQuestion, type Question } from './questions.ts';

export type Bet = 'verde' | 'amarela' | 'vermelha';
export type RoundPhase = 'comprar' | 'apostar' | 'responder' | 'revelar';

/** Casas que o apostador avança se acertar a aposta. */
export const BET_REWARD: Record<Bet, number> = { verde: 4, amarela: 2, vermelha: 6 };
export const CORRECT_ANSWER_REWARD = 2;

export interface RoundResult {
  correctIndex: number;
  /** null = não respondeu a tempo. */
  answers: Record<string, number | null>;
  bet: Bet;
  betWon: boolean;
  /** Casas ganhas por jogador nesta rodada. */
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
}

export function newRound(): Round {
  return { phase: 'comprar', question: null, bet: null, answers: {}, deadline: null, result: null };
}

/** Versão enviada aos jogadores: a resposta correta e a aposta só aparecem na revelação. */
export function publicRound(round: Round | null) {
  if (!round) return null;
  return {
    phase: round.phase,
    question: round.question ? toPublicQuestion(round.question) : null,
    answered: Object.keys(round.answers),
    deadline: round.deadline,
    result: round.result
  };
}

export type PublicRound = NonNullable<ReturnType<typeof publicRound>>;
