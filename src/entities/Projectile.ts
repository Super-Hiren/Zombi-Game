import Phaser from 'phaser';
import { TEXTURE_KEYS, type WeaponConfig, type WeaponId } from '@/types/game.types';

/**
 * Reusable projectile entity driven by Arcade Physics.
 */
export class Projectile extends Phaser.Physics.Arcade.Sprite {
  public weaponId: WeaponId = 'pistol';
  public damage = 0;
  public knockbackImpulse = 0;
  public maxRangePx = 700;

  private spawnX = 0;
  private spawnY = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, TEXTURE_KEYS.BULLET_TRACER);
  }

  public launch(x: number, y: number, angleRad: number, weapon: WeaponConfig): void {
    this.weaponId = weapon.id;
    this.damage = weapon.damage;
    this.knockbackImpulse = weapon.knockbackImpulse;
    this.maxRangePx = weapon.maxRangePx;
    this.spawnX = x;
    this.spawnY = y;

    this.setPosition(x, y);
    this.setRotation(angleRad);
    this.setTint(weapon.tracerTint);
    this.setDepth(11);
    this.setActive(true);
    this.setVisible(true);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    const offsetX = (this.width - weapon.bulletRadius * 2) / 2;
    const offsetY = (this.height - weapon.bulletRadius * 2) / 2;
    body.setCircle(weapon.bulletRadius, offsetX, offsetY);
    body.setCollideWorldBounds(true);
    body.onWorldBounds = true;

    const vx = Math.cos(angleRad) * weapon.bulletSpeed;
    const vy = Math.sin(angleRad) * weapon.bulletSpeed;
    body.setVelocity(vx, vy);
  }

  public hasExceededRange(): boolean {
    const dx = this.x - this.spawnX;
    const dy = this.y - this.spawnY;
    return dx * dx + dy * dy >= this.maxRangePx * this.maxRangePx;
  }

  public deactivate(): void {
    const body = this.body as Phaser.Physics.Arcade.Body | undefined;
    if (body) {
      body.setVelocity(0, 0);
      body.enable = false;
    }
    this.setActive(false);
    this.setVisible(false);
  }
}
