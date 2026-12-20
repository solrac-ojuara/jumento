import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SessionService } from '../../core/session.service';

@Component({
  selector: 'app-lobby',
  imports: [RouterLink],
  template: `
    <main class="lobby">
      <h1>Sala {{ code }}</h1>
      <p>Olá, {{ session.nickname() || 'jogador' }}! A sala de espera será implementada em breve.</p>
      <a routerLink="/">Voltar ao início</a>
    </main>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
      background: #2b1a0e;
      color: #fff;
    }
    .lobby {
      max-width: 600px;
      margin: 0 auto;
      padding: 3rem 1rem;
      text-align: center;
    }
    a {
      color: #e0a96d;
    }
  `
})
export class Lobby {
  protected readonly session = inject(SessionService);
  protected readonly code = inject(ActivatedRoute).snapshot.paramMap.get('codigo');
}
