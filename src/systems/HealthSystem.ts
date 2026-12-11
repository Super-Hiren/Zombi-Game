import type { HealthState } from '@/types/game.types';

export interface HealthCallbacks {
  onDamaged?: (damageApplied: number, state: HealthState) => void;
  onHealed?: (healApplied: number, state: HealthState) => void;
  onDeath?: (state: HealthState) => void;
}

/**
 * Pure, framework-agnostic health container.
 * Designed so authoritative damage/death calculations can move directly
 * to a future multiplayer server (e.g., Colyseus) without Phaser coupling.
 */
export class HealthComponent {
  private currentHp: number;
  private readonly maxHp: number;
  private readonly callbacks: HealthCallbacks;

  constructor(maxHp: number, callbacks: HealthCallbacks = {}) {
    this.maxHp = Math.max(1, maxHp);
    this.currentHp = this.maxHp;
    this.callbacks = callbacks;
  }

  public get current(): number {
    return this.currentHp;
  }

  public get max(): number {
    return this.maxHp;
  }

  public get isDead(): boolean {
    return this.currentHp <= 0;
  }

  public get ratio(): number {
    return this.currentHp / this.maxHp;
  }

  public getState(): HealthState {
    return {
      current: this.currentHp,
      max: this.maxHp,
      isDead: this.isDead,
    };
  }

  public applyDamage(amount: number): number {
    if (this.isDead || amount <= 0) {
      return 0;
    }

    const previous = this.currentHp;
    this.currentHp = Math.max(0, this.currentHp - amount);
    const applied = previous - this.currentHp;

    if (applied > 0) {
      const snapshot = this.getState();
      this.callbacks.onDamaged?.(applied, snapshot);
      if (this.isDead) {
        this.callbacks.onDeath?.(snapshot);
      }
    }

    return applied;
  }

  public heal(amount: number): number {
    if (this.isDead || amount <= 0) {
      return 0;
    }

    const previous = this.currentHp;
    this.currentHp = Math.min(this.maxHp, this.currentHp + amount);
    const applied = this.currentHp - previous;

    if (applied > 0) {
      this.callbacks.onHealed?.(applied, this.getState());
    }

    return applied;
  }

  public reset(): void {
    this.currentHp = this.maxHp;
  }
}
