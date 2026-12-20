export type SquareType = 'normal' | 'desafio' | 'reserva' | 'previsao';

export interface PublicPlayer {
  id: string;
  nickname: string;
  avatar: number;
  ready: boolean;
  connected: boolean;
  position: number;
}

export interface LogEntry {
  id: number;
  text: string;
}

export interface PublicRoom {
  code: string;
  phase: 'lobby' | 'playing';
  hostId: string;
  players: PublicPlayer[];
  board: SquareType[];
  turnPlayerId: string | null;
  log: LogEntry[];
}

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
