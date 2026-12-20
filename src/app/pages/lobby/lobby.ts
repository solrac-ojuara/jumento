import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { RoomService } from '../../core/room.service';
import { MAX_PLAYERS, MIN_PLAYERS } from '../../core/room.models';
import { Partida } from './partida';
import { Final } from './final';

@Component({
  selector: 'app-lobby',
  imports: [Partida, Final],
  templateUrl: './lobby.html',
  styleUrl: './lobby.scss'
})
export class Lobby implements OnInit {
  private readonly router = inject(Router);
  private readonly code = (inject(ActivatedRoute).snapshot.paramMap.get('codigo') ?? '').toUpperCase();
  protected readonly rooms = inject(RoomService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly copied = signal(false);
  protected readonly minPlayers = MIN_PLAYERS;
  protected readonly maxPlayers = MAX_PLAYERS;
  protected readonly slots = computed(() =>
    Array.from({ length: Math.max(0, MAX_PLAYERS - (this.rooms.room()?.players.length ?? 0)) })
  );

  protected readonly missing = computed(() => {
    const room = this.rooms.room();
    if (!room) return '';
    if (room.players.length < MIN_PLAYERS) {
      return `Faltam ${MIN_PLAYERS - room.players.length} jogador(es) para começar.`;
    }
    if (room.players.some((p) => p.id !== room.hostId && !p.ready)) {
      return 'À espera de todos ficarem prontos.';
    }
    return '';
  });

  async ngOnInit(): Promise<void> {
    await this.connect();
  }

  protected async connect(): Promise<void> {
    this.error.set('');
    this.loading.set(true);
    try {
      if (!(await this.rooms.resume(this.code))) {
        await this.router.navigate(['/'], { queryParams: { codigo: this.code } });
        return;
      }
      this.loading.set(false);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Falha na ligação.');
    }
  }

  protected async toggleReady(): Promise<void> {
    await this.run(() => this.rooms.setReady(!this.rooms.me()?.ready));
  }

  protected start(): Promise<void> {
    return this.run(() => this.rooms.start());
  }

  protected async leave(): Promise<void> {
    await this.run(() => this.rooms.leave());
    await this.router.navigate(['/']);
  }

  protected async copyLink(): Promise<void> {
    const link = `${location.origin}/?codigo=${this.code}`;
    try {
      await navigator.clipboard.writeText(link);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.error.set(`Copie o código manualmente: ${this.code}`);
    }
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.error.set('');
    try {
      await action();
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Ocorreu um erro.');
    }
  }
}
