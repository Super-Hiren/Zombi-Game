import crypto from 'node:crypto';
import { type Client, Room, ServerError } from 'colyseus';
import { PlayerState, ZombieSurvivalState } from '../schemas/ZombieSurvivalState.js';
import { generateRandomRoomCode, sanitizeDisplayName } from '../utils/roomCode.js';

const ACTIVE_ROOM_CODES_KEY = '$deadzone:active_room_codes';
const MAX_COOP_PLAYERS = 4;

const WORLD_WIDTH = 2400;
const WORLD_HEIGHT = 1800;
const WORLD_PERIMETER_MARGIN = 28;
const PLAYER_BODY_RADIUS = 18;
const PLAYABLE_MIN_X = WORLD_PERIMETER_MARGIN + PLAYER_BODY_RADIUS;
const PLAYABLE_MAX_X = WORLD_WIDTH - WORLD_PERIMETER_MARGIN - PLAYER_BODY_RADIUS;
const PLAYABLE_MIN_Y = WORLD_PERIMETER_MARGIN + PLAYER_BODY_RADIUS;
const PLAYABLE_MAX_Y = WORLD_HEIGHT - WORLD_PERIMETER_MARGIN - PLAYER_BODY_RADIUS;
const EXTREME_COORD_TOLERANCE = 50;
const MAX_ABS_ROTATION = Math.PI * 4;

const MIN_MOVE_INTERVAL_MS = 25;
const MOVE_RATE_WINDOW_MS = 1000;
const MAX_MOVES_PER_WINDOW = 35;

const SPAWN_OFFSETS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 1140, y: 850 },
  { x: 1260, y: 850 },
  { x: 1140, y: 950 },
  { x: 1260, y: 950 },
];

const ALLOWED_MOVE_FIELDS = new Set(['x', 'y', 'rotation', 'movementState']);

interface JoinAuthContext {
  serverPlayerId: string;
  displayName: string;
}

interface JoinClientOptions {
  displayName?: unknown;
  [key: string]: unknown;
}

interface MoveRateState {
  lastAcceptedAt: number;
  windowStartAt: number;
  windowCount: number;
}

const FORBIDDEN_CLIENT_FIELDS = ['id', 'isHost', 'health', 'hp', 'ammo', 'damage', 'loot', 'coins'];

/**
 * Authoritative room for 2-4 player co-op lobbies and live player movement sync.
 * Handles custom room codes, capacity validation, server-generated IDs,
 * sanitized display names, match lifecycle, validated movement state, and clean disposal.
 */
export class ZombieSurvivalRoom extends Room<{ state: ZombieSurvivalState }> {
  public override maxClients = MAX_COOP_PLAYERS;
  private joinSequence = 0;
  private readonly moveRateBySession = new Map<string, MoveRateState>();

  public override async onCreate(): Promise<void> {
    this.setState(new ZombieSurvivalState());
    this.patchRate = 50;

    const roomCode = await this.allocateUniqueRoomCode();
    this.roomId = roomCode;
    this.state.roomCode = roomCode;
    this.state.status = 'lobby';
    this.state.maxPlayers = this.maxClients;
    this.state.playerCount = 0;
    this.state.serverTime = Date.now();
    this.state.matchStartedAt = 0;

    // Application-level heartbeat & RTT check
    this.onMessage('ping', (client, payload?: { clientTime?: unknown }) => {
      const clientTime = typeof payload?.clientTime === 'number' ? payload.clientTime : null;
      client.send('pong', {
        serverTime: Date.now(),
        clientTime,
      });
    });

    // Host-only match start trigger
    this.onMessage('start_match', (client) => {
      this.handleStartMatch(client);
    });

    // Validated local player movement updates
    this.onMessage('player_move', (client, payload: unknown) => {
      this.handlePlayerMove(client, payload);
    });

    // Periodic server timestamp pulse
    this.clock.setInterval(() => {
      this.state.serverTime = Date.now();
    }, 5000);

    console.log(`[Room:${this.roomId}] Created (maxPlayers=${this.maxClients})`);
  }

