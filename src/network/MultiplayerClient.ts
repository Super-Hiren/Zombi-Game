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
  PlayerMovementState,
  PlayerMovePayload,
  RemotePlayerSchema,
  ZombieSurvivalRoomSchema,
} from '@/types/network.types';

export type LobbyStateListener = (state: NetworkLobbyState) => void;
export type PlayerTransformListener = (players: NetworkPlayerInfo[]) => void;

export type MultiplayerMatchEvent =
  | { type: 'match_started'; startedByPlayerId: string; startedByName: string }
  | { type: 'player_joined'; player: NetworkPlayerInfo }
  | { type: 'player_left'; player: NetworkPlayerInfo }
  | { type: 'disconnected'; unexpected: boolean; reason: string };

export type MatchEventListener = (event: MultiplayerMatchEvent) => void;

interface WelcomeMessagePayload {
  playerId: string;
  sessionId: string;
  roomCode: string;
  maxPlayers: number;
  status?: string;
  x?: number;
  y?: number;
}

interface PongMessagePayload {
  serverTime: number;
  clientTime: number | null;
}

interface MatchStartedPayload {
  startedByPlayerId?: string;
  startedByName?: string;
  serverTime?: number;
}

interface RoomErrorPayload {
  code?: string;
  message?: string;
}

/**
 * Client-side Colyseus connection, lobby, match entry, and movement sync service.
 * Handles room creation, join-by-code, graceful leaving, heartbeat RTT,
 * host match start, live transform snapshots, and reactive state for UI/scenes.
 */
export class MultiplayerClient {
  private readonly serverUrl: string;
  private readonly client: Client;
  private readonly listeners = new Set<LobbyStateListener>();
  private readonly transformListeners = new Set<PlayerTransformListener>();
  private readonly matchEventListeners = new Set<MatchEventListener>();

  private room: Room<unknown, ZombieSurvivalRoomSchema> | null = null;
  private heartbeatTimerId: number | null = null;
  private unloadHandler: (() => void) | null = null;

  private state: NetworkLobbyState;
  private latestPlayers: NetworkPlayerInfo[] = [];

  constructor(serverUrl: string = resolveMultiplayerServerUrl()) {
    this.serverUrl = serverUrl;
    this.client = new Client(serverUrl);
    this.state = this.createEmptyState('disconnected', null);
  }

  public getState(): NetworkLobbyState {
    return {
      ...this.state,
      players: this.state.players.map((p) => ({ ...p })),
    };
  }

  public getPlayers(): NetworkPlayerInfo[] {
    return this.latestPlayers.map((p) => ({ ...p }));
  }

  public isConnected(): boolean {
    return this.room !== null && this.state.status === 'connected';
  }

  public isHost(): boolean {
    const local = this.getLocalPlayer();
    return Boolean(local?.isHost);
  }

  public getLocalPlayer(): NetworkPlayerInfo | null {
    const { localSessionId, localPlayerId } = this.state;
    return (
      this.latestPlayers.find(
        (p) =>
          (localSessionId && p.sessionId === localSessionId) ||
          (localPlayerId && p.id === localPlayerId),
      ) ?? null
    );
  }

  public subscribe(listener: LobbyStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public subscribeTransforms(listener: PlayerTransformListener): () => void {
    this.transformListeners.add(listener);
    listener(this.getPlayers());
    return () => {
      this.transformListeners.delete(listener);
    };
  }

  public subscribeMatchEvents(listener: MatchEventListener): () => void {
    this.matchEventListeners.add(listener);
    return () => {
      this.matchEventListeners.delete(listener);
    };
  }

  public startMatch(): void {
    if (!this.room || this.state.status !== 'connected') {
      return;
    }
    try {
      this.room.send('start_match');
    } catch {
      // Ignore send errors during teardown
    }
  }

  public sendMovement(payload: PlayerMovePayload): void {
    if (
      !this.room ||
      this.state.status !== 'connected' ||
      this.state.roomStatus !== 'playing'
    ) {
      return;
    }
    try {
      this.room.send('player_move', payload);
    } catch {
      // Ignore send errors during teardown
    }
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
    this.latestPlayers = [];

    if (activeRoom) {
      try {
        await activeRoom.leave(true);
      } catch {
        // Ignore errors when socket is already closing
      }
    }

    this.notifyTransforms();
    this.updateState(this.createEmptyState('disconnected', null));
  }

  private attachRoom(room: Room<unknown, ZombieSurvivalRoomSchema>): void {
    this.room = room;
    this.latestPlayers = [];
    let initialSnapshotApplied = false;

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
      matchStartedBy: null,
    });

