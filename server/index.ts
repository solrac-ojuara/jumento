import { createServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { GameError, RoomManager, type Player, type Room } from './rooms.ts';
import { loadQuestions } from './questions.ts';
import { Game } from './game.ts';

const PORT = Number(process.env['GAME_PORT'] ?? process.env['PORT'] ?? 3000);
const LOBBY_GRACE_MS = 30_000;
const GAME_GRACE_MS = 10 * 60_000;
const ABSENT_TURN_MS = 15_000;

const questions = loadQuestions();
console.log(`${questions.length} perguntas carregadas.`);

const manager = new RoomManager();
const game = new Game(manager, questions);
const timers = new Map<string, NodeJS.Timeout>();
const httpServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
    return;
  }
  res.writeHead(404).end();
});
const io = new Server(httpServer, {
  cors: process.env['CORS_ORIGIN'] ? { origin: process.env['CORS_ORIGIN'] } : undefined
});

type Ack = (response: unknown) => void;
interface Session {
  room: Room;
  player: Player;
}

function broadcast(room: Room): void {
  io.to(room.code).emit('room:state', manager.toPublic(room));
}

/** Agenda o próximo passo automático da rodada (fim do tempo, fim da revelação, vez de jogador ausente). */
function schedule(room: Room): void {
  clearTimeout(timers.get(room.code));
  timers.delete(room.code);
  const round = room.round;
  if (room.phase !== 'playing' || !round) return;

  let delay: number | null = null;
  let step: () => void = () => undefined;
  if (round.deadline) {
    delay = round.deadline - Date.now();
    step = () => game.onDeadline(room);
  } else if (!room.players.find((p) => p.id === room.turnPlayerId)?.connected) {
    delay = ABSENT_TURN_MS;
    step = () => game.endTurn(room);
  }
  if (delay === null) return;

  timers.set(
    room.code,
    setTimeout(() => {
      timers.delete(room.code);
      try {
        step();
      } catch (error) {
        console.error(error);
      }
      update(room);
    }, Math.max(0, delay))
  );
}

/** Depois de alguém sair/desligar: pode ser que já só falte quem está ausente para fechar a rodada. */
function afterAbsence(room: Room): void {
  game.finishIfComplete(room);
  update(room);
}

/** Reagenda os temporizadores e envia o estado (e as cartas privadas) a todos. */
function update(room: Room): void {
  schedule(room);
  broadcast(room);
  for (const player of room.players) {
    if (player.socketId) io.to(player.socketId).emit('player:private', game.privateView(room, player));
  }
}

function attach(socket: Socket, room: Room, player: Player): void {
  socket.data['session'] = { room, player } satisfies Session;
  socket.join(room.code);
}

/** Executa um handler, devolve o resultado por ack e transforma erros de regras em mensagens. */
function handle(socket: Socket, ack: unknown, fn: () => Record<string, unknown> | void): void {
  const reply: Ack = typeof ack === 'function' ? (ack as Ack) : () => undefined;
  try {
    reply({ ok: true, ...(fn() ?? {}) });
  } catch (error) {
    if (error instanceof GameError) reply({ ok: false, error: error.message });
    else {
      console.error(error);
      reply({ ok: false, error: 'Erro interno do servidor.' });
    }
  }
}

function session(socket: Socket): Session {
  const current = socket.data['session'] as Session | undefined;
  if (!current) throw new GameError('Não está numa sala.');
  return current;
}

io.on('connection', (socket) => {
  socket.on('room:create', (payload: { nickname?: unknown }, ack) =>
    handle(socket, ack, () => {
      const { room, player } = manager.create(payload?.nickname, socket.id);
      attach(socket, room, player);
      broadcast(room);
      return { playerId: player.id, token: player.token, room: manager.toPublic(room) };
    })
  );

  socket.on('room:join', (payload: { code?: unknown; nickname?: unknown }, ack) =>
    handle(socket, ack, () => {
      const { room, player } = manager.join(payload?.code, payload?.nickname, socket.id);
      attach(socket, room, player);
      broadcast(room);
      return { playerId: player.id, token: player.token, room: manager.toPublic(room) };
    })
  );

  socket.on('room:resume', (payload: { code?: unknown; token?: unknown }, ack) =>
    handle(socket, ack, () => {
      const { room, player } = manager.resume(payload?.code, payload?.token, socket.id);
      attach(socket, room, player);
      update(room);
      return { playerId: player.id, token: player.token, room: manager.toPublic(room) };
    })
  );

  socket.on('room:ready', (payload: { ready?: unknown }, ack) =>
    handle(socket, ack, () => {
      const { room, player } = session(socket);
      manager.setReady(room, player, payload?.ready);
      broadcast(room);
    })
  );

  socket.on('room:start', (_payload, ack) =>
    handle(socket, ack, () => {
      const { room, player } = session(socket);
      manager.start(room, player);
      update(room);
    })
  );

  socket.on('room:leave', (_payload, ack) =>
    handle(socket, ack, () => {
      const { room, player } = session(socket);
      manager.leave(room, player);
      socket.leave(room.code);
      socket.data['session'] = undefined;
      afterAbsence(room);
    })
  );

  socket.on('disconnect', () => {
    const room = manager.disconnect(socket.id);
    if (room) afterAbsence(room);
  });

  socket.on('turn:draw', (_payload, ack) =>
    handle(socket, ack, () => {
      const { room, player } = session(socket);
      game.draw(room, player);
      update(room);
    })
  );

  socket.on('turn:bet', (payload: { bet?: unknown }, ack) =>
    handle(socket, ack, () => {
      const { room, player } = session(socket);
      game.placeBet(room, player, payload?.bet);
      update(room);
    })
  );

  socket.on('turn:answer', (payload: { index?: unknown }, ack) =>
    handle(socket, ack, () => {
      const { room, player } = session(socket);
      game.answer(room, player, payload?.index);
      update(room);
    })
  );

  socket.on('turn:reserve-use', (payload: { index?: unknown }, ack) =>
    handle(socket, ack, () => {
      const { room, player } = session(socket);
      game.useReserve(room, player, payload?.index);
      update(room);
    })
  );

  socket.on('special:challenge', (payload: { targetId?: unknown }, ack) =>
    handle(socket, ack, () => {
      const { room, player } = session(socket);
      game.chooseChallenge(room, player, payload?.targetId);
      update(room);
    })
  );

  socket.on('special:reserve', (payload: { pick?: unknown; discard?: unknown }, ack) =>
    handle(socket, ack, () => {
      const { room, player } = session(socket);
      game.chooseReserve(room, player, payload?.pick, payload?.discard);
      update(room);
    })
  );

  socket.on('special:prediction', (payload: { targetId?: unknown }, ack) =>
    handle(socket, ack, () => {
      const { room, player } = session(socket);
      game.choosePrediction(room, player, payload?.targetId);
      update(room);
    })
  );
});

setInterval(() => {
  for (const room of manager.prune(Date.now(), LOBBY_GRACE_MS, GAME_GRACE_MS)) update(room);
}, 5_000).unref();

httpServer.listen(PORT, () => console.log(`Servidor do jogo em http://localhost:${PORT}`));