  public override async onAuth(
    client: Client,
    options: JoinClientOptions = {},
  ): Promise<JoinAuthContext> {
    if (this.locked || this.clients.length >= this.maxClients) {
      throw new ServerError(403, `Room ${this.roomId} is full (max ${this.maxClients} players).`);
    }

    if (options !== null && typeof options !== 'object') {
      throw new ServerError(400, 'Invalid join payload.');
    }

    // Reject attempts to supply authoritative gameplay or identity fields from client
    for (const forbidden of FORBIDDEN_CLIENT_FIELDS) {
      if (options && Object.prototype.hasOwnProperty.call(options, forbidden)) {
        throw new ServerError(400, `Forbidden client field "${forbidden}" in join request.`);
      }
    }

    if (options?.displayName !== undefined && typeof options.displayName !== 'string') {
      throw new ServerError(400, 'Display name must be a string.');
    }

    if (typeof options?.displayName === 'string' && options.displayName.length > 32) {
      throw new ServerError(400, 'Display name exceeds maximum allowed length.');
    }

    this.joinSequence += 1;
    const serverPlayerId = `surv-${crypto.randomUUID().slice(0, 8)}`;
    const displayName = sanitizeDisplayName(options?.displayName, this.joinSequence);

    console.log(`[Room:${this.roomId}] Auth approved for session=${client.sessionId} -> ${serverPlayerId}`);
    return { serverPlayerId, displayName };
  }

  public override onJoin(
    client: Client,
    _options: JoinClientOptions,
    auth?: JoinAuthContext,
  ): void {
    const serverPlayerId = auth?.serverPlayerId ?? `surv-${crypto.randomUUID().slice(0, 8)}`;
    const displayName = auth?.displayName ?? `Survivor-${this.state.players.size + 1}`;
    const spawn = SPAWN_OFFSETS[Math.max(0, this.joinSequence - 1) % SPAWN_OFFSETS.length];

    const player = new PlayerState();
    player.id = serverPlayerId;
    player.sessionId = client.sessionId;
    player.displayName = displayName;
    player.isHost = this.state.players.size === 0;
    player.isConnected = true;
    player.joinedAt = Date.now();
    player.x = spawn.x;
    player.y = spawn.y;
    player.rotation = 0;
    player.movementState = 'idle';

    this.state.players.set(client.sessionId, player);
    this.state.playerCount = this.state.players.size;

    if (this.state.playerCount >= this.maxClients) {
      this.lock();
    }

    client.send('welcome', {
      playerId: player.id,
      sessionId: client.sessionId,
      roomCode: this.state.roomCode,
      maxPlayers: this.state.maxPlayers,
      status: this.state.status,
      x: player.x,
      y: player.y,
    });

    console.log(
      `[Room:${this.roomId}] Player joined: ${player.displayName} (${player.id}) [${this.state.playerCount}/${this.maxClients}]`,
    );
  }

  public override onLeave(client: Client, code?: number): void {
    this.moveRateBySession.delete(client.sessionId);

    const leaving = this.state.players.get(client.sessionId);
    const wasHost = Boolean(leaving?.isHost);

    if (leaving) {
      leaving.isConnected = false;
      this.state.players.delete(client.sessionId);
    }

    this.state.playerCount = this.state.players.size;

    if (wasHost && this.state.players.size > 0) {
      let nextHost: PlayerState | null = null;
      this.state.players.forEach((candidate) => {
        if (!nextHost || candidate.joinedAt < nextHost.joinedAt) {
          nextHost = candidate;
        }
      });
      if (nextHost) {
        (nextHost as PlayerState).isHost = true;
      }
    }

    if (this.state.playerCount < this.maxClients && this.locked) {
      this.unlock();
    }

    console.log(
      `[Room:${this.roomId}] Player left: ${leaving?.displayName ?? client.sessionId} (code=${code ?? 'unknown'}) [${this.state.playerCount}/${this.maxClients}]`,
    );
  }

  public override async onDispose(): Promise<void> {
    this.moveRateBySession.clear();
    await this.presence.srem(ACTIVE_ROOM_CODES_KEY, this.roomId);
    console.log(`[Room:${this.roomId}] Disposed`);
  }

