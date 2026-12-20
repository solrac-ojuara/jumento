import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RoomService } from '../../core/room.service';
import type { Bet } from '../../core/room.models';
import { CartaPergunta } from '../../shared/carta-pergunta';
import { PIN_COLORS, Tabuleiro } from './tabuleiro';

const BETS: { id: Bet; titulo: string; texto: string; premio: number }[] = [
  { id: 'verde', titulo: 'Verde', texto: 'Todos vão acertar', premio: 4 },
  { id: 'amarela', titulo: 'Amarela', texto: 'Alguns vão acertar', premio: 2 },
  { id: 'vermelha', titulo: 'Vermelha', texto: 'Ninguém vai acertar', premio: 6 }
];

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
    return round?.result && round.question ? round.question.options[round.result.correctIndex] : '';
  });

  constructor() {
    const timer = setInterval(() => this.tick.set(Date.now()), 250);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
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

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Não foi possível concluir a ação.');
    } finally {
      this.busy.set(false);
    }
  }
}