    room.onMessage('welcome', (payload: WelcomeMessagePayload) => {
      if (this.room !== room) {
        return;
      }
      this.updateState({
        ...this.state,
        localPlayerId: payload.playerId,
        roomCode: payload.roomCode || this.state.roomCode,
        roomStatus: payload.status || this.state.roomStatus,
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

    room.onMessage('match_started', (payload: MatchStartedPayload) => {
      if (this.room !== room) {
        return;
      }
      const startedByName = payload?.startedByName || 'Host';
      const startedByPlayerId = payload?.startedByPlayerId || '';
      this.updateState({
        ...this.state,
        roomStatus: 'playing',
        matchStartedBy: startedByName,
        errorMessage: null,
      });
      this.emitMatchEvent({
        type: 'match_started',
        startedByPlayerId,
        startedByName,
      });
    });

    room.onMessage('room_error', (payload: RoomErrorPayload) => {
      if (this.room !== room) {
        return;
      }
      this.updateState({
        ...this.state,
        errorMessage: payload?.message || 'Room action rejected by server.',
      });
    });

    room.onStateChange.once(() => {
      initialSnapshotApplied = true;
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

      if (
        initialSnapshotApplied &&
        this.state.roomStatus === 'playing' &&
        player.sessionId !== room.sessionId
      ) {
        this.emitMatchEvent({
          type: 'player_joined',
          player: this.mapPlayerSchema(player),
        });
      }
    });

    stateProxy.players.onRemove((player) => {
      this.syncFromRoomState(room);

      if (
        initialSnapshotApplied &&
        this.state.roomStatus === 'playing' &&
        player.sessionId !== room.sessionId
      ) {
        this.emitMatchEvent({
          type: 'player_left',
          player: this.mapPlayerSchema(player),
        });
      }
    });

    room.onError((code, message) => {
      if (this.room !== room) {
        return;
      }
      const reason = `Room error (${code}): ${message ?? 'Connection lost'}`;
      this.stopHeartbeat();
      this.detachUnloadHandler();
      this.room = null;
      this.latestPlayers = [];
      this.notifyTransforms();
      this.updateState(this.createEmptyState('error', reason));
      this.emitMatchEvent({ type: 'disconnected', unexpected: true, reason });
    });

    room.onLeave((code) => {
      if (this.room !== room) {
        return;
      }
      this.stopHeartbeat();
      this.detachUnloadHandler();
      this.room = null;
      this.latestPlayers = [];
      this.notifyTransforms();

      // 4000 (CloseCode.CONSENTED) and 1000 (NORMAL_CLOSURE) are intentional closes
      const unexpected =
        code !== CloseCode.CONSENTED && code !== CloseCode.NORMAL_CLOSURE;
      const reason = unexpected
        ? `Disconnected from room (code ${code}).`
        : 'Left co-op room.';
      this.updateState(
        this.createEmptyState(
          unexpected ? 'error' : 'disconnected',
          unexpected ? reason : null,
        ),
      );
      this.emitMatchEvent({ type: 'disconnected', unexpected, reason });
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
      players.push(this.mapPlayerSchema(player));
    });

    players.sort((a, b) => a.joinedAt - b.joinedAt);
    this.latestPlayers = players;
    this.notifyTransforms();

    const nextRoomCode = room.state.roomCode || room.roomId;
    const nextRoomStatus = room.state.status || 'lobby';
    const nextMaxPlayers = room.state.maxPlayers || MULTIPLAYER_MAX_PLAYERS;
    const nextPlayerCount = players.length;

    const structuralChanged =
      this.state.roomCode !== nextRoomCode ||
      this.state.roomStatus !== nextRoomStatus ||
      this.state.maxPlayers !== nextMaxPlayers ||
      this.state.playerCount !== nextPlayerCount ||
      this.hasStructuralPlayerChanges(this.state.players, players);

    const nextState: NetworkLobbyState = {
      ...this.state,
      roomCode: nextRoomCode,
      roomStatus: nextRoomStatus,
      maxPlayers: nextMaxPlayers,
      playerCount: nextPlayerCount,
      players,
    };

    if (structuralChanged) {
      this.updateState(nextState);
    } else {
      // Keep internal snapshot fresh without triggering unnecessary lobby DOM rebuilds
      this.state = nextState;
    }
  }

  private mapPlayerSchema(player: RemotePlayerSchema): NetworkPlayerInfo {
    const movementState: PlayerMovementState =
      player.movementState === 'moving' ? 'moving' : 'idle';
    return {
      id: player.id,
      sessionId: player.sessionId,
      displayName: player.displayName,
      isHost: player.isHost,
      isConnected: player.isConnected,
      joinedAt: player.joinedAt,
      x: Number.isFinite(player.x) ? player.x : 1200,
      y: Number.isFinite(player.y) ? player.y : 900,
      rotation: Number.isFinite(player.rotation) ? player.rotation : 0,
      movementState,
    };
  }

  private hasStructuralPlayerChanges(
    prev: NetworkPlayerInfo[],
    next: NetworkPlayerInfo[],
  ): boolean {
    if (prev.length !== next.length) {
      return true;
    }
    for (let i = 0; i < prev.length; i += 1) {
      const a = prev[i];
      const b = next[i];
      if (
        a.id !== b.id ||
        a.sessionId !== b.sessionId ||
        a.displayName !== b.displayName ||
        a.isHost !== b.isHost ||
        a.isConnected !== b.isConnected ||
        a.joinedAt !== b.joinedAt
      ) {
        return true;
      }
    }
    return false;
  }

  private notifyTransforms(): void {
    const snapshot = this.getPlayers();
    for (const listener of this.transformListeners) {
      listener(snapshot);
    }
  }

  private emitMatchEvent(event: MultiplayerMatchEvent): void {
    for (const listener of this.matchEventListeners) {
      listener(event);
    }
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
      matchStartedBy: null,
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

let sharedMultiplayerClient: MultiplayerClient | null = null;

/**
 * Shared client instance persisted across MainMenuScene and GameScene
 * so active room connections survive scene transitions and restarts.
 */
export function getMultiplayerClient(): MultiplayerClient {
  if (!sharedMultiplayerClient) {
    sharedMultiplayerClient = new MultiplayerClient();
  }
  return sharedMultiplayerClient;
}
