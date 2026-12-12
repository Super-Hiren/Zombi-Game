import Phaser from 'phaser';
import { Projectile } from '@/entities/Projectile';
import type { Zombie } from '@/entities/Zombie';
import type { WeaponFireEvent } from '@/types/game.types';

export interface ProjectileCallbacks {
  onZombieHit?: (x: number, y: number, angleRad: number, zombie: Zombie) => void;
  onPropHit?: (x: number, y: number, angleRad: number) => void;
}

/**
 * Manages pooled Arcade Physics projectiles, range expiration, world bounds
 * cleanup, and collision resolution against zombies and map obstacles.
 */
export class ProjectileSystem {
  public readonly group: Phaser.Physics.Arcade.Group;

  private readonly scene: Phaser.Scene;
  private readonly callbacks: ProjectileCallbacks;

  constructor(scene: Phaser.Scene, callbacks: ProjectileCallbacks = {}) {
    this.scene = scene;
    this.callbacks = callbacks;

    this.group = scene.physics.add.group({
      classType: Projectile,
      maxSize: 140,
      runChildUpdate: false,
    });

    scene.physics.world.on('worldbounds', this.handleWorldBounds, this);
  }

  public spawnFireEvent(originX: number, originY: number, fireEvent: WeaponFireEvent): void {
    for (const angleRad of fireEvent.anglesRad) {
      const projectile = this.group.get(originX, originY) as Projectile | null;
      if (!projectile) {
        continue;
      }
      projectile.launch(originX, originY, angleRad, fireEvent.weapon);
    }
  }

  public update(): void {
    const children = this.group.getChildren() as Projectile[];
    for (const projectile of children) {
      if (!projectile.active) {
        continue;
      }

      if (projectile.hasExceededRange()) {
        projectile.deactivate();
      }
    }
  }

  public handleZombieCollision: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
    objA,
    objB,
  ): void => {
    const projectile = objA instanceof Projectile ? objA : objB instanceof Projectile ? objB : null;
    const other = projectile === objA ? objB : objA;

    if (!projectile || !projectile.active) {
      return;
    }

    const zombie = other as Zombie;
    if (!zombie || typeof zombie.takeDamage !== 'function' || !zombie.isAlive) {
      return;
    }

    const hitX = projectile.x;
    const hitY = projectile.y;
    const angle = projectile.rotation;
    const damage = projectile.damage;
    const impulse = projectile.knockbackImpulse;

    projectile.deactivate();
    zombie.takeDamage(damage);
    zombie.applyKnockback(Math.cos(angle), Math.sin(angle), impulse, this.scene.time.now);
    this.callbacks.onZombieHit?.(hitX, hitY, angle, zombie);
  };

  public handlePropCollision: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
    objA,
    objB,
  ): void => {
    const projectile = objA instanceof Projectile ? objA : objB instanceof Projectile ? objB : null;
    if (!projectile || !projectile.active) {
      return;
    }

    const hitX = projectile.x;
    const hitY = projectile.y;
    const angle = projectile.rotation;
    projectile.deactivate();
    this.callbacks.onPropHit?.(hitX, hitY, angle);
  };

  private handleWorldBounds(body: Phaser.Physics.Arcade.Body): void {
    const go = body.gameObject;
    if (go instanceof Projectile && go.active) {
      const hitX = go.x;
      const hitY = go.y;
      const angle = go.rotation;
      go.deactivate();
      this.callbacks.onPropHit?.(hitX, hitY, angle);
    }
  }

  public destroy(): void {
    this.scene.physics.world.off('worldbounds', this.handleWorldBounds, this);
    if (this.group.children) {
      this.group.destroy(true);
    }
  }
}
