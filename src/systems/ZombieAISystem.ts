import type { Zombie } from '@/entities/Zombie';

export interface AITarget {
  x: number;
  y: number;
  isAlive: boolean;
  takeDamage: (amount: number) => number;
}

/**
 * Evaluates zombie detection, chasing, attack-range stopping, and melee cooldowns.
 * Separated from spawning and rendering so AI ticks can run server-side in
 * future multiplayer architecture.
 */
export class ZombieAISystem {
  public update(
    nowMs: number,
    deltaMs: number,
    target: AITarget,
    zombies: readonly Zombie[],
  ): void {
    for (const zombie of zombies) {
      if (!zombie.isAlive) {
        continue;
      }

      if (!target.isAlive) {
        zombie.aiState = 'idle';
        zombie.stopIdle();
        continue;
      }

      const distance = Math.hypot(target.x - zombie.x, target.y - zombie.y);

      if (distance <= zombie.config.attackRange) {
        zombie.aiState = 'attacking';
        zombie.stopAndFace(target.x, target.y, deltaMs);

        if (zombie.canAttack(nowMs)) {
          const damage = zombie.performAttack(nowMs);
          if (damage > 0) {
            target.takeDamage(damage);
          }
        }
      } else if (distance <= zombie.config.detectionRange) {
        zombie.aiState = 'chasing';
        zombie.moveToward(target.x, target.y, deltaMs);
      } else {
        zombie.aiState = 'idle';
        zombie.stopIdle();
      }
    }
  }
}
