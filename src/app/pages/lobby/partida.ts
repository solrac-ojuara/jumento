import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { RoomService } from '../../core/room.service';
import type { Bet } from '../../core/room.models';
import { CartaPergunta } from '../../shared/carta-pergunta';
import { PIN_COLORS, Tabuleiro } from './tabuleiro';

const BETS: { id: Bet; titulo: string; texto: string; premio: number }[] = [
  { id: 'verde', titulo: 'Verde', texto: 'Todos vão acertar', premio: 3 },
  { id: 'amarela', titulo: 'Amarela', texto: 'Alguns vão acertar', premio: 2 },
  { id: 'vermelha', titulo: 'Vermelha', texto: 'Ninguém vai acertar', premio: 4 }
];

const SPECIAL_TITLES = { desafio: 'Casa de desafio', reserva: 'Casa de reserva', previsao: 'Casa de previsão' } as const;

@Component({
  selector: 'app-partida',
  imports: [Tabuleiro, CartaPergunta],
  templateUrl: './partida.html',
  styleUrl: './partida.scss'
})
export class Partida {
  protected readonly rooms = inject(RoomService);
  protected readonly colors = PIN_COLORS;
  protected readonly bets = BETS;
  protected readonly letters = ['A', 'B', 'C', 'D'];

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private readonly choice = signal<{ question: string; index: number } | null>(null);
  private readonly tick = signal(Date.now());

  protected readonly room = computed(() => this.rooms.room()!);
  protected readonly round = computed(() => this.room().round);
  protected readonly turn = computed(() => this.room().players.find((p) => p.id === this.room().turnPlayerId) ?? null);
  /** Mais recentes primeiro. */
  protected readonly log = computed(() => [...this.room().log].reverse().slice(0, 12));
  protected readonly myTurn = computed(() => this.turn()?.id === this.rooms.playerId());
  /** Quem resolve a casa especial atual (não é necessariamente o jogador da vez). */
  protected readonly actor = computed(() => this.room().players.find((p) => p.id === this.round()?.actorId) ?? null);
  protected readonly amActor = computed(() => this.actor()?.id === this.rooms.playerId());
  protected readonly answered = computed(() => this.round()?.answered.includes(this.rooms.playerId() ?? '') ?? false);
  protected readonly selected = computed(() => {
    const choice = this.choice();
    return choice && choice.question === this.round()?.question?.id ? choice.index : null;
  });
  protected readonly secondsLeft = computed(() => {
    this.tick();
    const deadline = this.round()?.deadline;
    return deadline ? Math.max(0, Math.ceil((deadline - this.rooms.serverNow()) / 1000)) : 0;
  });
  protected readonly answerers = computed(() => this.room().players.filter((p) => p.id !== this.room().turnPlayerId));
  protected readonly correctAnswer = computed(() => {
    const round = this.round();
    const correct = round?.result?.correctIndex ?? round?.outcome?.correctIndex;
    return correct !== undefined && round?.question ? round.question.options[correct] : '';
  });
  protected readonly hand = computed(() => this.rooms.privateState().hand);
  protected readonly offer = computed(() => this.rooms.privateState().offer);
  protected readonly specialTitle = computed(() => {
    const special = this.round()?.special;
    return special ? SPECIAL_TITLES[special] : '';
  });
  protected readonly opponents = computed(() => this.room().players.filter((p) => p.id !== this.rooms.playerId()));
  protected readonly amTarget = computed(() => this.round()?.challenge?.targetId === this.rooms.playerId());
  /** Cartas oferecidas na casa de reserva: a escolhida aguarda saber qual da mão descartar. */
  protected readonly pendingPick = signal<number | null>(null);

  constructor() {
    const timer = setInterval(() => this.tick.set(Date.now()), 250);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    // Som de acerto/erro para o jogador quando a rodada (ou o desafio) é revelada.
    let lastKey = '';
    effect(() => {
      const round = this.round();
      const me = this.rooms.playerId();
      if (!round || !me) return;
      let won: boolean | null = null;
      if (round.result) {
        won = this.myTurn() ? round.result.betWon : round.result.answers[me] === round.result.correctIndex;
      } else if (round.outcome && round.challenge) {
        const { challengerId, targetId } = round.challenge;
        if (me === targetId) won = round.outcome.correct;
        else if (me === challengerId) won = !round.outcome.correct;
      }
      const key = `${round.question?.id}:${round.phase}`;
      if (won === null || key === lastKey) return;
      lastKey = key;
      this.play(won ? 'acerto' : 'erro');
    });
  }

  private play(sound: 'acerto' | 'erro'): void {
    if (typeof Audio === 'undefined') return;
    new Audio(`/sons/${sound}.mp3`).play().catch(() => undefined);
  }

  protected name(id: string): string {
    return this.room().players.find((p) => p.id === id)?.nickname ?? '?';
  }

  protected color(id: string): string {
    const avatar = this.room().players.find((p) => p.id === id)?.avatar ?? 0;
    return this.colors[avatar % this.colors.length];
  }

  protected select(index: number): void {
    const question = this.round()?.question;
    if (question && !this.answered()) this.choice.set({ question: question.id, index });
  }

  protected draw(): Promise<void> {
    return this.run(() => this.rooms.draw());
  }

  protected placeBet(bet: Bet): Promise<void> {
    return this.run(() => this.rooms.bet(bet));
  }

  protected confirmAnswer(): Promise<void> {
    const index = this.selected();
    return index === null ? Promise.resolve() : this.run(() => this.rooms.answer(index));
  }

  protected useReserve(index: number): Promise<void> {
    return this.run(() => this.rooms.useReserve(index));
  }

  protected challenge(targetId: string): Promise<void> {
    return this.run(() => this.rooms.challenge(targetId));
  }

  protected predict(targetId: string | null): Promise<void> {
    return this.run(() => this.rooms.predict(targetId));
  }

  /** Guarda a carta oferecida; com a mão cheia pede antes qual carta guardada descartar. */
  protected keep(pick: number | null): Promise<void> {
    if (pick !== null && this.hand().length >= 2 && this.pendingPick() === null) {
      this.pendingPick.set(pick);
      return Promise.resolve();
    }
    return this.run(() => this.rooms.keepReserve(pick, undefined));
  }

  protected discard(handIndex: number): Promise<void> {
    const pick = this.pendingPick();
    return pick === null ? Promise.resolve() : this.run(() => this.rooms.keepReserve(pick, handIndex));
  }

  protected inDuel(id: string): boolean {
    const challenge = this.round()?.challenge;
    return !!challenge && (challenge.challengerId === id || challenge.targetId === id);
  }

  protected gain(value: number | undefined): string {
    return !value ? '—' : value > 0 ? `+${value}` : `−${Math.abs(value)}`;
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
      this.pendingPick.set(null);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Não foi possível concluir a ação.');
    } finally {
      this.busy.set(false);
    }
  }
}
