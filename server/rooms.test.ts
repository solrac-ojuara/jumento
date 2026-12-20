import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOARD } from './board.ts';
import { GameError, RoomManager } from './rooms.ts';
import { Game } from './game.ts';
import { CATEGORIES, DIFFICULTIES, QuestionDeck, loadQuestions, toPublicQuestion, validateQuestions } from './questions.ts';

function lobbyWith(manager: RoomManager, count: number) {
  const { room, player: host } = manager.create('Anfitriao', 's0');
  const others = Array.from({ length: count - 1 }, (_, i) => manager.join(room.code, `Jogador${i}`, `s${i + 1}`).player);
  return { room, host, others };
}

test('questions.json é válido e não vaza a resposta ao público', () => {
  const questions = loadQuestions();
  assert.ok(questions.length > 0);
  const publicQuestion = toPublicQuestion(questions[0]);
  assert.equal('correctIndex' in publicQuestion, false);
  assert.equal('explanation' in publicQuestion, false);
});

test('validateQuestions rejeita alternativas repetidas e índice inválido', () => {
  const errors = validateQuestions([
    { id: 'x', category: 'geral', difficulty: 'facil', text: 'a?', options: ['a', 'a', 'b', 'c'], correctIndex: 4 }
  ]);
  assert.equal(errors.length, 2);
});

test('QuestionDeck não repete perguntas', () => {
  const questions = loadQuestions();
  const deck = new QuestionDeck(questions);
  const seen = new Set<string>();
  for (let q = deck.draw(); q; q = deck.draw()) {
    assert.equal(seen.has(q.id), false);
    seen.add(q.id);
  }
  assert.equal(seen.size, questions.length);
});

test('criar e entrar na sala atribui avatares distintos e impede nicknames repetidos', () => {
  const manager = new RoomManager();
  const { room } = lobbyWith(manager, 3);
  assert.equal(new Set(room.players.map((p) => p.avatar)).size, 3);
  assert.throws(() => manager.join(room.code.toLowerCase(), 'jogador0', 'sx'), GameError);
});

test('limite de 6 jogadores', () => {
  const manager = new RoomManager();
  const { room } = lobbyWith(manager, 6);
  assert.throws(() => manager.join(room.code, 'Extra', 'sx'), /cheia/);
});

test('iniciar exige anfitrião, 3 jogadores e todos prontos', () => {
  const manager = new RoomManager();
  const { room, host, others } = lobbyWith(manager, 3);
  assert.throws(() => manager.start(room, others[0]), /anfitrião/);
  assert.throws(() => manager.start(room, host), /prontos/);
  others.forEach((p) => manager.setReady(room, p, true));
  manager.start(room, host);
  assert.equal(room.phase, 'playing');
  assert.throws(() => manager.join(room.code, 'Tarde', 'sx'), /já começou/);

  const small = lobbyWith(new RoomManager(), 2);
  assert.throws(() => new RoomManager().start(small.room, small.host), GameError);
});

test('reconexão com token válido e rejeição de token inválido', () => {
  const manager = new RoomManager();
  const { room, others } = lobbyWith(manager, 3);
  manager.disconnect('s1');
  assert.equal(others[0].connected, false);
  assert.throws(() => manager.resume(room.code, 'errado', 'n1'), GameError);
  manager.resume(room.code, others[0].token, 'n1');
  assert.equal(others[0].connected, true);
});

test('anfitrião desligado passa a liderança e prune remove ausentes do lobby', () => {
  const manager = new RoomManager();
  const { room, host, others } = lobbyWith(manager, 3);
  manager.disconnect('s0');
  assert.equal(room.hostId, others[0].id);
  const changed = manager.prune(Date.now() + 60_000, 30_000, 600_000);
  assert.deepEqual(changed, [room]);
  assert.equal(room.players.some((p) => p.id === host.id), false);
});

test('toPublic não expõe tokens', () => {
  const manager = new RoomManager();
  const { room } = lobbyWith(manager, 3);
  assert.equal(JSON.stringify(manager.toPublic(room)).includes('token'), false);
});

