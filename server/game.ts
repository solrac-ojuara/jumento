import { BOARD } from './board.ts';
import { GameError, type Player, type Room, type RoomManager } from './rooms.ts';
import { QuestionDeck, toPublicQuestion, type Question } from './questions.ts';
import {
  BET_REWARD,
  CHALLENGE_DEFENDED,
  CHALLENGE_LOSS,
  CHALLENGE_WIN,
  CORRECT_ANSWER_REWARD,
  MAX_RESERVE,
  PREDICTION_LOSS,
  PREDICTION_WIN,
  newRound,
  type PredictionResult,
  type Round,
  type RoundPhase,
  type SpecialKind
} from './round.ts';

export const ANSWER_TIME_MS = 30_000;
export const REVEAL_TIME_MS = 10_000;
export const SPECIAL_TIME_MS = 30_000;

const SPECIAL_LABEL: Record<SpecialKind, string> = {
  desafio: 'desafio',
  reserva: 'reserva',
  previsao: 'previsão'
};

/**
 * Ciclo de uma rodada: comprar → apostar → responder → revelar → (casa especial) → próxima vez.
 * Quem avança para uma casa especial ativa o efeito automaticamente, por ordem de chegada; os efeitos não encadeiam.
 */
export class Game {
  private readonly manager: RoomManager;
  private readonly questions: Question[];

  constructor(manager: RoomManager, questions: Question[]) {
    this.manager = manager;
    this.questions = questions;
  }

  draw(room: Room, player: Player): void {
    const round = this.activeRound(room, 'comprar');
    this.assertTurn(room, player);
    const question = this.drawQuestion(room);
    round.question = question;
    round.phase = 'apostar';
    this.manager.addLog(room, `${player.nickname} puxou uma carta de ${question.category}.`);
  }

  /** Troca a pergunta sorteada por uma carta de reserva do jogador (uma vez por turno). */
  useReserve(room: Room, player: Player, handIndex: unknown): void {
    const round = this.activeRound(room, 'apostar');
    this.assertTurn(room, player);
    if (round.usedReserve) throw new GameError('Só pode usar uma carta de reserva por turno.');
    const hand = this.hand(room, player);
    if (!Number.isInteger(handIndex) || (handIndex as number) < 0 || (handIndex as number) >= hand.length) {
      throw new GameError('Carta de reserva inválida.');
    }
    round.question = hand.splice(handIndex as number, 1)[0];
    round.usedReserve = true;
    this.manager.addLog(room, `${player.nickname} usou uma carta de reserva.`);
  }

  placeBet(room: Room, player: Player, bet: unknown, now = Date.now()): void {
    const round = this.activeRound(room, 'apostar');
    this.assertTurn(room, player);
    if (bet !== 'verde' && bet !== 'amarela' && bet !== 'vermelha') throw new GameError('Aposta inválida.');
    round.bet = bet;
    round.phase = 'responder';
    round.deadline = now + ANSWER_TIME_MS;
    this.manager.addLog(room, `${player.nickname} confirmou a aposta. Todos podem responder!`);
  }

  /** Regista uma resposta; fecha a rodada (ou o desafio) quando já não falta ninguém ligado. */
  answer(room: Room, player: Player, index: unknown): void {
    const round = this.requireRound(room);
    if (round.phase !== 'responder' && round.phase !== 'desafio') {
      throw new GameError('Essa ação não está disponível agora.');
    }
    if (round.phase === 'responder' && player.id === room.turnPlayerId) {
      throw new GameError('O apostador não responde à pergunta.');
    }
    if (round.phase === 'desafio' && player.id !== round.challenge?.targetId) {
      throw new GameError('Apenas o desafiado responde.');
    }
    if (round.answers[player.id] !== undefined) throw new GameError('Você já respondeu.');
    if (!Number.isInteger(index) || (index as number) < 0 || (index as number) > 3) {
      throw new GameError('Resposta inválida.');
    }
    round.answers[player.id] = index as number;
    this.finishIfComplete(room);
  }

  /** Fecha a fase de respostas se já só falta quem está ausente. Devolve true se mudou algo. */
  finishIfComplete(room: Room): boolean {
    const round = room.round;
    if (room.phase !== 'playing' || !round) return false;
    if (round.phase === 'responder') {
      if (!this.answerers(room).filter((p) => p.connected).every((p) => round.answers[p.id] !== undefined)) return false;
      this.resolve(room);
      return true;
    }
    if (round.phase === 'desafio') {
      const target = room.players.find((p) => p.id === round.challenge?.targetId);
      if (target?.connected && round.answers[target.id] === undefined) return false;
      this.resolveChallenge(room);
      return true;
    }
    return false;
  }

