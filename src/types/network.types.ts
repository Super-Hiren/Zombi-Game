export type NetworkConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type PlayerMovementState = 'idle' | 'moving';

export type GameSessionMode = 'solo' | 'multiplayer';

export interface PlayerMovePayload {
  x: number;
  y: number;
  rotation: number;
  movementState: PlayerMovementState;
}

export interface NetworkPlayerInfo {
  id: string;
  sessionId: string;
  displayName: string;
  isHost: boolean;
  isConnected: boolean;
  joinedAt: number;
  x: number;
  y: number;
  rotation: number;
  movementState: PlayerMovementState;
}

export interface NetworkLobbyState {
  status: NetworkConnectionStatus;
  serverUrl: string;
  roomCode: string;
  roomStatus: string;
  maxPlayers: number;
  playerCount: number;
  localSessionId: string;
  localPlayerId: string;
  latencyMs: number | null;
  players: NetworkPlayerInfo[];
  errorMessage: string | null;
  matchStartedBy: string | null;
}

export interface RemotePlayerSchema {
  id: string;
  sessionId: string;
  displayName: string;
  isHost: boolean;
  isConnected: boolean;
  joinedAt: number;
  x: number;
  y: number;
  rotation: number;
  movementState: string;
}

export interface RemotePlayersCollection {
  [Symbol.iterator](): IterableIterator<RemotePlayerSchema>;
  entries(): IterableIterator<[string, RemotePlayerSchema]>;
  forEach(callback: (player: RemotePlayerSchema, key: string) => void): void;
  size: number;
}

export interface ZombieSurvivalRoomSchema {
  roomCode: string;
  status: string;
  maxPlayers: number;
  playerCount: number;
  serverTime: number;
  matchStartedAt: number;
  players: RemotePlayersCollection;
}
