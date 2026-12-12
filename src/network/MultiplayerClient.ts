import { Client, CloseCode, getStateCallbacks, type Room } from '@colyseus/sdk';
import {
  isValidClientRoomCode,
  MULTIPLAYER_MAX_PLAYERS,
  MULTIPLAYER_ROOM_NAME,
  normalizeClientRoomCode,
  resolveMultiplayerServerUrl,
  sanitizeClientDisplayName,
} from '@/config/networkConfig';
import type {
  NetworkLobbyState,
  NetworkPlayerInfo,
  ZombieSurvivalRoomSchema,
} from '@/types/network.types';

export type LobbyStateListener = (state: NetworkLobbyState) => void;

interface WelcomeMessagePayload {
  playerId: string;
  sessionId: string;
  roomCode: string;
  maxPlayers: number;
}

interface PongMessagePayload {
  serverTime: number;
  clientTime: number | null;
}

/**
 * Client-side Colyseus connection & lobby state service.
 * Handles room creation, join-by-code, graceful leaving, heartbeat RTT,
 * and reactive state snapshots for UI components.
 */
export class MultiplayerClient {
  private readonly serverUrl: string;
  private readonly client: Client;
  private readonly listeners = new Set<LobbyStateListener>();

  private room: Room<unknown, ZombieSurvivalRoomSchema> | null = null;
  private heartbeatTimerId: number | null = null;
  private unloadHandler: (() => void) | null = null;

  private state: NetworkLobbyState;

  constructor(serverUrl: string = resolveMultiplayerServerUrl()) {
    this.serverUrl = serverUrl;
    this.client = new Client(serverUrl);
    this.state = this.createEmptyState('disconnected', null);
  }

  public getState(): NetworkLobbyState {
    return {
      ...this.state,
      players: [...this.state.players],
    };
  }

