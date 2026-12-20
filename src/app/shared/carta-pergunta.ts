import { Component, input } from '@angular/core';

/** Carta baseada em public/img/carta-pergunta.svg: título no topo, pergunta no meio e resposta embaixo. */
@Component({
  selector: 'app-carta-pergunta',
  template: `
    <div class="carta">
      <h2 class="titulo">{{ titulo() }}</h2>
      <p class="pergunta">{{ pergunta() }}</p>
      <p class="resposta" [class.oculta]="!resposta()">{{ resposta() || '?' }}</p>
    </div>
  `,
  styleUrl: './carta-pergunta.scss'
})
export class CartaPergunta {
  readonly titulo = input('PERGUNTA');
  readonly pergunta = input.required<string>();
  /** Vazio mantém a resposta escondida (mostra "?"). */
  readonly resposta = input('');
}
