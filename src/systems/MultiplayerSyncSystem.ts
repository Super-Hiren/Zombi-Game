import Phaser from 'phaser';
import {
  MULTIPLAYER_MOVE_SEND_INTERVAL_MS,
  MULTIPLAYER_POSITION_EPSILON_PX,
  MULTIPLAYER_ROTATION_EPSILON_RAD,
} from '@/config/networkConfig';
import type { Player } from '@/entities/Player';
import { RemotePlayer } from '@/entities/RemotePlayer';
import type { MultiplayerClient } from '@/network/MultiplayerClient';
import type { NetworkPlayerInfo, PlayerMovementState } from '@/types/network.types';

export interface MultiplayerSyncCallbacks {
  onRemotePlayerJoined?: (player: NetworkPlayerInfo) => void;
  onRemotePlayerLeft?: (player: NetworkPlayerInfo) => void;
  onSquadChanged?: (squadCount: number, latencyMs: number | null) => void;
  onConnectionLost?: (reason: string) => void;
}

/**
 * Coordinates live player synchronization inside GameScene:
 * - Throttled local movement transmission (position, rotation, movementState)
 * - Safe remote survivor creation, interpolation, and removal
 * - Clean listener teardown on scene shutdown, restart, or room exit
 */
export class MultiplayerSyncSystem {
  private readonly scene: Phaser.Scene;
  private readonly client: MultiplayerClient;
  private readonly localPlayer: Player;
  private readonly callbacks: MultiplayerSyncCallbacks;
  private readonly remotePlayers = new Map<string, RemotePlayer>();
  private readonly unsubscribers: Array<() => void> = [];

  private lastSentAtMs = -Infinity;
  private lastSentX = 0;
  private lastSentY = 0;
  private lastSentRotation = 0;
  private lastSentMovementState: PlayerMovementState = 'idle';
  private hasSentInitial = false;
  private destroyed = false;

  constructor(
    scene: Phaser.Scene,
    client: MultiplayerClient,
    localPlayer: Player,
    callbacks: MultiplayerSyncCallbacks = {},
  ) {
    this.scene = scene;
    this.client = client;
    this.localPlayer = localPlayer;
    this.callbacks = callbacks;

    this.unsubscribers.push(
      this.client.subscribeTransforms((players) => {
        this.reconcileRemotePlayers(players);
      }),
    );

    this.unsubscribers.push(
      this.client.subscribe((lobbyState) => {
        if (this.destroyed) {
          return;
        }
        if (lobbyState.status === 'connected') {
          this.callbacks.onSquadChanged?.(
            Math.max(1, lobbyState.playerCount),
            lobbyState.latencyMs,
          );
        }
      }),
    );

    this.unsubscribers.push(
      this.client.subscribeMatchEvents((event) => {
        if (this.destroyed) {
          return;
        }
        if (event.type === 'player_joined') {
          this.callbacks.onRemotePlayerJoined?.(event.player);
        } else if (event.type === 'player_left') {
          this.callbacks.onRemotePlayerLeft?.(event.player);
        } else if (event.type === 'disconnected') {
          this.clearRemotePlayers();
          this.callbacks.onConnectionLost?.(event.reason);
        }
      }),
    );
  }

  public update(nowMs: number, deltaMs: number): void {
    if (this.destroyed) {
      return;
    }

    for (const remote of this.remotePlayers.values()) {
      remote.update(deltaMs);
    }

    if (!this.client.isConnected()) {
      return;
    }

    this.sendLocalMovementIfNeeded(nowMs);
  }

  public getRemotePlayerCount(): number {
    return this.remotePlayers.size;
  }

  private reconcileRemotePlayers(players: NetworkPlayerInfo[]): void {
    if (this.destroyed) {
      return;
    }

    const lobbyState = this.client.getState();
    const localSessionId = lobbyState.localSessionId;
    const localPlayerId = lobbyState.localPlayerId;
    const activeRemoteIds = new Set<string>();

    for (const info of players) {
      // Never spawn a second remote survivor for the local player's own session or server ID
      if (
        !info.id ||
        (localSessionId && info.sessionId === localSessionId) ||
        (localPlayerId && info.id === localPlayerId)
      ) {
        continue;
      }

      activeRemoteIds.add(info.id);

      const existing = this.remotePlayers.get(info.id);
      if (existing) {
        existing.applyNetworkState(info);
      } else {
        const remote = new RemotePlayer(this.scene, info);
        this.remotePlayers.set(info.id, remote);
      }
    }

    for (const [id, remote] of this.remotePlayers.entries()) {
      if (!activeRemoteIds.has(id)) {
        remote.destroy();
        this.remotePlayers.delete(id);
      }
    }
  }

  private sendLocalMovementIfNeeded(nowMs: number): void {
    if (nowMs - this.lastSentAtMs < MULTIPLAYER_MOVE_SEND_INTERVAL_MS) {
      return;
    }

    const x = Math.round(this.localPlayer.x * 100) / 100;
    const y = Math.round(this.localPlayer.y * 100) / 100;
    const rotation = Math.round(this.localPlayer.rotation * 1000) / 1000;
    const movementState: PlayerMovementState =
      this.localPlayer.isAlive && this.localPlayer.getCurrentSpeed() > 8
        ? 'moving'
        : 'idle';

    const moved =
      Math.abs(x - this.lastSentX) >= MULTIPLAYER_POSITION_EPSILON_PX ||
      Math.abs(y - this.lastSentY) >= MULTIPLAYER_POSITION_EPSILON_PX;
    const rotated =
      Math.abs(Phaser.Math.Angle.Wrap(rotation - this.lastSentRotation)) >=
      MULTIPLAYER_ROTATION_EPSILON_RAD;
    const stateChanged = movementState !== this.lastSentMovementState;

    if (this.hasSentInitial && !moved && !rotated && !stateChanged) {
      return;
    }

    this.client.sendMovement({
      x,
      y,
      rotation,
      movementState,
    });

    this.lastSentAtMs = nowMs;
    this.lastSentX = x;
    this.lastSentY = y;
    this.lastSentRotation = rotation;
    this.lastSentMovementState = movementState;
    this.hasSentInitial = true;
  }

  private clearRemotePlayers(): void {
    for (const remote of this.remotePlayers.values()) {
      remote.destroy();
    }
    this.remotePlayers.clear();
  }

  public destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;

    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;

    this.clearRemotePlayers();
  }
}
