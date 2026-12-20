import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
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

  protected readonly nickname = signal(this.session.nickname());
  protected readonly roomCode = signal('');
  protected readonly submitted = signal(false);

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

  protected createRoom(): void {
    this.submitted.set(true);
    if (!this.nicknameValid()) return;
    this.session.nickname.set(this.nickname().trim());
    // Provisório: o servidor passará a gerar o código na fase 2.
    const code = Array.from({ length: 5 }, () =>
      'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'.charAt(Math.floor(Math.random() * 32))
    ).join('');
    this.router.navigate(['/sala', code]);
  }

  protected joinRoom(): void {
    this.submitted.set(true);
    if (!this.nicknameValid() || !this.codeValid()) return;
    this.session.nickname.set(this.nickname().trim());
    this.router.navigate(['/sala', this.roomCode()]);
  }
}
