import Phaser from 'phaser';
import { Zombie } from '@/entities/Zombie';
import type {
  Vector2D,
  WorldConfig,
  ZombieConfig,
  ZombieSnapshot,
  ZombieSpawnConfig,
} from '@/types/game.types';

/**
 * Manages valid off-player zombie spawning, active population caps (5 initial -> 20 max),
 * and lifecycle cleanup of destroyed zombies.
 */
export class ZombieSpawnSystem {
  public readonly group: Phaser.Physics.Arcade.Group;

  private readonly scene: Phaser.Scene;
  private readonly world: WorldConfig;
  private readonly zombieConfig: ZombieConfig;
  private readonly spawnConfig: ZombieSpawnConfig;
  private readonly staticProps: Phaser.Physics.Arcade.StaticGroup;
  private readonly extraObstacleGroups: readonly Phaser.Physics.Arcade.StaticGroup[];

  private activeZombies: Zombie[] = [];
  private nextId = 1;
  private spawnElapsedMs = 0;
  private onZombieDeath?: (zombie: Zombie) => void;

  constructor(
    scene: Phaser.Scene,
    world: WorldConfig,
    zombieConfig: ZombieConfig,
    spawnConfig: ZombieSpawnConfig,
    staticProps: Phaser.Physics.Arcade.StaticGroup,
    onZombieDeath?: (zombie: Zombie) => void,
    extraObstacleGroups: readonly Phaser.Physics.Arcade.StaticGroup[] = [],
  ) {
    this.scene = scene;
    this.world = world;
    this.zombieConfig = zombieConfig;
    this.spawnConfig = spawnConfig;
    this.staticProps = staticProps;
    this.onZombieDeath = onZombieDeath;
    this.extraObstacleGroups = extraObstacleGroups;

    this.group = scene.physics.add.group({
      runChildUpdate: false,
      collideWorldBounds: true,
      bounceX: 0.08,
      bounceY: 0.08,
      maxVelocityX: zombieConfig.moveSpeed,
      maxVelocityY: zombieConfig.moveSpeed,
      mass: 1,
    });
  }

  public spawnInitialWave(playerPos: Vector2D): void {
    const targetCount = Math.min(this.spawnConfig.initialCount, this.spawnConfig.maxZombies);
    for (let i = 0; i < targetCount; i += 1) {
      this.spawnOne(playerPos);
    }
  }

  public update(deltaMs: number, playerPos: Vector2D, canSpawn: boolean): void {
    if (!canSpawn || this.activeZombies.length >= this.spawnConfig.maxZombies) {
      return;
    }

    this.spawnElapsedMs += deltaMs;
    if (this.spawnElapsedMs >= this.spawnConfig.spawnIntervalMs) {
      this.spawnElapsedMs -= this.spawnConfig.spawnIntervalMs;
      this.spawnOne(playerPos);
    }
  }

  public spawnOne(playerPos: Vector2D): Zombie | null {
    if (this.activeZombies.length >= this.spawnConfig.maxZombies) {
      return null;
    }

    const pos = this.findValidSpawnPosition(playerPos);
    if (!pos) {
      return null;
    }

    const id = `zombie-${this.nextId++}`;
    const zombie = new Zombie(this.scene, id, pos.x, pos.y, this.zombieConfig, {
      onDeathStarted: (deadZombie) => this.onZombieDeath?.(deadZombie),
      onDeathFinished: (deadZombie) => this.removeZombie(deadZombie),
    });

    this.group.add(zombie);
    this.activeZombies.push(zombie);
    return zombie;
  }

  public getActiveZombies(): readonly Zombie[] {
    return this.activeZombies;
  }

  public getActiveCount(): number {
    return this.activeZombies.length;
  }

  public getMaxCount(): number {
    return this.spawnConfig.maxZombies;
  }

  public getSnapshots(): ZombieSnapshot[] {
    return this.activeZombies.map((z) => z.toSnapshot());
  }

  public removeZombie(zombie: Zombie): void {
    this.activeZombies = this.activeZombies.filter((entry) => entry !== zombie);
    if (this.group.children && this.group.contains(zombie)) {
      this.group.remove(zombie, true, true);
    } else if (zombie.scene) {
      zombie.destroy();
    }
  }

  public destroy(): void {
    for (const zombie of [...this.activeZombies]) {
      this.removeZombie(zombie);
    }
    this.activeZombies = [];
    if (this.group.children) {
      this.group.destroy(true);
    }
  }

  private findValidSpawnPosition(playerPos: Vector2D): Vector2D | null {
    const safePadding = this.world.perimeterThickness + this.zombieConfig.bodyRadius + 24;
    const minX = safePadding;
    const maxX = this.world.width - safePadding;
    const minY = safePadding;
    const maxY = this.world.height - safePadding;

    for (let attempt = 0; attempt < this.spawnConfig.maxSpawnAttempts; attempt += 1) {
      const candidateX = Phaser.Math.Between(minX, maxX);
      const candidateY = Phaser.Math.Between(minY, maxY);

      if (this.isSpawnValid(candidateX, candidateY, playerPos)) {
        return { x: candidateX, y: candidateY };
      }
    }

    // Fallback: pick farthest valid corner sector from player
    const fallbackPoints: Vector2D[] = [
      { x: minX + 40, y: minY + 40 },
      { x: maxX - 40, y: minY + 40 },
      { x: minX + 40, y: maxY - 40 },
      { x: maxX - 40, y: maxY - 40 },
    ];

    fallbackPoints.sort((a, b) => {
      const distA = Math.hypot(a.x - playerPos.x, a.y - playerPos.y);
      const distB = Math.hypot(b.x - playerPos.x, b.y - playerPos.y);
      return distB - distA;
    });

    for (const pt of fallbackPoints) {
      if (this.isSpawnValid(pt.x, pt.y, playerPos)) {
        return pt;
      }
    }

    return fallbackPoints[0] ?? null;
  }

  private isSpawnValid(x: number, y: number, playerPos: Vector2D): boolean {
    const distToPlayer = Math.hypot(x - playerPos.x, y - playerPos.y);
    if (distToPlayer < this.spawnConfig.minDistanceFromPlayer) {
      return false;
    }

    // Avoid spawning inside static obstacles or supply containers
    const clearance = this.spawnConfig.propClearanceRadius;
    const obstacleGroups = [this.staticProps, ...this.extraObstacleGroups];
    for (const group of obstacleGroups) {
      const propChildren = group.getChildren() as Phaser.Physics.Arcade.Image[];
      for (const prop of propChildren) {
        const bounds = prop.getBounds();
        if (
          x >= bounds.left - clearance &&
          x <= bounds.right + clearance &&
          y >= bounds.top - clearance &&
          y <= bounds.bottom + clearance
        ) {
          return false;
        }
      }
    }

    // Avoid overlapping already spawned zombies
    const minZombieGap = this.zombieConfig.bodyRadius * 2.4;
    for (const existing of this.activeZombies) {
      if (!existing.active) {
        continue;
      }
      if (Math.hypot(x - existing.x, y - existing.y) < minZombieGap) {
        return false;
      }
    }

    return true;
  }
}