  resolve(room: Room, now = Date.now()): void {
    const round = this.activeRound(room, 'responder');
    const bettor = this.bettor(room);
    const question = round.question!;
    const bet = round.bet!;
    const answerers = this.answerers(room);

    const answers: Record<string, number | null> = {};
    const gains: Record<string, number> = {};
    let correct = 0;
    for (const p of answerers) {
      const given = round.answers[p.id];
      answers[p.id] = given ?? null;
      gains[p.id] = 0;
      if (given === question.correctIndex) {
        correct++;
        gains[p.id] = CORRECT_ANSWER_REWARD;
      }
    }
    const betWon =
      bet === 'verde' ? correct === answerers.length : bet === 'vermelha' ? correct === 0 : correct > 0 && correct < answerers.length;
    gains[bettor.id] = betWon ? BET_REWARD[bet] : 0;

    const predictions = this.resolvePredictions(room, answers, question.correctIndex, gains);
    for (const p of room.players) {
      if (gains[p.id]) this.manager.moveTo(p, p.position + gains[p.id]);
    }
    // Quem avançou para uma casa especial ativa o efeito, por ordem de chegada (quem respondeu primeiro, depois o apostador).
    const answeredOrder = Object.keys(round.answers);
    const arrival = [...room.players]
      .filter((p) => gains[p.id] > 0)
      .sort((a, b) => this.arrivalRank(a, bettor, answeredOrder) - this.arrivalRank(b, bettor, answeredOrder));
    round.pending = [];
    for (const p of arrival) {
      const kind = this.squareKind(room, p);
      if (kind) round.pending.push({ id: p.id, kind });
    }

    const gainers = answerers.filter((p) => gains[p.id] > 0).map((p) => p.nickname);
    this.manager.addLog(room, `Resposta correta: ${question.options[question.correctIndex]}.`);
    this.manager.addLog(
      room,
      gainers.length ? `Acertaram: ${gainers.join(', ')} (+${CORRECT_ANSWER_REWARD} casas cada).` : 'Ninguém acertou a pergunta.'
    );
    this.manager.addLog(
      room,
      betWon
        ? `${bettor.nickname} apostou ${bet} e acertou! Avança ${BET_REWARD[bet]} casas.`
        : `${bettor.nickname} apostou ${bet} e errou. Não avança.`
    );
    for (const pr of predictions) {
      const by = this.name(room, pr.by);
      const target = this.name(room, pr.target);
      this.manager.addLog(
        room,
        pr.status === 'cancelada'
          ? `A previsão de ${by} sobre ${target} foi cancelada.`
          : pr.status === 'acertou'
            ? `${by} previu que ${target} erraria — acertou! +${PREDICTION_WIN} casas.`
            : `${by} previu que ${target} erraria — errou. ${PREDICTION_LOSS} casa.`
      );
    }

    round.result = { correctIndex: question.correctIndex, answers, bet, betWon, gains, predictions };
    round.phase = 'revelar';
    round.deadline = now + REVEAL_TIME_MS;
  }

  /** Chamado quando o tempo da fase atual acaba. */
  onDeadline(room: Room, now = Date.now()): void {
    const round = this.requireRound(room);
    switch (round.phase) {
      case 'responder':
        this.resolve(room, now);
        break;
      case 'desafio':
        this.resolveChallenge(room, now);
        break;
      case 'revelar':
        this.afterReveal(room, now);
        break;
      case 'especial':
        this.manager.addLog(room, `${this.name(room, round.actorId ?? '')} deixou o tempo esgotar.`);
        this.afterSpecial(room, now);
        break;
      case 'desfecho':
        this.afterSpecial(room, now);
        break;
      default:
        this.endTurn(room);
    }
  }

  /** Passa a vez ao próximo jogador ligado e abre uma rodada nova. */
  endTurn(room: Room): void {
    this.requireRound(room);
    room.turnsPlayed++;
    const finishLine = room.players.some((p) => p.position >= BOARD.length - 1);
    if (finishLine && room.turnsPlayed % room.players.length === 0) {
      room.phase = 'finished';
      room.round = null;
      this.manager.addLog(room, 'Fim de jogo!');
      return;
    }
    let next = this.manager.nextTurn(room);
    for (let i = 0; i < room.players.length && !next.connected; i++) next = this.manager.nextTurn(room);
    room.round = newRound();
    this.manager.addLog(room, `É a vez de ${next.nickname}.`);
  }

  // --- Casas especiais ---

