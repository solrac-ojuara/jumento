# Plano de desenvolvimento — Jogo do Jumento

> Nome oficial: **Jogo do Jumento** (o título "Mestres da Aposta" na especificação está obsoleto).
> Identidade visual: apenas **castanho** (cor do jumento) e **branco**.

Referência de regras: [ESPECIFICACAO.md](./ESPECIFICACAO.md).

## Stack

- **Frontend:** Angular 20 (standalone, zoneless, signals, SCSS) — já existente em `src/`.
- **Backend multiplayer:** Node.js + Express + Socket.IO (servidor autoritativo: turnos, apostas, respostas, timers).
- **Persistência:** SQLite (perguntas, configurações, estatísticas, estado das salas).
- **Código partilhado:** pacote `shared/` com tipos e regras puras (posições, recompensas), testáveis.

## Estrutura prevista

```
src/app/
  core/        serviços (socket, sessão, som), modelos
  pages/       home, lobby, game, victory, how-to-play, admin
  shared/      componentes reutilizáveis (botão, avatar, modal)
server/        API + Socket.IO + game engine + banco de perguntas
docs/          especificação e plano
```

## Fases

1. **Página inicial** (em curso): logótipo/mascote, ideia do jogo, "Como jogar", nickname, criar sala / entrar com código. Nickname guardado em `localStorage`.
2. **Servidor e salas:** criar/entrar por código, 3–6 jogadores, anfitrião, reconexão.
3. **Sala de espera:** lista de jogadores, avatares, prontos, iniciar partida.
4. **Tabuleiro:** 40 casas (25 normais, 6 desafio, 4 reserva, 5 previsão), peões animados.
5. **Perguntas:** banco de ≥200 perguntas, sorteio sem repetição, timer de 30s no servidor.
6. **Ciclo de turno:** aposta → respostas ocultas → revelação → movimento → casa especial.
7. **Casas especiais:** desafio direto, cartas de reserva, previsão.
8. **Vitória:** fim de rodada, desempate, ecrã final com estatísticas.
9. **Admin:** CRUD de perguntas, import CSV, balanceamento configurável.
10. **Estatísticas, animações e sons.**

## Fase 1 — Página inicial (detalhe)

Inspirada no layout do Codenames Online: fundo escuro, dois painéis em cartão.

- **Painel esquerdo — "A ideia":** título, mascote (jumento), resumo dos 3 pilares (conhecimento, estratégia, competição) e as 3 apostas (🟢 +4, 🟡 +2, 🔴 +6).
- **Painel direito — "Jogar online":** "Como jogar" (passos), campo de nickname (obrigatório, 2–16 caracteres), botão **Criar sala**, campo de código + **Entrar numa sala**.
- Responsivo (telemóvel: painéis empilhados) e acessível (labels, foco, contraste).
- A criação/entrada de sala só navega para `/sala/:codigo` por enquanto (lobby vem na fase 2/3).
