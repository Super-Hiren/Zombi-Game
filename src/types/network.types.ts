export type NetworkConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface NetworkPlayerInfo {
  id: string;
  sessionId: string;
  displayName: string;
  isHost: boolean;
  isConnected: boolean;
  joinedAt: number;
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
}

export interface RemotePlayerSchema {
  id: string;
  sessionId: string;
  displayName: string;
  isHost: boolean;
  isConnected: boolean;
  joinedAt: number;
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
  players: RemotePlayersCollection;
}
