import Phaser from 'phaser';
import { HealthComponent } from '@/systems/HealthSystem';
import {
  TEXTURE_KEYS,
  type HealthState,
  type MovementInput,
  type PlayerConfig,
} from '@/types/game.types';

export interface PlayerCallbacks {
  onDamaged?: (damageApplied: number, state: HealthState) => void;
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
  private readonly callbacks: PlayerCallbacks;
  private hitFlashTimer?: Phaser.Time.TimerEvent;
  private targetAngle = 0;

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

    // Subtle atmospheric headlamp cone (visual only)
    this.flashlightCone = scene.add
      .image(x, y, TEXTURE_KEYS.FLASHLIGHT_CONE)
      .setOrigin(0, 0.5)
      .setDepth(9)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.health = new HealthComponent(config.maxHp, {
      onDamaged: (damageApplied, state) => this.handleDamaged(damageApplied, state),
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
   * Applies normalized movement input with smooth acceleration and facing rotation.
   */
  public applyMovement(input: MovementInput, deltaMs: number): void {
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

      this.targetAngle = Math.atan2(input.moveY, input.moveX);
      const frameScale = Math.min(1, deltaMs / 16.6667);
      this.rotation = Phaser.Math.Angle.RotateTo(
        this.rotation,
        this.targetAngle,
        this.config.rotationLerp * frameScale,
      );
    } else {
      body.setAcceleration(0, 0);
    }

    this.syncAttachments();
  }

  /**
   * Returns current scalar speed in pixels/second for HUD telemetry.
   */
  public getCurrentSpeed(): number {
    const body = this.body as Phaser.Physics.Arcade.Body;
    return Math.round(body.velocity.length());
  }

  private syncAttachments(): void {
    const forwardOffset = 10;
    this.flashlightCone.setPosition(
      this.x + Math.cos(this.rotation) * forwardOffset,
      this.y + Math.sin(this.rotation) * forwardOffset,
    );
    this.flashlightCone.setRotation(this.rotation);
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

  private handleDeath(state: HealthState): void {
    const body = this.body as Phaser.Physics.Arcade.Body | undefined;
    if (body) {
      body.setAcceleration(0, 0);
      body.setVelocity(0, 0);
    }

    this.setTint(0x7d2323);
    this.flashlightCone.setVisible(false);
    this.callbacks.onDeath?.(state);
  }

  public override destroy(fromScene?: boolean): void {
    this.hitFlashTimer?.remove(false);
    this.hitFlashTimer = undefined;
    this.flashlightCone.destroy();
    super.destroy(fromScene);
  }
}