  /** Desafio: o apostador escolhe um adversário, que responde a uma pergunta sorteada. */
  chooseChallenge(room: Room, player: Player, targetId: unknown, now = Date.now()): void {
    const round = this.specialRound(room, player, 'desafio');
    const target = room.players.find((p) => p.id === targetId && p.id !== player.id);
    if (!target) throw new GameError('Escolha um adversário.');
    if (!target.connected) throw new GameError('Esse jogador está ausente.');
    if (round.blocked === target.id) throw new GameError('Não pode desafiar o mesmo jogador duas vezes seguidas.');
    room.lastChallenged[player.id] = target.id;
    round.challenge = { challengerId: player.id, targetId: target.id };
    round.question = this.drawQuestion(room);
    round.answers = {};
    round.phase = 'desafio';
    round.deadline = now + ANSWER_TIME_MS;
    this.manager.addLog(room, `${player.nickname} desafiou ${target.nickname}!`);
  }

  resolveChallenge(room: Room, now = Date.now()): void {
    const round = this.activeRound(room, 'desafio');
    const { challengerId, targetId } = round.challenge!;
    const challenger = this.player(room, challengerId);
    const target = this.player(room, targetId);
    const question = round.question!;
    const answer = round.answers[targetId] ?? null;
    const correct = answer === question.correctIndex;
    const gains = correct
      ? { [challengerId]: CHALLENGE_LOSS, [targetId]: CHALLENGE_DEFENDED }
      : { [challengerId]: CHALLENGE_WIN, [targetId]: 0 };
    this.manager.moveTo(challenger, challenger.position + gains[challengerId]);
    this.manager.moveTo(target, target.position + gains[targetId]);
    this.manager.addLog(
      room,
      correct
        ? `${target.nickname} acertou o desafio! Avança ${CHALLENGE_DEFENDED} casas e ${challenger.nickname} recua 1.`
        : `${target.nickname} ${answer === null ? 'não respondeu' : 'errou'} o desafio. ${challenger.nickname} avança ${CHALLENGE_WIN} casas.`
    );
    round.outcome = { correctIndex: question.correctIndex, answer, correct, gains };
    round.phase = 'desfecho';
    round.deadline = now + REVEAL_TIME_MS;
  }

  /** Reserva: guarda uma das duas cartas sorteadas (ou nenhuma). Com a mão cheia, é preciso descartar uma. */
  chooseReserve(room: Room, player: Player, pick: unknown, discard?: unknown): void {
    const round = this.specialRound(room, player, 'reserva');
    const hand = this.hand(room, player);
    if (pick === null || pick === undefined) {
      this.manager.addLog(room, `${player.nickname} não guardou nenhuma carta.`);
      return this.afterSpecial(room);
    }
    if (pick !== 0 && pick !== 1) throw new GameError('Carta inválida.');
    if (hand.length >= MAX_RESERVE) {
      if (discard !== 0 && discard !== 1) throw new GameError('Sua mão está cheia: escolha qual carta descartar.');
      hand.splice(discard, 1);
    }
    hand.push(round.offer[pick]);
    this.manager.addLog(room, `${player.nickname} guardou uma carta de reserva.`);
    this.afterSpecial(room);
  }

  /** Previsão: aponta um adversário que vai errar a próxima pergunta (ou passa). */
  choosePrediction(room: Room, player: Player, targetId: unknown): void {
    this.specialRound(room, player, 'previsao');
    if (targetId === null || targetId === undefined) {
      this.manager.addLog(room, `${player.nickname} não fez previsão.`);
      return this.afterSpecial(room);
    }
    const target = room.players.find((p) => p.id === targetId && p.id !== player.id);
    if (!target) throw new GameError('Escolha um adversário.');
    room.predictions[player.id] = target.id;
    this.manager.addLog(room, `${player.nickname} previu que ${target.nickname} vai errar a próxima pergunta.`);
    this.afterSpecial(room);
  }

  /** Cartas privadas do jogador e, se for o caso, as cartas oferecidas na casa de reserva. */
  privateView(room: Room, player: Player) {
    const round = room.round;
    const offering =
      room.phase === 'playing' &&
      round?.phase === 'especial' &&
      round.special === 'reserva' &&
      round.actorId === player.id;
    return {
      hand: this.hand(room, player).map(toPublicQuestion),
      offer: offering ? round.offer.map(toPublicQuestion) : []
    };
  }

  // --- Internos ---

  private afterReveal(room: Room, now: number): void {
    this.nextSpecial(room, room.round?.pending ?? [], now);
  }

  private afterSpecial(room: Room, now = Date.now()): void {
    this.nextSpecial(room, room.round?.pending ?? [], now);
  }

