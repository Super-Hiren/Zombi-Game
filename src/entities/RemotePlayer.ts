import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import { TEXTURE_KEYS } from '@/types/game.types';
import type { NetworkPlayerInfo, PlayerMovementState } from '@/types/network.types';

const POSITION_LERP_SPEED = 14;
const ROTATION_LERP_SPEED = 16;
const TELEPORT_SNAP_DISTANCE_PX = 360;
const SNAP_EPSILON_PX = 0.15;

/**
 * Reusable remote survivor entity rendered in GameScene for co-op teammates.
 * Mirrors the local survivor visual style with an overhead callsign nameplate
 * and frame-rate-independent interpolation, without accepting local input.
 */
export class RemotePlayer {
  public readonly playerId: string;
  public readonly sessionId: string;

  private readonly sprite: Phaser.GameObjects.Image;
  private readonly teamRing: Phaser.GameObjects.Arc;
  private readonly flashlightCone: Phaser.GameObjects.Image;
  private readonly weaponSprite: Phaser.GameObjects.Image;
  private readonly nameLabel: Phaser.GameObjects.Text;

  private targetX: number;
  private targetY: number;
  private targetRotation: number;
  private movementState: PlayerMovementState;
  private isConnected: boolean;
  private displayName: string;
  private stridePhase = 0;
  private destroyed = false;

  constructor(scene: Phaser.Scene, initial: NetworkPlayerInfo) {
    this.playerId = initial.id;
    this.sessionId = initial.sessionId;
    this.displayName = initial.displayName;
    this.targetX = initial.x;
    this.targetY = initial.y;
    this.targetRotation = initial.rotation;
    this.movementState = initial.movementState;
    this.isConnected = initial.isConnected;

    this.teamRing = scene.add
      .circle(initial.x, initial.y, 24, 0x000000, 0)
      .setStrokeStyle(1.5, 0x58a6ff, 0.45)
      .setDepth(8);

    this.flashlightCone = scene.add
      .image(initial.x, initial.y, TEXTURE_KEYS.FLASHLIGHT_CONE)
      .setOrigin(0, 0.5)
      .setDepth(9)
      .setAlpha(0.16)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.sprite = scene.add
      .image(initial.x, initial.y, TEXTURE_KEYS.PLAYER_SURVIVOR)
      .setDepth(10)
      .setRotation(initial.rotation);

    this.weaponSprite = scene.add
      .image(initial.x, initial.y, TEXTURE_KEYS.WEAPON_PISTOL)
      .setOrigin(0.15, 0.5)
      .setDepth(11);

    this.nameLabel = scene.add
      .text(initial.x, initial.y - 34, this.formatNameplate(), {
        fontFamily: THEME.fonts.mono,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#8ecbff',
        backgroundColor: 'rgba(9, 12, 16, 0.78)',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5, 1)
      .setDepth(20);

    this.syncVisualState();
    this.syncAttachments();
  }

  public applyNetworkState(next: NetworkPlayerInfo): void {
    if (this.destroyed) {
      return;
    }

    this.targetX = next.x;
    this.targetY = next.y;
    this.targetRotation = next.rotation;
    this.movementState = next.movementState;
    this.isConnected = next.isConnected;

    if (next.displayName && next.displayName !== this.displayName) {
      this.displayName = next.displayName;
    }

    // Snap immediately on large corrections (e.g. initial spawn sync) to prevent cross-map gliding
    const dist = Phaser.Math.Distance.Between(
      this.sprite.x,
      this.sprite.y,
      this.targetX,
      this.targetY,
    );
    if (dist > TELEPORT_SNAP_DISTANCE_PX) {
      this.sprite.setPosition(this.targetX, this.targetY);
      this.sprite.setRotation(this.targetRotation);
    }

    this.syncVisualState();
  }

  public update(deltaMs: number): void {
    if (this.destroyed) {
      return;
    }

    const dtSec = Math.min(0.1, Math.max(0, deltaMs / 1000));
    const posAlpha = 1 - Math.exp(-POSITION_LERP_SPEED * dtSec);
    const rotAlpha = 1 - Math.exp(-ROTATION_LERP_SPEED * dtSec);

    const dx = this.targetX - this.sprite.x;
    const dy = this.targetY - this.sprite.y;

    if (Math.abs(dx) <= SNAP_EPSILON_PX && Math.abs(dy) <= SNAP_EPSILON_PX) {
      this.sprite.setPosition(this.targetX, this.targetY);
    } else {
      this.sprite.setPosition(
        Phaser.Math.Linear(this.sprite.x, this.targetX, posAlpha),
        Phaser.Math.Linear(this.sprite.y, this.targetY, posAlpha),
      );
    }

    const angleDiff = Phaser.Math.Angle.Wrap(this.targetRotation - this.sprite.rotation);
    if (Math.abs(angleDiff) <= 0.004) {
      this.sprite.setRotation(this.targetRotation);
    } else {
      this.sprite.setRotation(
        Phaser.Math.Angle.Wrap(this.sprite.rotation + angleDiff * rotAlpha),
      );
    }

    if (this.movementState === 'moving' && this.isConnected) {
      this.stridePhase += deltaMs * 0.014;
      const pulse = Math.sin(this.stridePhase) * 0.03;
      this.sprite.setScale(1 + pulse, 1 - pulse);
    } else {
      this.sprite.setScale(1, 1);
    }

    this.syncAttachments();
  }

  private formatNameplate(): string {
    return this.isConnected ? this.displayName : `${this.displayName} (OFFLINE)`;
  }

  private syncVisualState(): void {
    const activeAlpha = this.isConnected ? 1 : 0.45;
    this.sprite.setAlpha(activeAlpha);
    this.weaponSprite.setAlpha(activeAlpha);
    this.flashlightCone.setAlpha(this.isConnected ? 0.16 : 0.06);
    this.teamRing.setStrokeStyle(
      1.5,
      this.movementState === 'moving' ? 0x56d364 : 0x58a6ff,
      this.isConnected ? 0.55 : 0.2,
    );
    this.nameLabel.setText(this.formatNameplate());
  }

  private syncAttachments(): void {
    const x = this.sprite.x;
    const y = this.sprite.y;
    const rotation = this.sprite.rotation;

    const forwardX = Math.cos(rotation);
    const forwardY = Math.sin(rotation);
    const rightX = -forwardY;
    const rightY = forwardX;

    this.teamRing.setPosition(x, y);

    const coneOffset = 10;
    this.flashlightCone
      .setPosition(x + forwardX * coneOffset, y + forwardY * coneOffset)
      .setRotation(rotation);

    const weaponForward = 11;
    const weaponLateral = 4;
    this.weaponSprite
      .setPosition(
        x + forwardX * weaponForward + rightX * weaponLateral,
        y + forwardY * weaponForward + rightY * weaponLateral,
      )
      .setRotation(rotation);

    this.nameLabel.setPosition(x, y - 34);
  }

  public destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.teamRing.destroy();
    this.flashlightCone.destroy();
    this.weaponSprite.destroy();
    this.nameLabel.destroy();
    this.sprite.destroy();
  }
}
