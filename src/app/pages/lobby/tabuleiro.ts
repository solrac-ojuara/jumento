import { Component, DestroyRef, ElementRef, PLATFORM_ID, computed, inject, input, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { PublicPlayer, SquareType } from '../../core/room.models';

/** Cores dos pinos, indexadas pelo avatar do jogador. */
export const PIN_COLORS = ['#ffffff', '#1d1d1d', '#f2c230', '#2ea44f', '#ff7a1a', '#e8559a'];

const SQUARE_LABEL: Record<SquareType, string> = {
  normal: 'Casa normal',
  desafio: 'Desafio',
  reserva: 'Reserva',
  previsao: 'Previsão'
};
const SQUARE_ICON: Record<SquareType, string> = { normal: '', desafio: '⚔', reserva: '❖', previsao: '?' };

// Posição de cada pino dentro da casa quando vários jogadores a partilham (fração da casa).
const SLOTS: [number, number][] = [
  [0.28, 0.3], [0.72, 0.3], [0.28, 0.72], [0.72, 0.72], [0.5, 0.5], [0.5, 0.15]
];

interface Cell {
  index: number;
  type: SquareType;
  col: number;
  row: number;
  icon: string;
  label: string;
}

const LAYOUTS: [number, number][] = [[14, 3], [11, 4], [9, 5], [7, 6], [6, 7], [5, 9]];
const DEFAULT_SIZE = { w: 800, h: 600 };

@Component({
  selector: 'app-tabuleiro',
  templateUrl: './tabuleiro.html',
  styleUrl: './tabuleiro.scss'
})
export class Tabuleiro {
  readonly board = input.required<SquareType[]>();
  readonly players = input.required<PublicPlayer[]>();
  readonly turnPlayerId = input<string | null>(null);

  protected readonly colors = PIN_COLORS;
  private readonly size = signal(DEFAULT_SIZE);

  /** Percurso em serpentina; a grade (ex.: 9×5) é a que dá casas maiores no espaço disponível. */
  private readonly layout = computed(() => {
    const { w, h } = this.size();
    const cells = this.board().length;
    const fit = ([c, r]: [number, number]) => (c * r >= cells ? Math.min(w / c, h / r) : 0);
    return LAYOUTS.reduce((best, l) => (fit(l) > fit(best) ? l : best));
  });
  protected readonly cols = computed(() => this.layout()[0]);
  protected readonly rows = computed(() => this.layout()[1]);
  protected readonly boardSize = computed(() => {
    const { w, h } = this.size();
    const cell = Math.floor(Math.min(w / this.cols(), h / this.rows()));
    return { w: cell * this.cols(), h: cell * this.rows() };
  });

  protected readonly cells = computed<Cell[]>(() =>
    this.board().map((type, index) => ({ index, type, ...this.place(index), icon: SQUARE_ICON[type], label: SQUARE_LABEL[type] }))
  );

  protected readonly pins = computed(() => {
    const seen = new Map<number, number>();
    return this.players().map((player) => {
      const slot = seen.get(player.position) ?? 0;
      seen.set(player.position, slot + 1);
      const { col, row } = this.place(player.position);
      const [dx, dy] = SLOTS[slot % SLOTS.length];
      return {
        player,
        left: ((col - 1 + dx) / this.cols()) * 100,
        top: ((row - 1 + dy) / this.rows()) * 100
      };
    });
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      const observer = new ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect;
        if (width && height) this.size.set({ w: width, h: height });
      });
      observer.observe(host);
      inject(DestroyRef).onDestroy(() => observer.disconnect());
    }
  }
  /** Coluna e linha (base 1) da casa; a largada fica em baixo à esquerda e o percurso serpenteia para cima. */
  private place(index: number): { col: number; row: number } {
    const cols = this.cols();
    const r = Math.floor(index / cols);
    const c = r % 2 === 0 ? index % cols : cols - 1 - (index % cols);
    return { col: c + 1, row: this.rows() - r };
  }
}
