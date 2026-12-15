import Phaser from 'phaser';
import { HealthComponent } from '@/systems/HealthSystem';
import {
  TEXTURE_KEYS,
  type HealthState,
  type MovementInput,
  type PlayerConfig,
  type TextureKey,
  type Vector2D,
} from '@/types/game.types';

export interface PlayerCallbacks {
  onDamaged?: (damageApplied: number, state: HealthState) => void;
  onHealed?: (healApplied: number, state: HealthState) => void;
  onDeath?: (state: HealthState) => void;
}

/**
 * Player entity with Arcade Physics movement, world-bound clamping,
 * decoupled HealthComponent, and visual damage feedback.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  public readonly health: HealthComponent;

  private readonly config: PlayerConfig;
  private readonly flashlightCone: Phaser.GameObjects.Image;
  private readonly weaponSprite: Phaser.GameObjects.Image;
  private readonly callbacks: PlayerCallbacks;
  private hitFlashTimer?: Phaser.Time.TimerEvent;
  private targetAngle = 0;
  private stridePhase = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    config: PlayerConfig,
    callbacks: PlayerCallbacks = {},
  ) {
    super(scene, x, y, TEXTURE_KEYS.PLAYER_SURVIVOR);
    this.config = config;
    this.callbacks = callbacks;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(10);
    this.setCollideWorldBounds(true);
    this.setMaxVelocity(config.maxSpeed, config.maxSpeed);
    this.setDrag(config.drag, config.drag);
    this.setDamping(false);
    this.setMass(2);
    this.setBounce(0.05, 0.05);

    // Center circular physics hitbox inside the 64x64 procedural sprite
    const body = this.body as Phaser.Physics.Arcade.Body;
    const offset = (this.width - config.bodyRadius * 2) / 2;
    body.setCircle(config.bodyRadius, offset, offset);

    // Subtle atmospheric headlamp beam (additive volumetric highlight)
    this.flashlightCone = scene.add
      .image(x, y, TEXTURE_KEYS.FLASHLIGHT_CONE)
      .setOrigin(0, 0.5)
      .setDepth(9)
      .setAlpha(0.18)
      .setBlendMode(Phaser.BlendModes.ADD);

    // Equipped weapon silhouette positioned at the survivor's hands
    this.weaponSprite = scene.add
      .image(x, y, TEXTURE_KEYS.WEAPON_PISTOL)
      .setOrigin(0.15, 0.5)
      .setDepth(11);

    this.health = new HealthComponent(config.maxHp, {
      onDamaged: (damageApplied, state) => this.handleDamaged(damageApplied, state),
      onHealed: (healApplied, state) => this.handleHealed(healApplied, state),
      onDeath: (state) => this.handleDeath(state),
    });
  }

  public get isAlive(): boolean {
    return !this.health.isDead && this.active;
  }

  public takeDamage(amount: number): number {
    return this.health.applyDamage(amount);
  }

  /**
   * Applies normalized movement input with smooth acceleration.
   */
  public applyMovement(input: MovementInput): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (!this.isAlive) {
      body.setAcceleration(0, 0);
      body.setVelocity(0, 0);
      return;
    }

    const hasInput = Math.abs(input.moveX) > 0.01 || Math.abs(input.moveY) > 0.01;

    if (hasInput) {
      const accelX = input.moveX * this.config.acceleration;
      const accelY = input.moveY * this.config.acceleration;
      body.setAcceleration(accelX, accelY);

      // Clamp diagonal speed cleanly to maxSpeed
      if (body.velocity.lengthSq() > this.config.maxSpeed * this.config.maxSpeed) {
        body.velocity.normalize().scale(this.config.maxSpeed);
      }
    } else {
      body.setAcceleration(0, 0);
    }

    const speed = body.velocity.length();
    if (speed > 18) {
      this.stridePhase += 0.22;
      const pulse = Math.sin(this.stridePhase) * 0.032;
      this.setScale(1 + pulse, 1 - pulse);
    } else {
      this.setScale(1, 1);
    }

    this.syncAttachments();
  }

  /**
   * Rotates the survivor toward an explicit world aim coordinate (desktop mouse)
   * or falls back to movement direction (touch / keyboard-only).
   */
  public applyAim(
    aimWorldX: number | null,
    aimWorldY: number | null,
    movementInput: MovementInput,
    deltaMs: number,
  ): void {
    if (!this.isAlive) {
      return;
    }

    const frameScale = Math.min(1, deltaMs / 16.6667);

    if (aimWorldX !== null && aimWorldY !== null) {
      const dx = aimWorldX - this.x;
      const dy = aimWorldY - this.y;
      if (dx * dx + dy * dy > 4) {
        this.targetAngle = Math.atan2(dy, dx);
        this.rotation = Phaser.Math.Angle.RotateTo(
          this.rotation,
          this.targetAngle,
          0.48 * frameScale,
        );
      }
    } else if (Math.abs(movementInput.moveX) > 0.01 || Math.abs(movementInput.moveY) > 0.01) {
      this.targetAngle = Math.atan2(movementInput.moveY, movementInput.moveX);
      this.rotation = Phaser.Math.Angle.RotateTo(
        this.rotation,
        this.targetAngle,
        this.config.rotationLerp * frameScale,
      );
    }

    this.syncAttachments();
  }

  public setWeaponVisual(textureKey: TextureKey): void {
    if (this.weaponSprite.texture.key !== textureKey) {
      this.weaponSprite.setTexture(textureKey);
    }
  }

  public getMuzzlePosition(muzzleOffsetPx: number): Vector2D {
    const forwardX = Math.cos(this.rotation);
    const forwardY = Math.sin(this.rotation);
    const rightX = -forwardY;
    const rightY = forwardX;
    const lateralOffset = 4;

    return {
      x: this.x + forwardX * muzzleOffsetPx + rightX * lateralOffset,
      y: this.y + forwardY * muzzleOffsetPx + rightY * lateralOffset,
    };
  }

  /**
   * Returns current scalar speed in pixels/second for HUD telemetry.
   */
  public getCurrentSpeed(): number {
    const body = this.body as Phaser.Physics.Arcade.Body;
    return Math.round(body.velocity.length());
  }

  private syncAttachments(): void {
    const forwardX = Math.cos(this.rotation);
    const forwardY = Math.sin(this.rotation);
    const rightX = -forwardY;
    const rightY = forwardX;

    const coneOffset = 10;
    this.flashlightCone.setPosition(
      this.x + forwardX * coneOffset,
      this.y + forwardY * coneOffset,
    );
    this.flashlightCone.setRotation(this.rotation);

    const weaponForward = 11;
    const weaponLateral = 4;
    this.weaponSprite.setPosition(
      this.x + forwardX * weaponForward + rightX * weaponLateral,
      this.y + forwardY * weaponForward + rightY * weaponLateral,
    );
    this.weaponSprite.setRotation(this.rotation);
  }

  private handleDamaged(damageApplied: number, state: HealthState): void {
    if (this.scene && !state.isDead) {
      this.setTintFill(0xff5252);
      this.hitFlashTimer?.remove(false);
      this.hitFlashTimer = this.scene.time.delayedCall(120, () => {
        if (this.active && this.isAlive) {
          this.clearTint();
        }
      });
    }

    this.callbacks.onDamaged?.(damageApplied, state);
  }

  private handleHealed(healApplied: number, state: HealthState): void {
    if (this.scene && this.isAlive) {
      this.setTintFill(0x56d364);
      this.hitFlashTimer?.remove(false);
      this.hitFlashTimer = this.scene.time.delayedCall(120, () => {
        if (this.active && this.isAlive) {
          this.clearTint();
        }
      });
    }

    this.callbacks.onHealed?.(healApplied, state);
  }

  private handleDeath(state: HealthState): void {
    const body = this.body as Phaser.Physics.Arcade.Body | undefined;
    if (body) {
      body.setAcceleration(0, 0);
      body.setVelocity(0, 0);
    }

    this.setTint(0x7d2323);
    this.flashlightCone.setVisible(false);
    this.weaponSprite.setVisible(false);
    this.callbacks.onDeath?.(state);
  }

  public override destroy(fromScene?: boolean): void {
    this.hitFlashTimer?.remove(false);
    this.hitFlashTimer = undefined;
    this.flashlightCone.destroy();
    this.weaponSprite.destroy();
    super.destroy(fromScene);
  }
}
