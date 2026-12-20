# Plano de desenvolvimento — Jogo do Jumento

> Nome oficial: **Jogo do Jumento** (o título "Mestres da Aposta" na especificação está obsoleto).
> Identidade visual: apenas **castanho** (cor do jumento) e **branco**.

Referência de regras: [ESPECIFICACAO.md](./ESPECIFICACAO.md).

## Stack

- **Frontend:** Angular 20 (standalone, zoneless, signals, SCSS) — já existente em `src/`.
- **Backend multiplayer:** Node.js + Socket.IO em `server/` (TypeScript executado diretamente pelo Node 24), servidor autoritativo: turnos, apostas, respostas, timers.
- **Persistência:** salas/partidas **em memória**; perguntas em **JSON** (`server/data/questions/*.json`, um ficheiro por categoria). Sem servidor de base de dados.
- **Executar:** `npm run server` (porta 3000) e `npm start` (Angular com proxy `/socket.io`). Testes do servidor: `npm run test:server`.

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

1. **Página inicial** ✅
2. **Servidor e salas** ✅ criar/entrar por código, 3–6 jogadores, anfitrião, reconexão (token por separador), prune de ausentes.
3. **Sala de espera** ✅ lista de jogadores, avatares, prontos, iniciar partida (anfitrião, ≥3 e todos prontos).
4. **Tabuleiro:** ✅ 40 casas (25 normais, 6 desafio, 4 reserva, 5 previsão) em serpentina, grade adaptada ao espaço; pinos de uma cor animados; barra lateral com jogador da vez, posições e acontecimentos públicos (ex.: quem desafiou quem). Estado em `server/board.ts` e `RoomManager`; `GAME_DEBUG=1 npm run server` ativa o botão "Simular jogada (dev)" até existir o ciclo de turno real.
5. **Perguntas:** ✅ banco com 216 perguntas (8 categorias × 3 dificuldades × 9), uma pasta `server/data/questions/`; fácil = quase todos sabem, médio = ~metade acerta, difícil = exige raciocínio/conhecimento específico; resposta correta distribuída pelas 4 posições; testes de cobertura. Falta timer de 30s no servidor.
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
