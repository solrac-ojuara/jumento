import { randomBytes, randomUUID } from 'node:crypto';
import { BOARD, BOARD_SIZE, type SquareType } from './board.ts';
import { newRound, publicRound, type PublicRound, type Round } from './round.ts';
import { QuestionDeck, type Question } from './questions.ts';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
const MAX_LOG = 30;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface Player {
  id: string;
  /** Segredo usado para reconectar; nunca é enviado aos outros jogadores. */
  token: string;
  nickname: string;
  avatar: number;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  socketId: string | null;
  /** Casa atual: 0 = largada, 40 = chegada. */
  position: number;
}

export interface LogEntry {
  id: number;
  text: string;
}

export interface Room {
  code: string;
  hostId: string;
  phase: 'lobby' | 'playing' | 'finished';
  /** Turnos já concluídos; usado para terminar só no fim de uma volta completa. */
  turnsPlayed: number;
  players: Player[];
  turnPlayerId: string | null;
  log: LogEntry[];
  nextLogId: number;
  round: Round | null;
  deck: QuestionDeck | null;
  /** Cartas de reserva por jogador (privadas). */
  reserves: Record<string, Question[]>;
  /** Previsões pendentes: quem previu → quem vai errar. */
  predictions: Record<string, string>;
  /** Último jogador desafiado por cada desafiante. */
  lastChallenged: Record<string, string>;
}

export interface PublicRoom {
  code: string;
  phase: Room['phase'];
  hostId: string;
  players: (Pick<Player, 'id' | 'nickname' | 'avatar' | 'ready' | 'connected' | 'position'> & { reserveCount: number })[];
  board: SquareType[];
  turnPlayerId: string | null;
  log: LogEntry[];
  round: PublicRound | null;
  /** Só quando a partida termina: classificação (do 1º ao último) e quem ficou em último. */
  final: { ranking: { id: string; nickname: string; position: number }[]; loserIds: string[] } | null;
  serverTime: number;
}

export class GameError extends Error {}

export function cleanNickname(value: unknown): string {
  const nickname = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (nickname.length < 2 || nickname.length > 16) {
    throw new GameError('O nickname deve ter entre 2 e 16 caracteres.');
  }
  return nickname;
}

export class RoomManager {
  private readonly rooms = new Map<string, Room>();

  create(nicknameInput: unknown, socketId: string): { room: Room; player: Player } {
    const nickname = cleanNickname(nicknameInput);
    const code = this.newCode();
    const player = this.newPlayer(nickname, 0, socketId);
    const room: Room = {
      code,
      hostId: player.id,
      phase: 'lobby',
      turnsPlayed: 0,
      players: [player],
      turnPlayerId: null,
      log: [],
      nextLogId: 1,
      round: null,
      deck: null,
      reserves: {},
      predictions: {},
      lastChallenged: {}
    };
    this.rooms.set(code, room);
    return { room, player };
  }

  join(codeInput: unknown, nicknameInput: unknown, socketId: string): { room: Room; player: Player } {
    const nickname = cleanNickname(nicknameInput);
    const room = this.get(codeInput);
    if (room.phase !== 'lobby') throw new GameError('A partida já começou.');
    if (room.players.length >= MAX_PLAYERS) throw new GameError('A sala está cheia.');
    if (room.players.some((p) => p.nickname.toLowerCase() === nickname.toLowerCase())) {
      throw new GameError('Já existe um jogador com esse nickname na sala.');
    }
    const used = new Set(room.players.map((p) => p.avatar));
    let avatar = 0;
    while (used.has(avatar)) avatar++;
    const player = this.newPlayer(nickname, avatar, socketId);
    room.players.push(player);
    return { room, player };
  }

  /** Reconecta um jogador existente usando o seu token. */
  resume(codeInput: unknown, tokenInput: unknown, socketId: string): { room: Room; player: Player } {
    const room = this.get(codeInput);
    const player = room.players.find((p) => p.token === tokenInput);
    if (!player) throw new GameError('Sessão inválida. Entre novamente na sala.');
    player.connected = true;
    player.socketId = socketId;
    player.disconnectedAt = null;
    if (!room.players.some((p) => p.id === room.hostId && p.connected)) room.hostId = player.id;
    return { room, player };
  }

  setReady(room: Room, player: Player, ready: unknown): void {
    if (room.phase !== 'lobby') throw new GameError('A partida já começou.');
    player.ready = ready === true;
  }

  start(room: Room, player: Player): void {
    if (room.hostId !== player.id) throw new GameError('Só o anfitrião pode iniciar a partida.');
    if (room.phase !== 'lobby') throw new GameError('A partida já começou.');
    if (room.players.length < MIN_PLAYERS) {
      throw new GameError(`São necessários pelo menos ${MIN_PLAYERS} jogadores.`);
    }
    if (room.players.some((p) => p.id !== room.hostId && !p.ready)) {
      throw new GameError('Todos os jogadores precisam de estar prontos.');
    }
    room.phase = 'playing';
    room.turnsPlayed = 0;
    for (const p of room.players) p.position = 0;
    const first = room.players[Math.floor(Math.random() * room.players.length)];
    room.turnPlayerId = first.id;
    room.round = newRound();
    room.deck = null;
    room.reserves = {};
    room.predictions = {};
    room.lastChallenged = {};
    this.addLog(room, `A partida começou! É a vez de ${first.nickname}.`);
  }

