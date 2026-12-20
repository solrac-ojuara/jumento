import { Component, computed, inject, signal } from '@angular/core';
import { RoomService } from '../../core/room.service';
import { PIN_COLORS, Tabuleiro } from './tabuleiro';

@Component({
  selector: 'app-partida',
  imports: [Tabuleiro],
  templateUrl: './partida.html',
  styleUrl: './partida.scss'
})
export class Partida {
  protected readonly rooms = inject(RoomService);
  protected readonly colors = PIN_COLORS;
  protected readonly debug = signal(false);

  protected readonly room = computed(() => this.rooms.room()!);
  protected readonly turn = computed(() => this.room().players.find((p) => p.id === this.room().turnPlayerId) ?? null);
  /** Mais recentes primeiro. */
  protected readonly log = computed(() => [...this.room().log].reverse().slice(0, 12));
  protected readonly myTurn = computed(() => this.turn()?.id === this.rooms.playerId());

  protected async play(): Promise<void> {
    try {
      await this.rooms.debugPlay();
      this.debug.set(true);
    } catch {
      this.debug.set(false);
    }
  }
}