test('banco de perguntas: tamanho e cobertura por categoria e dificuldade', () => {
  const questions = loadQuestions();
  assert.ok(questions.length >= 200, `apenas ${questions.length} perguntas`);
  for (const category of CATEGORIES) {
    for (const difficulty of DIFFICULTIES) {
      const n = questions.filter((q) => q.category === category && q.difficulty === difficulty).length;
      assert.ok(n >= 8, `${category}/${difficulty} tem só ${n}`);
    }
  }
});

test('banco de perguntas: sem enunciados repetidos e resposta bem distribuída', () => {
  const questions = loadQuestions();
  const texts = new Set(questions.map((q) => q.text.trim().toLowerCase()));
  assert.equal(texts.size, questions.length);
  for (let i = 0; i < 4; i++) {
    const share = questions.filter((q) => q.correctIndex === i).length / questions.length;
    assert.ok(share > 0.15 && share < 0.35, `posição ${i} com ${Math.round(share * 100)}%`);
  }
});

test('tabuleiro: 40 casas com a distribuição prevista', () => {
  assert.equal(BOARD.length, 41);
  const count = (t: string) => BOARD.slice(1).filter((s) => s === t).length;
  assert.deepEqual([count('normal'), count('desafio'), count('reserva'), count('previsao')], [25, 6, 4, 5]);
});

test('partida iniciada: todos na largada, vez atribuída e histórico público', () => {
  const manager = new RoomManager();
  const { room, host } = lobbyWith(manager, 3);
  for (const p of room.players) if (p.id !== host.id) manager.setReady(room, p, true);
  manager.start(room, host);
  assert.ok(room.players.every((p) => p.position === 0));
  assert.ok(room.players.some((p) => p.id === room.turnPlayerId));
  const first = room.turnPlayerId;
  const next = manager.nextTurn(room);
  assert.notEqual(next.id, first);
  manager.moveTo(next, 99);
  assert.equal(next.position, 40);
  const pub = manager.toPublic(room);
  assert.equal(pub.log.length, 1);
  assert.equal(pub.board.length, 41);
  assert.equal(JSON.stringify(pub).includes('token'), false);
});

function startedGame(count = 3) {
  const manager = new RoomManager();
  const game = new Game(manager, loadQuestions());
  const { room, host } = lobbyWith(manager, count);
  for (const p of room.players) if (p.id !== host.id) manager.setReady(room, p, true);
  manager.start(room, host);
  const bettor = room.players.find((p) => p.id === room.turnPlayerId)!;
  const others = room.players.filter((p) => p.id !== bettor.id);
  return { manager, game, room, bettor, others };
}

test('rodada: só o jogador da vez compra e aposta; a resposta fica escondida até à revelação', () => {
  const { manager, game, room, bettor, others } = startedGame();
  assert.throws(() => game.draw(room, others[0]), GameError);
  game.draw(room, bettor);
  assert.equal(room.round!.phase, 'apostar');
  assert.throws(() => game.placeBet(room, bettor, 'azul'), GameError);
  game.placeBet(room, bettor, 'verde');
  const pub = manager.toPublic(room);
  assert.equal(pub.round!.phase, 'responder');
  assert.equal(JSON.stringify(pub.round).includes('correctIndex'), false);
  assert.throws(() => game.answer(room, bettor, 0), GameError);
});

test('rodada: aposta verde acertada move apostador (+3) e quem acertou (+2)', () => {
  const { game, room, bettor, others } = startedGame();
  game.draw(room, bettor);
  game.placeBet(room, bettor, 'verde');
  const correct = room.round!.question!.correctIndex;
  game.answer(room, others[0], correct);
  assert.equal(room.round!.phase, 'responder');
  assert.throws(() => game.answer(room, others[0], correct), GameError);
  game.answer(room, others[1], correct);
  assert.equal(room.round!.phase, 'revelar');
  assert.equal(room.round!.result!.betWon, true);
  assert.equal(bettor.position, 3);
  assert.deepEqual(others.map((p) => p.position), [2, 2]);
});