  /** Acrescenta um acontecimento público ao histórico (mantém apenas os mais recentes). */
  addLog(room: Room, text: string): void {
    room.log.push({ id: room.nextLogId++, text });
    if (room.log.length > MAX_LOG) room.log.splice(0, room.log.length - MAX_LOG);
  }

  /** Move o peão para a casa indicada, limitada ao intervalo do tabuleiro. */
  moveTo(player: Player, position: number): void {
    player.position = Math.max(0, Math.min(BOARD_SIZE, position));
  }

  /** Passa a vez ao próximo jogador, na ordem da sala. */
  nextTurn(room: Room): Player {
    const index = room.players.findIndex((p) => p.id === room.turnPlayerId);
    const next = room.players[(index + 1) % room.players.length];
    room.turnPlayerId = next.id;
    return next;
  }

  /** Saída voluntária: remove o jogador (no lobby) e passa o anfitrião se necessário. */
  leave(room: Room, player: Player): void {
    if (room.phase === 'lobby') {
      room.players = room.players.filter((p) => p.id !== player.id);
      this.afterRemoval(room);
    } else {
      this.markDisconnected(room, player);
    }
  }

  /** Perda de ligação: mantém o jogador durante um período de graça para permitir reconexão. */
  disconnect(socketId: string): Room | undefined {
    for (const room of this.rooms.values()) {
      const player = room.players.find((p) => p.socketId === socketId);
      if (!player) continue;
      this.markDisconnected(room, player);
      return room;
    }
    return undefined;
  }

  /** Remove jogadores ausentes há demasiado tempo e salas abandonadas; devolve as salas alteradas. */
  prune(now: number, lobbyGraceMs: number, gameGraceMs: number): Room[] {
    const changed: Room[] = [];
    for (const room of [...this.rooms.values()]) {
      const grace = room.phase === 'lobby' ? lobbyGraceMs : gameGraceMs;
      const stale = (p: Player) => !p.connected && p.disconnectedAt !== null && now - p.disconnectedAt > grace;
      if (room.players.every(stale)) {
        this.rooms.delete(room.code);
      } else if (room.phase === 'lobby' && room.players.some(stale)) {
        room.players = room.players.filter((p) => !stale(p));
        this.afterRemoval(room);
        changed.push(room);
      }
    }
    return changed;
  }

  get(codeInput: unknown): Room {
    const code = typeof codeInput === 'string' ? codeInput.trim().toUpperCase() : '';
    const room = this.rooms.get(code);
    if (!room) throw new GameError('Sala não encontrada.');
    return room;
  }

  toPublic(room: Room): PublicRoom {
    return {
      code: room.code,
      phase: room.phase,
      hostId: room.hostId,
      players: room.players.map(({ id, nickname, avatar, ready, connected, position }) => ({
        id,
        nickname,
        avatar,
        ready,
        connected,
        position,
        reserveCount: room.reserves[id]?.length ?? 0
      })),
      board: BOARD,
      turnPlayerId: room.turnPlayerId,
      log: room.log,
      round: publicRound(room.round),
      final: room.phase === 'finished' ? this.finalStandings(room) : null,
      serverTime: Date.now()
    };
  }

  private finalStandings(room: Room): NonNullable<PublicRoom['final']> {
    const ranking = [...room.players]
      .sort((a, b) => b.position - a.position)
      .map(({ id, nickname, position }) => ({ id, nickname, position }));
    const lowest = ranking[ranking.length - 1].position;
    return { ranking, loserIds: ranking.filter((p) => p.position === lowest).map((p) => p.id) };
  }

  private markDisconnected(room: Room, player: Player): void {
    player.connected = false;
    player.socketId = null;
    player.disconnectedAt = Date.now();
    if (room.hostId === player.id) this.promoteHost(room);
  }

  private afterRemoval(room: Room): void {
    if (room.players.length === 0) this.rooms.delete(room.code);
    else if (!room.players.some((p) => p.id === room.hostId)) this.promoteHost(room);
  }

  private promoteHost(room: Room): void {
    const next = room.players.find((p) => p.connected);
    if (next) {
      room.hostId = next.id;
      next.ready = false;
    }
  }

  private newPlayer(nickname: string, avatar: number, socketId: string): Player {
    return {
      id: randomUUID(),
      token: randomBytes(16).toString('hex'),
      nickname,
      avatar,
      ready: false,
      connected: true,
      disconnectedAt: null,
      socketId,
      position: 0
    };
  }

  private newCode(): string {
    for (;;) {
      const bytes = randomBytes(5);
      const code = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
      if (!this.rooms.has(code)) return code;
    }
  }
}