  public subscribe(listener: LobbyStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async createRoom(rawDisplayName: string): Promise<void> {
    if (this.state.status === 'connecting') {
      return;
    }

    await this.leaveRoom();
    const displayName = sanitizeClientDisplayName(rawDisplayName);
    this.updateState({
      ...this.createEmptyState('connecting', null),
    });

    try {
      const room = await this.client.create<ZombieSurvivalRoomSchema>(
        MULTIPLAYER_ROOM_NAME,
        displayName ? { displayName } : {},
      );
      this.attachRoom(room);
    } catch (error) {
      this.updateState(
        this.createEmptyState('error', this.formatConnectionError(error, 'create')),
      );
    }
  }

  public async joinRoomByCode(rawCode: string, rawDisplayName: string): Promise<void> {
    if (this.state.status === 'connecting') {
      return;
    }

    const code = normalizeClientRoomCode(rawCode);
    if (!isValidClientRoomCode(code)) {
      this.updateState({
        ...this.state,
        status: 'error',
        errorMessage: 'Enter a valid 6-character room code (A-Z, 2-9).',
      });
      return;
    }

    await this.leaveRoom();
    const displayName = sanitizeClientDisplayName(rawDisplayName);
    this.updateState({
      ...this.createEmptyState('connecting', null),
    });

    try {
      const room = await this.client.joinById<ZombieSurvivalRoomSchema>(
        code,
        displayName ? { displayName } : {},
      );
      this.attachRoom(room);
    } catch (error) {
      this.updateState(
        this.createEmptyState('error', this.formatConnectionError(error, 'join', code)),
      );
    }
  }

  public async leaveRoom(): Promise<void> {
    this.stopHeartbeat();
    this.detachUnloadHandler();

    const activeRoom = this.room;
    this.room = null;

    if (activeRoom) {
      try {
        await activeRoom.leave(true);
      } catch {
        // Ignore errors when socket is already closing
      }
    }

    this.updateState(this.createEmptyState('disconnected', null));
  }

  private attachRoom(room: Room<unknown, ZombieSurvivalRoomSchema>): void {
    this.room = room;
    this.updateState({
      status: 'connected',
      serverUrl: this.serverUrl,
      roomCode: room.roomId,
      roomStatus: room.state?.status ?? 'lobby',
      maxPlayers: room.state?.maxPlayers ?? MULTIPLAYER_MAX_PLAYERS,
      playerCount: room.state?.playerCount ?? 0,
      localSessionId: room.sessionId,
      localPlayerId: '',
      latencyMs: null,
      players: [],
      errorMessage: null,
    });

    room.onMessage('welcome', (payload: WelcomeMessagePayload) => {
      if (this.room !== room) {
        return;
      }
      this.updateState({
        ...this.state,
        localPlayerId: payload.playerId,
        roomCode: payload.roomCode || this.state.roomCode,
        maxPlayers: payload.maxPlayers || this.state.maxPlayers,
      });
    });

    room.onMessage('pong', (payload: PongMessagePayload) => {
      if (this.room !== room || typeof payload?.clientTime !== 'number') {
        return;
      }
      const rtt = Math.max(0, Math.round(Date.now() - payload.clientTime));
      this.updateState({
        ...this.state,
        latencyMs: rtt,
      });
    });

    const $ = getStateCallbacks(room);
    const stateProxy = $(room.state);

    stateProxy.onChange(() => {
      this.syncFromRoomState(room);
    });

    stateProxy.players.onAdd((player) => {
      $(player).onChange(() => {
        this.syncFromRoomState(room);
      });
      this.syncFromRoomState(room);
    });

    stateProxy.players.onRemove(() => {
      this.syncFromRoomState(room);
    });

    room.onError((code, message) => {
      if (this.room !== room) {
        return;
      }
      this.stopHeartbeat();
      this.detachUnloadHandler();
      this.room = null;
      this.updateState(
        this.createEmptyState('error', `Room error (${code}): ${message ?? 'Connection lost'}`),
      );
    });

    room.onLeave((code) => {
      if (this.room !== room) {
        return;
      }
      this.stopHeartbeat();
      this.detachUnloadHandler();
      this.room = null;

      // 4000 (CloseCode.CONSENTED) and 1000 (NORMAL_CLOSURE) are intentional closes
      const unexpected =
        code !== CloseCode.CONSENTED && code !== CloseCode.NORMAL_CLOSURE;
      this.updateState(
        this.createEmptyState(
          unexpected ? 'error' : 'disconnected',
          unexpected ? `Disconnected from room (code ${code}).` : null,
        ),
      );
    });

    this.syncFromRoomState(room);
    this.startHeartbeat(room);
    this.attachUnloadHandler(room);
  }

  private syncFromRoomState(room: Room<unknown, ZombieSurvivalRoomSchema>): void {
    if (this.room !== room || !room.state) {
      return;
    }

    const players: NetworkPlayerInfo[] = [];
    room.state.players?.forEach((player) => {
      players.push({
        id: player.id,
        sessionId: player.sessionId,
        displayName: player.displayName,
        isHost: player.isHost,
        isConnected: player.isConnected,
        joinedAt: player.joinedAt,
      });
    });

    players.sort((a, b) => a.joinedAt - b.joinedAt);

    this.updateState({
      ...this.state,
      roomCode: room.state.roomCode || room.roomId,
      roomStatus: room.state.status || 'lobby',
      maxPlayers: room.state.maxPlayers || MULTIPLAYER_MAX_PLAYERS,
      playerCount: players.length,
      players,
    });
  }

  private startHeartbeat(room: Room<unknown, ZombieSurvivalRoomSchema>): void {
    this.stopHeartbeat();
    const sendPing = (): void => {
      if (this.room === room) {
        try {
          room.send('ping', { clientTime: Date.now() });
        } catch {
          // Ignore send errors during teardown
        }
      }
    };
    sendPing();
    this.heartbeatTimerId = window.setInterval(sendPing, 5000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimerId !== null) {
      window.clearInterval(this.heartbeatTimerId);
      this.heartbeatTimerId = null;
    }
  }

  private attachUnloadHandler(room: Room<unknown, ZombieSurvivalRoomSchema>): void {
    this.detachUnloadHandler();
    this.unloadHandler = () => {
      try {
        void room.leave(true);
      } catch {
        // Ignore unload close errors
      }
    };
    window.addEventListener('beforeunload', this.unloadHandler);
  }

  private detachUnloadHandler(): void {
    if (this.unloadHandler) {
      window.removeEventListener('beforeunload', this.unloadHandler);
      this.unloadHandler = null;
    }
  }

  private createEmptyState(
    status: NetworkLobbyState['status'],
    errorMessage: string | null,
  ): NetworkLobbyState {
    return {
      status,
      serverUrl: this.serverUrl,
      roomCode: '',
      roomStatus: 'lobby',
      maxPlayers: MULTIPLAYER_MAX_PLAYERS,
      playerCount: 0,
      localSessionId: '',
      localPlayerId: '',
      latencyMs: null,
      players: [],
      errorMessage,
    };
  }

  private updateState(next: NetworkLobbyState): void {
    this.state = next;
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private formatConnectionError(
    error: unknown,
    action: 'create' | 'join',
    code?: string,
  ): string {
    const rawMsg = error instanceof Error ? error.message : String(error ?? '');
    const lower = rawMsg.toLowerCase();

    if (lower.includes('not found') || lower.includes('404')) {
      return `Room "${code ?? ''}" was not found or has already closed.`;
    }
    if (lower.includes('full') || lower.includes('locked') || lower.includes('403')) {
      return `Room "${code ?? ''}" is full (max ${MULTIPLAYER_MAX_PLAYERS} players).`;
    }
    if (lower.includes('failed to fetch') || lower.includes('econnrefused') || lower.includes('network')) {
      return `Cannot reach multiplayer server at ${this.serverUrl}. Ensure the server is running.`;
    }

    return rawMsg || `Failed to ${action} co-op room.`;
  }
}