  /** Abre a próxima casa especial da fila (a primeira válida) ou passa a vez. */
  private nextSpecial(room: Room, queue: Round['pending'], now: number): void {
    const rest = [...queue];
    while (rest.length) {
      const { id, kind } = rest.shift()!;
      const actor = room.players.find((p) => p.id === id);
      if (!actor?.connected) continue;

      const round = newRound();
      round.phase = 'especial';
      round.special = kind;
      round.actorId = actor.id;
      round.pending = rest;
      round.deadline = now + SPECIAL_TIME_MS;
      if (kind === 'desafio') {
        round.blocked = room.lastChallenged[actor.id] ?? null;
        const eligible = room.players.filter((p) => p.id !== actor.id && p.connected && p.id !== round.blocked);
        if (!eligible.length) {
          this.manager.addLog(room, `${actor.nickname} caiu numa casa de desafio, mas não há quem desafiar.`);
          continue;
        }
      }
      if (kind === 'reserva') round.offer = [this.drawQuestion(room), this.drawQuestion(room)];
      room.round = round;
      this.manager.addLog(room, `${actor.nickname} caiu numa casa de ${SPECIAL_LABEL[kind]}!`);
      return;
    }
    this.endTurn(room);
  }

  /** Menor = chegou primeiro: quem respondeu antes, depois o apostador, depois os restantes. */
  private arrivalRank(player: Player, bettor: Player, answeredOrder: string[]): number {
    const i = answeredOrder.indexOf(player.id);
    if (i >= 0) return i;
    return player.id === bettor.id ? answeredOrder.length : answeredOrder.length + 1;
  }

  private squareKind(room: Room, player: Player): SpecialKind | null {
    const square = BOARD[player.position];
    return square === 'desafio' || square === 'reserva' || square === 'previsao' ? square : null;
  }

  /** Resolve as previsões pendentes sobre esta pergunta e acumula os ganhos/perdas em `gains`. */
  private resolvePredictions(
    room: Room,
    answers: Record<string, number | null>,
    correctIndex: number,
    gains: Record<string, number>
  ): PredictionResult[] {
    const results: PredictionResult[] = [];
    for (const [by, target] of Object.entries(room.predictions)) {
      if (!(target in answers) || !room.players.some((p) => p.id === by)) {
        results.push({ by, target, status: 'cancelada' });
      } else if (answers[target] !== correctIndex) {
        gains[by] = (gains[by] ?? 0) + PREDICTION_WIN;
        results.push({ by, target, status: 'acertou' });
      } else {
        gains[by] = (gains[by] ?? 0) + PREDICTION_LOSS;
        results.push({ by, target, status: 'errou' });
      }
    }
    room.predictions = {};
    return results;
  }

  private drawQuestion(room: Room): Question {
    room.deck ??= new QuestionDeck(this.questions);
    let question = room.deck.draw();
    if (!question) {
      room.deck = new QuestionDeck(this.questions);
      question = room.deck.draw()!;
    }
    return question;
  }

  private hand(room: Room, player: Player): Question[] {
    return (room.reserves[player.id] ??= []);
  }

  private specialRound(room: Room, player: Player, kind: SpecialKind): Round {
    const round = this.activeRound(room, 'especial');
    if (round.actorId !== player.id) throw new GameError('Não é a sua casa especial.');
    if (round.special !== kind) throw new GameError('Essa ação não está disponível agora.');
    return round;
  }

  private player(room: Room, id: string): Player {
    const player = room.players.find((p) => p.id === id);
    if (!player) throw new GameError('Jogador não encontrado.');
    return player;
  }

  private name(room: Room, id: string): string {
    return room.players.find((p) => p.id === id)?.nickname ?? '?';
  }

  private bettor(room: Room): Player {
    const bettor = room.players.find((p) => p.id === room.turnPlayerId);
    if (!bettor) throw new GameError('Sem jogador da vez.');
    return bettor;
  }

  private answerers(room: Room): Player[] {
    return room.players.filter((p) => p.id !== room.turnPlayerId);
  }

  private assertTurn(room: Room, player: Player): void {
    if (room.turnPlayerId !== player.id) throw new GameError('Não é a sua vez.');
  }

  private requireRound(room: Room): Round {
    if (room.phase !== 'playing' || !room.round) throw new GameError('Partida não iniciada.');
    return room.round;
  }

  private activeRound(room: Room, phase: RoundPhase): Round {
    const round = this.requireRound(room);
    if (round.phase !== phase) throw new GameError('Essa ação não está disponível agora.');
    return round;
  }
}
