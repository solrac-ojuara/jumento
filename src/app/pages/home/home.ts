import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { RoomService } from '../../core/room.service';
import { SessionService } from '../../core/session.service';

@Component({
  selector: 'app-home',
  imports: [FormsModule],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class Home {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly rooms = inject(RoomService);

  protected readonly nickname = signal(this.session.nickname());
  protected readonly roomCode = signal(
    (inject(ActivatedRoute).snapshot.queryParamMap.get('codigo') ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6)
  );
  protected readonly submitted = signal(false);
  protected readonly busy = signal(false);
  protected readonly joinTried = signal(false);
  protected readonly serverError = signal('');

  protected readonly nicknameValid = computed(() => {
    const length = this.nickname().trim().length;
    return length >= 2 && length <= 16;
  });
  protected readonly codeValid = computed(() => /^[A-Z0-9]{4,6}$/.test(this.roomCode()));

  protected readonly steps = [
    'Escolha um nickname e crie uma sala (ou entre com um código).',
    'Convide amigos: a partida começa com 3 a 6 jogadores.',
    'Na sua vez, veja a pergunta e aposte em quantos adversários vão acertar.',
    'Os outros respondem em segredo. Quem acerta avança e a aposta certa rende bónus.',
    'Seja o primeiro a chegar à casa 40!'
  ];

  protected onCodeInput(value: string): void {
    this.roomCode.set(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
  }

  protected async createRoom(): Promise<void> {
    this.submitted.set(true);
    if (!this.nicknameValid()) return;
    await this.enter(async (nickname) => {
      await this.rooms.create(nickname);
    });
  }

  protected async joinRoom(): Promise<void> {
    this.submitted.set(true);
    this.joinTried.set(true);
    if (!this.nicknameValid() || !this.codeValid()) return;
    await this.enter((nickname) => this.rooms.join(this.roomCode(), nickname));
  }

  private async enter(action: (nickname: string) => Promise<void>): Promise<void> {
    if (this.busy()) return;
    const nickname = this.nickname().trim();
    this.session.nickname.set(nickname);
    this.busy.set(true);
    this.serverError.set('');
    try {
      await action(nickname);
      await this.router.navigate(['/sala', this.rooms.room()!.code]);
    } catch (error) {
      this.serverError.set(
        error instanceof Error ? error.message : 'Não foi possível ligar ao servidor.'
      );
    } finally {
      this.busy.set(false);
    }
  }
}
