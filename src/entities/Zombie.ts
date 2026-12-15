import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import { HealthComponent } from '@/systems/HealthSystem';
import {
  TEXTURE_KEYS,
  type ZombieAIState,
  type ZombieConfig,
  type ZombieSnapshot,
} from '@/types/game.types';

export interface ZombieLifecycleCallbacks {
  onDeathStarted?: (zombie: Zombie) => void;
  onDeathFinished?: (zombie: Zombie) => void;
}

/**
 * Reusable top-down Zombie entity with Arcade Physics collision,
 * decoupled HealthComponent, melee attack timing, and clean disposal.
 */
export class Zombie extends Phaser.Physics.Arcade.Sprite {
  public readonly id: string;
  public readonly config: ZombieConfig;
  public readonly health: HealthComponent;
  public aiState: ZombieAIState = 'idle';

  private readonly lifecycle: ZombieLifecycleCallbacks;
  private readonly hpBarGfx: Phaser.GameObjects.Graphics;
  private hitFlashTimer?: Phaser.Time.TimerEvent;
  private lastAttackAtMs = -Infinity;
  private knockbackUntilMs = 0;
  private shamblePhase = 0;
  private deathStarted = false;

  constructor(
    scene: Phaser.Scene,
    id: string,
    x: number,
    y: number,
    config: ZombieConfig,
    lifecycle: ZombieLifecycleCallbacks = {},
  ) {
    super(scene, x, y, TEXTURE_KEYS.ZOMBIE_WALKER);
    this.id = id;
    this.config = config;
    this.lifecycle = lifecycle;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(8);
    this.setCollideWorldBounds(true);
    this.setMaxVelocity(config.moveSpeed, config.moveSpeed);
    this.setBounce(0.08, 0.08);
    this.setMass(1);

    // Center circular hitbox inside the 64x64 procedural sprite
    const body = this.body as Phaser.Physics.Arcade.Body;
    const offset = (this.width - config.bodyRadius * 2) / 2;
    body.setCircle(config.bodyRadius, offset, offset);

    this.hpBarGfx = scene.add.graphics().setDepth(15).setVisible(false);

    this.health = new HealthComponent(config.maxHp, {
      onDamaged: () => this.onDamagedFeedback(),
      onDeath: () => this.handleDeath(),
    });
  }

  public get isAlive(): boolean {
    return !this.health.isDead && !this.deathStarted && this.active;
  }

  public moveToward(targetX: number, targetY: number, deltaMs: number): void {
    if (!this.isAlive) {
      return;
    }

    if (this.scene && this.scene.time.now < this.knockbackUntilMs) {
      this.syncHealthBar();
      return;
    }

    const body = this.body as Phaser.Physics.Arcade.Body;
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const distance = Math.hypot(dx, dy);

    if (distance > 0.001) {
      const vx = (dx / distance) * this.config.moveSpeed;
      const vy = (dy / distance) * this.config.moveSpeed;
      body.setVelocity(vx, vy);
      this.rotateToward(Math.atan2(dy, dx), deltaMs);
      this.shamblePhase += deltaMs * 0.011;
      const sway = Math.sin(this.shamblePhase) * 0.04;
      this.setScale(1 + sway, 1 - sway);
    } else {
      body.setVelocity(0, 0);
      this.setScale(1, 1);
    }

    this.syncHealthBar();
  }

  public stopAndFace(targetX: number, targetY: number, deltaMs: number): void {
    if (!this.isAlive) {
      return;
    }

    if (this.scene && this.scene.time.now < this.knockbackUntilMs) {
      this.syncHealthBar();
      return;
    }

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);

    const targetAngle = Math.atan2(targetY - this.y, targetX - this.x);
    this.rotateToward(targetAngle, deltaMs);
    this.syncHealthBar();
  }

  public stopIdle(): void {
    if (!this.isAlive) {
      return;
    }

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    this.setScale(1, 1);
    this.syncHealthBar();
  }

  public canAttack(nowMs: number): boolean {
    return this.isAlive && nowMs - this.lastAttackAtMs >= this.config.attackCooldownMs;
  }

  public performAttack(nowMs: number): number {
    if (!this.canAttack(nowMs)) {
      return 0;
    }

    this.lastAttackAtMs = nowMs;

    // Brief visual lunge pulse without altering physics hitbox position
    if (this.scene) {
      this.scene.tweens.add({
        targets: this,
        scaleX: 1.12,
        scaleY: 0.94,
        duration: 90,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    }

    return this.config.attackDamage;
  }

  public takeDamage(amount: number): number {
    return this.health.applyDamage(amount);
  }

  public applyKnockback(dirX: number, dirY: number, impulse: number, nowMs: number): void {
    if (!this.isAlive || impulse <= 0) {
      return;
    }

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(dirX * impulse, dirY * impulse);
    this.knockbackUntilMs = nowMs + 75;
  }

  public toSnapshot(): ZombieSnapshot {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      rotation: this.rotation,
      hp: this.health.current,
      maxHp: this.health.max,
      state: this.aiState,
    };
  }

  private rotateToward(targetAngle: number, deltaMs: number): void {
    const frameScale = Math.min(1, deltaMs / 16.6667);
    this.rotation = Phaser.Math.Angle.RotateTo(
      this.rotation,
      targetAngle,
      this.config.rotationLerp * frameScale,
    );
  }

  private onDamagedFeedback(): void {
    if (!this.scene || this.deathStarted) {
      return;
    }

    this.setTintFill(0xff6b6b);
    this.hitFlashTimer?.remove(false);
    this.hitFlashTimer = this.scene.time.delayedCall(90, () => {
      if (this.active) {
        this.clearTint();
      }
    });

    this.syncHealthBar();
  }

  private syncHealthBar(): void {
    if (!this.active || this.deathStarted || this.health.ratio >= 1) {
      this.hpBarGfx.setVisible(false);
      return;
    }

    const barWidth = 34;
    const barHeight = 5;
    const bx = this.x - barWidth / 2;
    const by = this.y - 30;

    this.hpBarGfx.clear();
    this.hpBarGfx.fillStyle(0x090c10, 0.85);
    this.hpBarGfx.fillRect(bx - 1, by - 1, barWidth + 2, barHeight + 2);
    this.hpBarGfx.fillStyle(THEME.colors.dangerRedBright, 0.95);
    this.hpBarGfx.fillRect(bx, by, Math.max(2, barWidth * this.health.ratio), barHeight);
    this.hpBarGfx.setVisible(true);
  }

  private handleDeath(): void {
    if (this.deathStarted) {
      return;
    }

    this.deathStarted = true;
    this.aiState = 'dead';
    this.hpBarGfx.setVisible(false);
    this.lifecycle.onDeathStarted?.(this);

    const body = this.body as Phaser.Physics.Arcade.Body | undefined;
    if (body) {
      body.setVelocity(0, 0);
      body.enable = false;
    }

    if (!this.scene) {
      this.lifecycle.onDeathFinished?.(this);
      return;
    }

    this.setTint(0x7d2323);
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleX: 0.72,
      scaleY: 0.72,
      duration: 260,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.lifecycle.onDeathFinished?.(this);
      },
    });
  }

  public override destroy(fromScene?: boolean): void {
    this.hitFlashTimer?.remove(false);
    this.hitFlashTimer = undefined;
    if (this.scene) {
      this.scene.tweens.killTweensOf(this);
    }
    this.hpBarGfx.destroy();
    super.destroy(fromScene);
  }
}
