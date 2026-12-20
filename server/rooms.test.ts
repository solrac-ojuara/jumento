import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOARD } from './board.ts';
import { GameError, RoomManager } from './rooms.ts';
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