test('rodada: sem resposta a tempo conta como erro; aposta vermelha ganha 4 e a vez passa', () => {
  const { game, room, bettor, others } = startedGame();
  game.draw(room, bettor);
  game.placeBet(room, bettor, 'vermelha');
  const wrong = (room.round!.question!.correctIndex + 1) % 4;
  game.answer(room, others[0], wrong);
  game.onDeadline(room);
  assert.equal(room.round!.result!.answers[others[1].id], null);
  assert.equal(bettor.position, 4);
  game.endTurn(room);
  assert.notEqual(room.turnPlayerId, bettor.id);
  assert.equal(room.round!.phase, 'comprar');
});

test('fim de jogo: termina ao fim da volta e o último colocado é destacado', () => {
  const { manager, game, room, bettor, others } = startedGame(3);
  bettor.position = 40;
  others[0].position = 10;
  others[1].position = 5;
  game.endTurn(room);
  assert.equal(room.phase, 'playing');
  game.endTurn(room);
  assert.equal(room.phase, 'playing');
  game.endTurn(room);
  assert.equal(room.phase, 'finished');
  const final = manager.toPublic(room).final!;
  assert.equal(final.ranking[0].id, bettor.id);
  assert.deepEqual(final.loserIds, [others[1].id]);
});

test('rodada: aposta amarela errada não avança o apostador', () => {
  const { game, room, bettor, others } = startedGame();
  game.draw(room, bettor);
  game.placeBet(room, bettor, 'amarela');
  const correct = room.round!.question!.correctIndex;
  for (const p of others) game.answer(room, p, correct);
  assert.equal(bettor.position, 0);
  assert.equal(room.round!.result!.betWon, false);
});

/** Joga uma rodada até à revelação com o apostador a chegar (com +3) à casa do tipo pedido. */
function revealedOn(kind: 'desafio' | 'reserva' | 'previsao') {
  const ctx = startedGame();
  playToReveal(ctx, kind);
  return ctx;
}

function playToReveal(ctx: ReturnType<typeof startedGame>, kind: 'desafio' | 'reserva' | 'previsao') {
  const { game, room, bettor, others } = ctx;
  game.draw(room, bettor);
  game.placeBet(room, bettor, 'verde');
  bettor.position = BOARD.indexOf(kind) - 3;
  for (const p of others) game.answer(room, p, room.round!.question!.correctIndex);
  game.onDeadline(room);
}

test('casas especiais: quem chega a uma casa especial ativa o efeito, por ordem de chegada', () => {
  const { game, room, bettor, others } = startedGame(3);
  game.draw(room, bettor);
  game.placeBet(room, bettor, 'verde');
  others[0].position = BOARD.indexOf('previsao') - 2;
  others[1].position = BOARD.indexOf('reserva') - 2;
  const correct = room.round!.question!.correctIndex;
  game.answer(room, others[1], correct);
  game.answer(room, others[0], correct);
  game.onDeadline(room);
  assert.equal(room.round!.special, 'reserva');
  assert.equal(room.round!.actorId, others[1].id);
  assert.throws(() => game.chooseReserve(room, bettor, null), GameError);
  game.chooseReserve(room, others[1], null);
  assert.equal(room.round!.special, 'previsao');
  assert.equal(room.round!.actorId, others[0].id);
  game.choosePrediction(room, others[0], null);
  assert.equal(room.round!.phase, 'comprar');
});

test('casa de desafio: desafiado errar dá +2 ao desafiante; acertar dá +3 ao desafiado e -1 ao desafiante', () => {
  const { game, room, bettor, others } = revealedOn('desafio');
  assert.equal(room.round!.phase, 'especial');
  assert.throws(() => game.chooseChallenge(room, others[0], others[1].id), GameError);
  game.chooseChallenge(room, bettor, others[0].id);
  assert.equal(room.round!.phase, 'desafio');
  assert.throws(() => game.answer(room, others[1], 0), GameError);
  const start = bettor.position;
  game.answer(room, others[0], (room.round!.question!.correctIndex + 1) % 4);
  assert.equal(room.round!.phase, 'desfecho');
  assert.equal(bettor.position, start + 2);

  const second = revealedOn('desafio');
  second.game.chooseChallenge(second.room, second.bettor, second.others[0].id);
  const before = [second.bettor.position, second.others[0].position];
  second.game.answer(second.room, second.others[0], second.room.round!.question!.correctIndex);
  assert.equal(second.bettor.position, before[0] - 1);
  assert.equal(second.others[0].position, before[1] + 3);
});

