import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { io, type Socket } from 'socket.io-client';
import type { Bet, PrivateState, PublicRoom } from './room.models';

const STORAGE_KEY = 'jumento.room-session';

const REQUEST_TIMEOUT_MS = 45000;

export class ConnectionError extends Error {}

interface StoredSession {
  code: string;
  token: string;
}

interface JoinResponse {
  ok: boolean;
  error?: string;
  playerId?: string;
  token?: string;
  room?: PublicRoom;
}

@Injectable({ providedIn: 'root' })
export class RoomService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private socket?: Socket;
  private clockOffset = 0;

  readonly room = signal<PublicRoom | null>(null);
  readonly playerId = signal<string | null>(null);
  readonly connected = signal(false);
  /** Cartas de reserva e cartas oferecidas: privadas deste jogador. */
  readonly privateState = signal<PrivateState>({ hand: [], offer: [] });

  readonly me = computed(() => this.room()?.players.find((p) => p.id === this.playerId()) ?? null);
  readonly isHost = computed(() => !!this.room() && this.room()!.hostId === this.playerId());

  async create(nickname: string): Promise<void> {
    this.apply(await this.request('room:create', { nickname }));
  }

  async join(code: string, nickname: string): Promise<void> {
    this.apply(await this.request('room:join', { code, nickname }));
  }

  /** Tenta voltar à sala guardada; devolve false se não houver sessão válida para esse código. */
  async resume(code: string): Promise<boolean> {
    if (this.room()?.code === code) return true;
    const stored = this.readStored();
    if (!stored || stored.code !== code) return false;
    try {
      this.apply(await this.request('room:resume', stored));
      return true;
    } catch (error) {
      if (error instanceof ConnectionError) throw error;
      this.clearStored();
      return false;
    }
  }

  async setReady(ready: boolean): Promise<void> {
    await this.request('room:ready', { ready });
  }

  async start(): Promise<void> {
    await this.request('room:start', {});
  }

  async draw(): Promise<void> {
    await this.request('turn:draw', {});
  }

  async bet(bet: Bet): Promise<void> {
    await this.request('turn:bet', { bet });
  }

  async answer(index: number): Promise<void> {
    await this.request('turn:answer', { index });
  }

  async useReserve(index: number): Promise<void> {
    await this.request('turn:reserve-use', { index });
  }

  async challenge(targetId: string): Promise<void> {
    await this.request('special:challenge', { targetId });
  }

  async keepReserve(pick: number | null, discard?: number): Promise<void> {
    await this.request('special:reserve', { pick, discard });
  }

  async predict(targetId: string | null): Promise<void> {
    await this.request('special:prediction', { targetId });
  }

  async leave(): Promise<void> {
    try {
      await this.request('room:leave', {});
    } finally {
      this.clearStored();
      this.room.set(null);
      this.playerId.set(null);
    }
  }

  private apply(response: JoinResponse): void {
    this.playerId.set(response.playerId ?? null);
    this.setRoom(response.room ?? null);
    if (response.room && response.token) {
      this.writeStored({ code: response.room.code, token: response.token });
    }
  }

  private setRoom(room: PublicRoom | null): void {
    if (room) this.clockOffset = room.serverTime - Date.now();
    this.room.set(room);
  }

  /** Hora atual estimada do servidor, para contagens regressivas coerentes entre dispositivos. */
  serverNow(): number {
    return Date.now() + this.clockOffset;
  }

  private async request(event: string, payload: object): Promise<JoinResponse> {
    let response: JoinResponse;
    try {
      // O servidor gratuito pode demorar a acordar, por isso o limite é generoso.
      response = await this.ensureSocket().timeout(REQUEST_TIMEOUT_MS).emitWithAck(event, payload);
    } catch {
      throw new ConnectionError('Sem ligação ao servidor. Tente novamente.');
    }
    if (!response.ok) throw new Error(response.error ?? 'Erro desconhecido.');
    return response;
  }

  private ensureSocket(): Socket {
    if (!this.isBrowser) throw new Error('Ligação disponível apenas no navegador.');
    if (this.socket) return this.socket;
    const configured = (globalThis as { JUMENTO_SERVER_URL?: string }).JUMENTO_SERVER_URL;
    const isLocal = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname);
    const url = isLocal ? undefined : configured;
    const socket = io(url || undefined, { transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      this.connected.set(true);
      // Reconexão automática do socket: recupera o lugar na sala com o token guardado.
      const stored = this.readStored();
      if (stored && this.room()) socket.emit('room:resume', stored, (r: JoinResponse) => r.ok && this.apply(r));
    });
    socket.on('disconnect', () => this.connected.set(false));
    socket.on('room:state', (room: PublicRoom) => this.setRoom(room));
    socket.on('player:private', (state: PrivateState) => this.privateState.set(state));
    this.socket = socket;
    return socket;
  }

  private readStored(): StoredSession | null {
    if (!this.isBrowser) return null;
    try {
      return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    } catch {
      return null;
    }
  }

  private writeStored(value: StoredSession): void {
    if (this.isBrowser) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  }

  private clearStored(): void {
    if (this.isBrowser) sessionStorage.removeItem(STORAGE_KEY);
  }
}
