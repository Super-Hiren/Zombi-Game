import crypto from 'node:crypto';
import { type Client, Room, ServerError } from 'colyseus';
import { PlayerState, ZombieSurvivalState } from '../schemas/ZombieSurvivalState.js';
import { generateRandomRoomCode, sanitizeDisplayName } from '../utils/roomCode.js';

const ACTIVE_ROOM_CODES_KEY = '$deadzone:active_room_codes';
const MAX_COOP_PLAYERS = 4;

interface JoinAuthContext {
  serverPlayerId: string;
  displayName: string;
}

interface JoinClientOptions {
  displayName?: unknown;
  [key: string]: unknown;
}

const FORBIDDEN_CLIENT_FIELDS = ['id', 'isHost', 'health', 'hp', 'ammo', 'damage', 'loot', 'coins'];

/**
 * Authoritative room foundation for 2-4 player co-op lobbies.
 * Handles custom room codes, capacity validation, server-generated IDs,
 * sanitized display names, heartbeats, and clean disposal.
 */
export class ZombieSurvivalRoom extends Room<{ state: ZombieSurvivalState }> {
  public override maxClients = MAX_COOP_PLAYERS;
  private joinSequence = 0;

  public override async onCreate(): Promise<void> {
    this.setState(new ZombieSurvivalState());

    const roomCode = await this.allocateUniqueRoomCode();
    this.roomId = roomCode;
    this.state.roomCode = roomCode;
    this.state.status = 'lobby';
    this.state.maxPlayers = this.maxClients;
    this.state.playerCount = 0;
    this.state.serverTime = Date.now();

    // Application-level heartbeat & RTT check
    this.onMessage('ping', (client, payload?: { clientTime?: unknown }) => {
      const clientTime = typeof payload?.clientTime === 'number' ? payload.clientTime : null;
      client.send('pong', {
        serverTime: Date.now(),
        clientTime,
      });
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

    const player = new PlayerState();
    player.id = serverPlayerId;
    player.sessionId = client.sessionId;
    player.displayName = displayName;
    player.isHost = this.state.players.size === 0;
    player.isConnected = true;
    player.joinedAt = Date.now();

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
    });

    console.log(
      `[Room:${this.roomId}] Player joined: ${player.displayName} (${player.id}) [${this.state.playerCount}/${this.maxClients}]`,
    );
  }

  public override onLeave(client: Client, code?: number): void {
    const leaving = this.state.players.get(client.sessionId);
    const wasHost = Boolean(leaving?.isHost);

    if (leaving) {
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
    await this.presence.srem(ACTIVE_ROOM_CODES_KEY, this.roomId);
    console.log(`[Room:${this.roomId}] Disposed`);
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