test('casa de desafio: não pode desafiar o mesmo jogador duas vezes seguidas e o tempo esgotado conta como erro', () => {
  const { game, room, bettor, others } = revealedOn('desafio');
  game.chooseChallenge(room, bettor, others[0].id);
  game.onDeadline(room);
  assert.equal(room.round!.outcome!.answer, null);
  game.onDeadline(room);
  assert.equal(room.round!.phase, 'comprar');

  // Outra vez a vez do mesmo jogador, de novo numa casa de desafio.
  room.turnPlayerId = bettor.id;
  game.draw(room, bettor);
  game.placeBet(room, bettor, 'verde');
  bettor.position = BOARD.indexOf('desafio') - 3;
  for (const p of others) p.position = 0;
  for (const p of others) game.answer(room, p, room.round!.question!.correctIndex);
  game.onDeadline(room);
  assert.equal(room.round!.blocked, others[0].id);
  assert.throws(() => game.chooseChallenge(room, bettor, others[0].id), GameError);
  game.chooseChallenge(room, bettor, others[1].id);
  assert.equal(room.round!.phase, 'desafio');
});

test('casa de reserva: guarda uma carta privada, limite de 2 e uso substitui a pergunta', () => {
  const { manager, game, room, bettor } = revealedOn('reserva');
  const offered = game.privateView(room, bettor).offer;
  assert.equal(offered.length, 2);
  assert.equal(JSON.stringify(game.privateView(room, bettor)).includes('correctIndex'), false);
  game.chooseReserve(room, bettor, 1);
  assert.equal(game.privateView(room, bettor).hand[0].id, offered[1].id);
  assert.equal(manager.toPublic(room).players.find((p) => p.id === bettor.id)!.reserveCount, 1);

  // Mão cheia: é preciso escolher qual carta descartar.
  room.reserves[bettor.id].push(room.reserves[bettor.id][0]);
  room.turnPlayerId = bettor.id;
  game.draw(room, bettor);
  const held = room.reserves[bettor.id][0];
  game.useReserve(room, bettor, 0);
  assert.equal(room.round!.question!.id, held.id);
  assert.equal(room.reserves[bettor.id].length, 1);
  assert.throws(() => game.useReserve(room, bettor, 0), GameError);
});

test('casa de reserva: com a mão cheia exige descartar uma carta', () => {
  const { game, room, bettor } = revealedOn('reserva');
  const [a, b] = room.round!.offer;
  room.reserves[bettor.id] = [a, b];
  assert.throws(() => game.chooseReserve(room, bettor, 0), GameError);
  game.chooseReserve(room, bettor, 0, 1);
  assert.equal(room.reserves[bettor.id].length, 2);
});

test('casa de previsão: previsão certa dá +2; sobre o apostador é cancelada', () => {
  const hit = revealedOn('previsao');
  hit.game.choosePrediction(hit.room, hit.bettor, hit.others[0].id);
  const [target, next] = hit.others;
  hit.room.turnPlayerId = next.id;
  hit.game.draw(hit.room, next);
  hit.game.placeBet(hit.room, next, 'vermelha');
  const wrong = (hit.room.round!.question!.correctIndex + 1) % 4;
  const before = hit.bettor.position;
  hit.game.answer(hit.room, hit.bettor, wrong);
  hit.game.answer(hit.room, target, wrong);
  assert.equal(hit.room.round!.result!.predictions[0].status, 'acertou');
  assert.equal(hit.bettor.position, before + 2);

  const skipped = revealedOn('previsao');
  skipped.game.choosePrediction(skipped.room, skipped.bettor, skipped.others[0].id);
  skipped.room.turnPlayerId = skipped.others[0].id;
  skipped.game.draw(skipped.room, skipped.others[0]);
  skipped.game.placeBet(skipped.room, skipped.others[0], 'verde');
  skipped.game.onDeadline(skipped.room);
  assert.equal(skipped.room.round!.result!.predictions[0].status, 'cancelada');
});