  private handleStartMatch(client: Client): void {
    const sender = this.state.players.get(client.sessionId);
    if (!sender) {
      return;
    }

    if (!sender.isHost) {
      client.send('room_error', {
        code: 'NOT_HOST',
        message: 'Only the room host can start the match.',
      });
      return;
    }

    if (this.state.status !== 'playing') {
      this.state.status = 'playing';
      this.state.matchStartedAt = Date.now();
      this.broadcast('match_started', {
        startedByPlayerId: sender.id,
        startedByName: sender.displayName,
        serverTime: this.state.matchStartedAt,
      });
      console.log(`[Room:${this.roomId}] Match started by ${sender.displayName} (${sender.id})`);
    } else {
      client.send('match_started', {
        startedByPlayerId: sender.id,
        startedByName: sender.displayName,
        serverTime: this.state.matchStartedAt || Date.now(),
      });
    }
  }

  private handlePlayerMove(client: Client, payload: unknown): void {
    if (this.state.status !== 'playing') {
      return;
    }

    // Authoritative lookup by authenticated sessionId; never accept client-provided player IDs.
    const player = this.state.players.get(client.sessionId);
    if (!player || !player.isConnected) {
      return;
    }

    const now = Date.now();
    if (!this.consumeMoveRateQuota(client.sessionId, now)) {
      return;
    }

    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
      return;
    }

    const record = payload as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (!ALLOWED_MOVE_FIELDS.has(key)) {
        return;
      }
    }

    const rawX = record.x;
    const rawY = record.y;
    const rawRotation = record.rotation;
    const rawMovementState = record.movementState;

    if (
      typeof rawX !== 'number' ||
      !Number.isFinite(rawX) ||
      typeof rawY !== 'number' ||
      !Number.isFinite(rawY) ||
      typeof rawRotation !== 'number' ||
      !Number.isFinite(rawRotation)
    ) {
      return;
    }

    if (
      rawX < -EXTREME_COORD_TOLERANCE ||
      rawX > WORLD_WIDTH + EXTREME_COORD_TOLERANCE ||
      rawY < -EXTREME_COORD_TOLERANCE ||
      rawY > WORLD_HEIGHT + EXTREME_COORD_TOLERANCE
    ) {
      return;
    }

    if (Math.abs(rawRotation) > MAX_ABS_ROTATION) {
      return;
    }

    if (
      rawMovementState !== undefined &&
      rawMovementState !== 'idle' &&
      rawMovementState !== 'moving'
    ) {
      return;
    }

    const clampedX = Math.min(PLAYABLE_MAX_X, Math.max(PLAYABLE_MIN_X, rawX));
    const clampedY = Math.min(PLAYABLE_MAX_Y, Math.max(PLAYABLE_MIN_Y, rawY));
    const normalizedRotation = Math.atan2(Math.sin(rawRotation), Math.cos(rawRotation));

    const movedDistance = Math.hypot(clampedX - player.x, clampedY - player.y);
    const nextMovementState: 'idle' | 'moving' =
      rawMovementState === 'idle' || rawMovementState === 'moving'
        ? rawMovementState
        : movedDistance > 0.25
          ? 'moving'
          : 'idle';

    player.x = Math.round(clampedX * 100) / 100;
    player.y = Math.round(clampedY * 100) / 100;
    player.rotation = Math.round(normalizedRotation * 1000) / 1000;
    player.movementState = nextMovementState;
  }

  private consumeMoveRateQuota(sessionId: string, now: number): boolean {
    const existing = this.moveRateBySession.get(sessionId);
    if (!existing) {
      this.moveRateBySession.set(sessionId, {
        lastAcceptedAt: now,
        windowStartAt: now,
        windowCount: 1,
      });
      return true;
    }

    if (now - existing.lastAcceptedAt < MIN_MOVE_INTERVAL_MS) {
      return false;
    }

    if (now - existing.windowStartAt >= MOVE_RATE_WINDOW_MS) {
      existing.windowStartAt = now;
      existing.windowCount = 1;
      existing.lastAcceptedAt = now;
      return true;
    }

    if (existing.windowCount >= MAX_MOVES_PER_WINDOW) {
      return false;
    }

    existing.windowCount += 1;
    existing.lastAcceptedAt = now;
    return true;
  }

  private async allocateUniqueRoomCode(): Promise<string> {
    const activeCodes = await this.presence.smembers(ACTIVE_ROOM_CODES_KEY);
    let candidate = generateRandomRoomCode();
    let guard = 0;

    while (activeCodes.includes(candidate) && guard < 32) {
      candidate = generateRandomRoomCode();
      guard += 1;
    }

    await this.presence.sadd(ACTIVE_ROOM_CODES_KEY, candidate);
    return candidate;
  }
}
