import { GameError, type Player, type Room, type RoomManager } from './rooms.ts';
import { QuestionDeck, type Question } from './questions.ts';
import { BET_REWARD, CORRECT_ANSWER_REWARD, newRound, type Bet } from './round.ts';

export const ANSWER_TIME_MS = 30_000;
export const REVEAL_TIME_MS = 10_000;

const BET_LABEL: Record<Bet, string> = { verde: 'verde', amarela: 'amarela', vermelha: 'vermelha' };

/** Ciclo de uma rodada: comprar pergunta → apostar → responder → revelar → próxima vez. */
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
    room.deck ??= new QuestionDeck(this.questions);
    let question = room.deck.draw();
    if (!question) {
      room.deck = new QuestionDeck(this.questions);
      question = room.deck.draw()!;
    }
    round.question = question;
    round.phase = 'apostar';
    this.manager.addLog(room, `${player.nickname} puxou uma carta de ${question.category}.`);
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

  /** Verdadeiro se estamos a esperar respostas e já todos os jogadores ligados responderam. */
  canResolve(room: Room): boolean {
    const round = room.round;
    if (room.phase !== 'playing' || round?.phase !== 'responder') return false;
    return this.answerers(room).filter((p) => p.connected).every((p) => round.answers[p.id] !== undefined);
  }

  /** Devolve true quando todos os jogadores ligados já responderam e a rodada pode ser resolvida. */
  answer(room: Room, player: Player, index: unknown): boolean {
    const round = this.activeRound(room, 'responder');
    if (player.id === room.turnPlayerId) throw new GameError('O apostador não responde à pergunta.');
    if (round.answers[player.id] !== undefined) throw new GameError('Você já respondeu.');
    if (!Number.isInteger(index) || (index as number) < 0 || (index as number) > 3) {
      throw new GameError('Resposta inválida.');
    }
    round.answers[player.id] = index as number;
    return this.answerers(room).filter((p) => p.connected).every((p) => round.answers[p.id] !== undefined);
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

    for (const p of room.players) {
      if (gains[p.id]) this.manager.moveTo(p, p.position + gains[p.id]);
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
        ? `${bettor.nickname} apostou ${BET_LABEL[bet]} e acertou! Avança ${BET_REWARD[bet]} casas.`
        : `${bettor.nickname} apostou ${BET_LABEL[bet]} e errou. Não avança.`
    );

    round.result = { correctIndex: question.correctIndex, answers, bet, betWon, gains };
    round.phase = 'revelar';
    round.deadline = now + REVEAL_TIME_MS;
  }

  /** Termina a rodada e passa a vez ao próximo jogador ligado. */
  advance(room: Room): void {
    if (room.phase !== 'playing' || !room.round) throw new GameError('Partida não iniciada.');
    let next = this.manager.nextTurn(room);
    for (let i = 0; i < room.players.length && !next.connected; i++) next = this.manager.nextTurn(room);
    room.round = newRound();
    this.manager.addLog(room, `É a vez de ${next.nickname}.`);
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

  private activeRound(room: Room, phase: NonNullable<Room['round']>['phase']) {
    if (room.phase !== 'playing' || !room.round) throw new GameError('Partida não iniciada.');
    if (room.round.phase !== phase) throw new GameError('Essa ação não está disponível agora.');
    return room.round;
  }
}
